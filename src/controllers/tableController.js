import prisma from "../lib/prisma.js";
import { branchWhere, assertSameBranch } from "../lib/branchScope.js";

const TABLE_STATUSES = ["AVAILABLE", "OCCUPIED", "RESERVED"];

// GET /api/tables — Admin, Manager, Waiter
export async function listTables(req, res) {
  const tables = await prisma.restaurantTable.findMany({
    where: { ...branchWhere(req) },
    orderBy: { number: "asc" },
  });
  res.json(tables);
}

// POST /api/tables — Admin, Manager
export async function createTable(req, res) {
  const { number, capacity, status } = req.body;
  if (number === undefined || capacity === undefined) {
    return res.status(400).json({ error: "number and capacity are required" });
  }
  if (status && !TABLE_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid table status" });
  }

  // Branch staff create in their own branch; admins must pass branchId.
  const branchId = req.user.branchId || req.body.branchId;
  if (!branchId) {
    return res.status(400).json({ error: "branchId is required" });
  }

  const exists = await prisma.restaurantTable.findFirst({ where: { branchId, number } });
  if (exists) {
    return res.status(409).json({ error: "Table number already exists in this branch" });
  }

  const table = await prisma.restaurantTable.create({
    data: { number, capacity, status: status || "AVAILABLE", branchId },
  });
  res.status(201).json(table);
}

// PUT /api/tables/:id — Admin, Manager, Waiter (waiters typically toggle status)
export async function updateTable(req, res) {
  const { number, capacity, status } = req.body;
  if (status && !TABLE_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid table status" });
  }
  const existing = await prisma.restaurantTable.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: "Table not found" });
  assertSameBranch(req, existing.branchId);

  const table = await prisma.restaurantTable.update({
    where: { id: req.params.id },
    data: { number, capacity, status },
  });
  res.json(table);
}

// DELETE /api/tables/:id — Admin
export async function deleteTable(req, res) {
  const existing = await prisma.restaurantTable.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: "Table not found" });
  assertSameBranch(req, existing.branchId);

  await prisma.restaurantTable.delete({ where: { id: req.params.id } });
  res.status(204).end();
}
