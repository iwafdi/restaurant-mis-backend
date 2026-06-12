import prisma from "../lib/prisma.js";
import { branchWhere } from "../lib/branchScope.js";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// GET /api/reports/dashboard — Admin, Manager. Snapshot KPIs.
export async function dashboard(req, res) {
  const today = startOfToday();

  const bw = branchWhere(req);

  const [
    ordersToday,
    totalOrders,
    activeOrders,
    completedOrders,
    totalTables,
    occupiedTables,
    menuItems,
    customers,
    revenueTodayAgg,
    revenueTotalAgg,
  ] = await Promise.all([
    prisma.order.count({ where: { ...bw, createdAt: { gte: today } } }),
    prisma.order.count({ where: { ...bw } }),
    prisma.order.count({ where: { ...bw, status: { in: ["PENDING", "PREPARING", "READY", "SERVED"] } } }),
    prisma.order.count({ where: { ...bw, status: "COMPLETED" } }),
    prisma.restaurantTable.count({ where: { ...bw } }),
    prisma.restaurantTable.count({ where: { ...bw, status: "OCCUPIED" } }),
    prisma.menuItem.count(),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", paidAt: { gte: today }, order: bw } }),
    prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", order: bw } }),
  ]);

  res.json({
    ordersToday,
    totalOrders,
    activeOrders,
    completedOrders,
    tables: { total: totalTables, occupied: occupiedTables },
    menuItems,
    customers,
    revenueToday: Number(revenueTodayAgg._sum.amount ?? 0),
    revenueTotal: Number(revenueTotalAgg._sum.amount ?? 0),
  });
}

// GET /api/reports/sales?from=&to= — Admin, Manager. Revenue over a date range
// (defaults to the last 30 days), with a per-day breakdown.
export async function sales(req, res) {
  const to = req.query.to ? new Date(req.query.to) : new Date();
  const from = req.query.from
    ? new Date(req.query.from)
    : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);

  if (isNaN(from) || isNaN(to)) {
    return res.status(400).json({ error: "Invalid from/to date" });
  }

  const payments = await prisma.payment.findMany({
    where: { status: "PAID", paidAt: { gte: from, lte: to }, order: branchWhere(req) },
    select: { amount: true, paidAt: true, method: true },
    orderBy: { paidAt: "asc" },
  });

  let totalRevenue = 0;
  const byDay = {};
  const byMethod = {};
  for (const p of payments) {
    const amount = Number(p.amount);
    totalRevenue += amount;
    const day = p.paidAt.toISOString().slice(0, 10);
    byDay[day] = byDay[day] || { date: day, revenue: 0, count: 0 };
    byDay[day].revenue += amount;
    byDay[day].count += 1;
    byMethod[p.method] = (byMethod[p.method] || 0) + amount;
  }

  res.json({
    from: from.toISOString(),
    to: to.toISOString(),
    totalRevenue,
    paymentCount: payments.length,
    byDay: Object.values(byDay),
    byMethod,
  });
}
