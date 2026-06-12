import prisma from "../lib/prisma.js";
import { branchWhere, assertSameBranch } from "../lib/branchScope.js";

const METHODS = ["CASH", "CARD", "ONLINE"];

const paymentInclude = {
  order: { include: { table: true } },
  cashier: { select: { id: true, name: true, email: true } },
};

// POST /api/payments — Cashier (dine-in cash/card), Customer (online).
// Amount is taken from the order total server-side; payment is simulated as
// succeeding immediately (status PAID). Paying a dine-in order at the till
// closes the order and frees the table.
export async function createPayment(req, res) {
  const { orderId, method } = req.body;
  const role = req.user.role;

  if (!orderId) return res.status(400).json({ error: "orderId is required" });
  if (!METHODS.includes(method)) {
    return res.status(400).json({ error: "Invalid payment method" });
  }

  // Role / method rules
  if (
    (method === "CASH" || method === "CARD") &&
    !["CASHIER", "ADMIN", "BRANCH_MANAGER"].includes(role)
  ) {
    return res
      .status(403)
      .json({ error: "Only cashiers can take cash/card payments" });
  }
  if (method === "ONLINE" && !["CUSTOMER", "ADMIN", "BRANCH_MANAGER"].includes(role)) {
    return res
      .status(403)
      .json({ error: "Online payment is for customers" });
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!order) return res.status(404).json({ error: "Order not found" });

  // Cashiers/branch staff may only take payment for their own branch's orders.
  assertSameBranch(req, order.branchId);

  // Customers may only pay for their own orders online.
  if (role === "CUSTOMER" && order.customerId !== req.user.id) {
    return res.status(403).json({ error: "Not your order" });
  }
  if (order.payment) {
    return res
      .status(409)
      .json({ error: "Order already has a payment", payment: order.payment });
  }

  const isCashier = ["CASHIER", "ADMIN", "BRANCH_MANAGER"].includes(role);

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        orderId: order.id,
        amount: order.total,
        method,
        status: "PAID",
        paidAt: new Date(),
        cashierId: isCashier ? req.user.id : null,
      },
      include: paymentInclude,
    });

    // Paying a dine-in order at the till closes it and frees the table.
    if (order.type === "DINE_IN" && (method === "CASH" || method === "CARD")) {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "COMPLETED" },
      });
      if (order.tableId) {
        await tx.restaurantTable.update({
          where: { id: order.tableId },
          data: { status: "AVAILABLE" },
        });
      }
    }

    return created;
  });

  res.status(201).json(payment);
}

// GET /api/payments — Admin, Manager, Cashier.
export async function listPayments(req, res) {
  const payments = await prisma.payment.findMany({
    where: { order: branchWhere(req) },
    include: paymentInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(payments);
}

// GET /api/payments/:id — Admin, Manager, Cashier.
export async function getPayment(req, res) {
  const payment = await prisma.payment.findUnique({
    where: { id: req.params.id },
    include: paymentInclude,
  });
  if (!payment) return res.status(404).json({ error: "Payment not found" });
  assertSameBranch(req, payment.order.branchId);
  res.json(payment);
}
