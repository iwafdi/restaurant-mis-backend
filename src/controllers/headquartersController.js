import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";

const STAFF_ROLES = ["BRANCH_MANAGER", "WAITER", "CASHIER", "KITCHEN"];

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// Build a per-branch metrics row used by the dashboard and performance report.
async function branchMetrics(branch) {
  const where = { branchId: branch.id };
  const [orderCount, completedCount, tableCount, occupied, revenueAgg] =
    await Promise.all([
      prisma.order.count({ where }),
      prisma.order.count({ where: { ...where, status: "COMPLETED" } }),
      prisma.restaurantTable.count({ where }),
      prisma.restaurantTable.count({ where: { ...where, status: "OCCUPIED" } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        _count: true,
        where: { status: "PAID", order: where },
      }),
    ]);

  const revenue = Number(revenueAgg._sum.amount ?? 0);
  const paidCount = revenueAgg._count ?? 0;
  return {
    branchId: branch.id,
    name: branch.name,
    city: branch.city,
    orderCount,
    completedCount,
    revenue,
    avgOrderValue: paidCount > 0 ? Number((revenue / paidCount).toFixed(2)) : 0,
    tableUtilization: tableCount > 0 ? Number((occupied / tableCount).toFixed(2)) : 0,
  };
}

// GET /api/headquarters/dashboard — chain totals + per-branch breakdown.
export async function dashboard(req, res) {
  const today = startOfToday();
  const branches = await prisma.branch.findMany({ orderBy: { createdAt: "asc" } });
  const perBranch = await Promise.all(branches.map(branchMetrics));

  const [revenueTodayAgg, revenueTotalAgg, totalOrders] = await Promise.all([
    prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", paidAt: { gte: today } } }),
    prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID" } }),
    prisma.order.count(),
  ]);

  res.json({
    branchCount: branches.length,
    totalOrders,
    revenueToday: Number(revenueTodayAgg._sum.amount ?? 0),
    revenueTotal: Number(revenueTotalAgg._sum.amount ?? 0),
    branches: perBranch,
  });
}

// GET /api/headquarters/reports/performance — per-branch comparison.
export async function performance(req, res) {
  const branches = await prisma.branch.findMany({ orderBy: { createdAt: "asc" } });
  const rows = await Promise.all(branches.map(branchMetrics));
  rows.sort((a, b) => b.revenue - a.revenue);
  res.json({ branches: rows });
}

// GET /api/headquarters/reports/sales?from=&to=&branchId= — chain sales with per-branch split.
export async function sales(req, res) {
  const to = req.query.to ? new Date(req.query.to) : new Date();
  const from = req.query.from ? new Date(req.query.from) : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (isNaN(from) || isNaN(to)) {
    return res.status(400).json({ error: "Invalid from/to date" });
  }

  const orderFilter = req.query.branchId ? { branchId: req.query.branchId } : {};
  const payments = await prisma.payment.findMany({
    where: { status: "PAID", paidAt: { gte: from, lte: to }, order: orderFilter },
    select: { amount: true, paidAt: true, order: { select: { branchId: true } } },
    orderBy: { paidAt: "asc" },
  });

  let totalRevenue = 0;
  const byBranch = {};
  const byDay = {};
  for (const p of payments) {
    const amount = Number(p.amount);
    totalRevenue += amount;
    const bId = p.order.branchId;
    byBranch[bId] = (byBranch[bId] || 0) + amount;
    const day = p.paidAt.toISOString().slice(0, 10);
    byDay[day] = byDay[day] || { date: day, revenue: 0, count: 0 };
    byDay[day].revenue += amount;
    byDay[day].count += 1;
  }

  res.json({
    from: from.toISOString(),
    to: to.toISOString(),
    totalRevenue,
    paymentCount: payments.length,
    byBranch,
    byDay: Object.values(byDay),
  });
}

// POST /api/headquarters/staff — create a staff user in any branch.
export async function createStaff(req, res) {
  const { name, email, password, phone, role, branchId } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email and password are required" });
  }
  if (!STAFF_ROLES.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${STAFF_ROLES.join(", ")}` });
  }
  if (!branchId) {
    return res.status(400).json({ error: "branchId is required for staff" });
  }

  const branch = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!branch) return res.status(400).json({ error: "Branch not found" });

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return res.status(409).json({ error: "Email already registered" });

  const user = await prisma.user.create({
    data: { name, email, phone, role, branchId, password: await bcrypt.hash(password, 10) },
    select: { id: true, name: true, email: true, phone: true, role: true, branchId: true, createdAt: true },
  });
  res.status(201).json(user);
}
