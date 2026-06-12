import prisma from "../lib/prisma.js";

// GET /api/branches — Admin, HQ. Each branch with quick counts.
export async function listBranches(req, res) {
  const branches = await prisma.branch.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { users: true, tables: true, orders: true } } },
  });
  res.json(branches);
}

// GET /api/branches/:id — Admin, HQ.
export async function getBranch(req, res) {
  const branch = await prisma.branch.findUnique({ where: { id: req.params.id } });
  if (!branch) return res.status(404).json({ error: "Branch not found" });
  res.json(branch);
}

// POST /api/branches — Admin, HQ.
export async function createBranch(req, res) {
  const { name, city, address, phone } = req.body;
  if (!name || !city) {
    return res.status(400).json({ error: "name and city are required" });
  }
  const branch = await prisma.branch.create({ data: { name, city, address, phone } });
  res.status(201).json(branch);
}

// PATCH /api/branches/:id — Admin, HQ.
export async function updateBranch(req, res) {
  const { name, city, address, phone } = req.body;
  const existing = await prisma.branch.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: "Branch not found" });
  const branch = await prisma.branch.update({
    where: { id: req.params.id },
    data: { name, city, address, phone },
  });
  res.json(branch);
}

// DELETE /api/branches/:id — Admin, HQ. Blocked if the branch still has data.
export async function deleteBranch(req, res) {
  const counts = await prisma.branch.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { users: true, tables: true, orders: true } } },
  });
  if (!counts) return res.status(404).json({ error: "Branch not found" });
  const c = counts._count;
  if (c.users > 0 || c.tables > 0 || c.orders > 0) {
    return res.status(409).json({
      error: "Branch still has users, tables, or orders; reassign or remove them first",
    });
  }
  await prisma.branch.delete({ where: { id: req.params.id } });
  res.status(204).end();
}
