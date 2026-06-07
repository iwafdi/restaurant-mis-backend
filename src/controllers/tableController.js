import prisma from "../lib/prisma.js";

const TABLE_STATUSES = ["AVAILABLE", "OCCUPIED", "RESERVED"];

// GET /api/tables — Admin, Manager, Waiter
export async function listTables(req, res) {
  const tables = await prisma.restaurantTable.findMany({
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

  const exists = await prisma.restaurantTable.findUnique({ where: { number } });
  if (exists) {
    return res.status(409).json({ error: "Table number already exists" });
  }

  const table = await prisma.restaurantTable.create({
    data: { number, capacity, status: status || "AVAILABLE" },
  });
  res.status(201).json(table);
}

// PUT /api/tables/:id — Admin, Manager, Waiter (waiters typically toggle status)
export async function updateTable(req, res) {
  const { number, capacity, status } = req.body;
  if (status && !TABLE_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid table status" });
  }
  const table = await prisma.restaurantTable.update({
    where: { id: req.params.id },
    data: { number, capacity, status },
  });
  res.json(table);
}

// DELETE /api/tables/:id — Admin
export async function deleteTable(req, res) {
  await prisma.restaurantTable.delete({ where: { id: req.params.id } });
  res.status(204).end();
}
