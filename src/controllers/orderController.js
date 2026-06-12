import prisma from "../lib/prisma.js";
import { generateOrderNumber } from "../utils/orderNumber.js";
import { branchWhere, assertSameBranch } from "../lib/branchScope.js";

const ORDER_STATUSES = [
  "PENDING",
  "PREPARING",
  "READY",
  "SERVED",
  "COMPLETED",
  "CANCELLED",
];
const ITEM_STATUSES = ["PENDING", "PREPARING", "READY", "SERVED"];

const orderInclude = {
  items: { include: { menuItem: true } },
  table: true,
  customer: { select: { id: true, name: true, email: true } },
  waiter: { select: { id: true, name: true, email: true } },
  payment: true,
};

// Derive an aggregate order status from its item statuses (dine-in flow).
// Never overrides terminal states (COMPLETED / CANCELLED).
function deriveOrderStatus(items) {
  if (items.length === 0) return "PENDING";
  if (items.every((i) => i.status === "SERVED")) return "SERVED";
  if (items.every((i) => i.status === "READY")) return "READY";
  if (items.some((i) => i.status === "PREPARING" || i.status === "READY"))
    return "PREPARING";
  return "PENDING";
}

// POST /api/orders — Waiter (dine-in), Customer (delivery), Admin/Branch_Manager (any).
export async function createOrder(req, res) {
  const { type, tableId, deliveryAddress, items } = req.body;
  const role = req.user.role;

  if (!["DINE_IN", "DELIVERY", "TAKEAWAY"].includes(type)) {
    return res.status(400).json({ error: "Invalid or missing order type" });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "At least one item is required" });
  }

  // Role / type rules
  if (type === "DINE_IN" && !["WAITER", "ADMIN", "BRANCH_MANAGER"].includes(role)) {
    return res
      .status(403)
      .json({ error: "Only waiters/managers can open dine-in orders" });
  }
  if (type === "DELIVERY" && !["CUSTOMER", "ADMIN", "BRANCH_MANAGER"].includes(role)) {
    return res
      .status(403)
      .json({ error: "Only customers can place delivery orders" });
  }

  if (type === "DINE_IN" && !tableId) {
    return res.status(400).json({ error: "tableId is required for dine-in" });
  }
  if (type === "DELIVERY" && !deliveryAddress) {
    return res
      .status(400)
      .json({ error: "deliveryAddress is required for delivery" });
  }

  // Resolve prices server-side (never trust client totals).
  const menuItemIds = items.map((i) => i.menuItemId);
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuItemIds } },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  for (const i of items) {
    if (!byId.has(i.menuItemId)) {
      return res
        .status(400)
        .json({ error: `Menu item not found: ${i.menuItemId}` });
    }
    if (!byId.get(i.menuItemId).available) {
      return res
        .status(400)
        .json({ error: `Menu item unavailable: ${byId.get(i.menuItemId).name}` });
    }
  }

  let total = 0;
  const orderItemsData = items.map((i) => {
    const menuItem = byId.get(i.menuItemId);
    const quantity = i.quantity && i.quantity > 0 ? i.quantity : 1;
    const unitPrice = Number(menuItem.price);
    total += unitPrice * quantity;
    return {
      menuItemId: i.menuItemId,
      quantity,
      unitPrice: menuItem.price,
      notes: i.notes || null,
    };
  });

  const orderNumber = await generateOrderNumber();

  // Create order (+items) and flip the table to OCCUPIED atomically.
  const order = await prisma.$transaction(async (tx) => {
    let branchId;

    if (type === "DINE_IN") {
      const table = await tx.restaurantTable.findUnique({ where: { id: tableId } });
      if (!table) throw Object.assign(new Error("Table not found"), { status: 404 });
      // Branch staff may only open orders on their own branch's tables.
      assertSameBranch(req, table.branchId);
      if (table.status === "OCCUPIED") {
        throw Object.assign(new Error("Table is already occupied"), { status: 409 });
      }
      branchId = table.branchId;
      await tx.restaurantTable.update({ where: { id: tableId }, data: { status: "OCCUPIED" } });
    } else {
      // Delivery / takeaway: use the chosen branch, the staff member's branch,
      // or fall back to the first branch.
      branchId = req.body.branchId || req.user.branchId || null;
      if (branchId) {
        const b = await tx.branch.findUnique({ where: { id: branchId } });
        if (!b) throw Object.assign(new Error("Branch not found"), { status: 400 });
      } else {
        const first = await tx.branch.findFirst({ orderBy: { createdAt: "asc" } });
        if (!first) throw Object.assign(new Error("No branch available"), { status: 400 });
        branchId = first.id;
      }
    }

    return tx.order.create({
      data: {
        orderNumber,
        type,
        branchId,
        total: total.toFixed(2),
        deliveryAddress: type === "DELIVERY" ? deliveryAddress : null,
        tableId: type === "DINE_IN" ? tableId : null,
        customerId: role === "CUSTOMER" ? req.user.id : null,
        waiterId: ["WAITER", "ADMIN", "BRANCH_MANAGER"].includes(role) ? req.user.id : null,
        items: { create: orderItemsData },
      },
      include: orderInclude,
    });
  });

  res.status(201).json(order);
}

// GET /api/orders — staff. Filter by ?status= and ?type=.
export async function listOrders(req, res) {
  const { status, type } = req.query;
  const where = { ...branchWhere(req) };
  if (status) where.status = status;
  if (type) where.type = type;

  const orders = await prisma.order.findMany({
    where,
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(orders);
}

// GET /api/orders/my — customer's own orders.
export async function myOrders(req, res) {
  const orders = await prisma.order.findMany({
    where: { customerId: req.user.id },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(orders);
}

// GET /api/orders/:id — staff, or the owning customer.
export async function getOrder(req, res) {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: orderInclude,
  });
  if (!order) return res.status(404).json({ error: "Order not found" });

  // Branch staff may only read their own branch's orders.
  assertSameBranch(req, order.branchId);

  const isStaff = ["ADMIN", "HEADQUARTERS_MANAGER", "BRANCH_MANAGER", "CASHIER", "KITCHEN", "WAITER"].includes(
    req.user.role
  );
  const isOwner = order.customerId === req.user.id;
  if (!isStaff && !isOwner) {
    return res.status(403).json({ error: "Forbidden" });
  }
  res.json(order);
}

// PUT /api/orders/:id/status — Waiter, Kitchen, Manager.
export async function updateOrderStatus(req, res) {
  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid order status" });
  }

  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { payment: true },
  });
  if (!order) return res.status(404).json({ error: "Order not found" });

  assertSameBranch(req, order.branchId);

  // Delivery orders must be paid before leaving PENDING.
  const advancing = status !== "PENDING" && status !== "CANCELLED";
  if (order.type === "DELIVERY" && advancing) {
    if (!order.payment || order.payment.status !== "PAID") {
      return res
        .status(402)
        .json({ error: "Delivery order must be paid before preparation" });
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.order.update({
      where: { id: order.id },
      data: { status },
      include: orderInclude,
    });

    // Completing/cancelling a dine-in order frees its table.
    if (
      order.type === "DINE_IN" &&
      order.tableId &&
      (status === "COMPLETED" || status === "CANCELLED")
    ) {
      await tx.restaurantTable.update({
        where: { id: order.tableId },
        data: { status: "AVAILABLE" },
      });
    }
    return result;
  });

  res.json(updated);
}

// PUT /api/orders/:orderId/items/:itemId/status — Kitchen, Waiter.
export async function updateItemStatus(req, res) {
  const { orderId, itemId } = req.params;
  const { status } = req.body;
  if (!ITEM_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid item status" });
  }

  const item = await prisma.orderItem.findUnique({ where: { id: itemId } });
  if (!item || item.orderId !== orderId) {
    return res.status(404).json({ error: "Order item not found" });
  }

  // A delivery order must be paid before the kitchen can start preparing it.
  const parent = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!parent) return res.status(404).json({ error: "Order not found" });
  assertSameBranch(req, parent.branchId);

  if (
    parent.type === "DELIVERY" &&
    status !== "PENDING" &&
    parent.payment?.status !== "PAID"
  ) {
    return res
      .status(402)
      .json({ error: "Delivery order must be paid before preparation" });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.orderItem.update({ where: { id: itemId }, data: { status } });

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    // Roll the aggregate order status up from its items (skip terminal states).
    if (!["COMPLETED", "CANCELLED"].includes(order.status)) {
      const derived = deriveOrderStatus(order.items);
      if (derived !== order.status) {
        await tx.order.update({
          where: { id: orderId },
          data: { status: derived },
        });
      }
    }

    return tx.order.findUnique({ where: { id: orderId }, include: orderInclude });
  });

  res.json(updated);
}

// DELETE /api/orders/:id — Admin, Manager. Frees the table if dine-in.
export async function deleteOrder(req, res) {
  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!order) return res.status(404).json({ error: "Order not found" });

  assertSameBranch(req, order.branchId);

  await prisma.$transaction(async (tx) => {
    await tx.order.delete({ where: { id: order.id } });
    if (order.type === "DINE_IN" && order.tableId) {
      await tx.restaurantTable.update({
        where: { id: order.tableId },
        data: { status: "AVAILABLE" },
      });
    }
  });

  res.status(204).end();
}
