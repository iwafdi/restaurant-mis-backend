import prisma from "../lib/prisma.js";

// GET /api/menu — public. Optional ?categoryId= & ?available=true filters.
export async function listMenu(req, res) {
  const { categoryId, available } = req.query;
  const where = {};
  if (categoryId) where.categoryId = categoryId;
  if (available !== undefined) where.available = available === "true";

  const items = await prisma.menuItem.findMany({
    where,
    include: { category: true },
    orderBy: { name: "asc" },
  });
  res.json(items);
}

// GET /api/menu/:id — public
export async function getMenuItem(req, res) {
  const item = await prisma.menuItem.findUnique({
    where: { id: req.params.id },
    include: { category: true },
  });
  if (!item) return res.status(404).json({ error: "Menu item not found" });
  res.json(item);
}

// POST /api/menu — Admin, Manager
export async function createMenuItem(req, res) {
  const { name, description, price, imageUrl, available, categoryId } = req.body;
  if (!name || price === undefined || !categoryId) {
    return res
      .status(400)
      .json({ error: "name, price and categoryId are required" });
  }

  const item = await prisma.menuItem.create({
    data: {
      name,
      description,
      price,
      imageUrl,
      available: available ?? true,
      categoryId,
    },
    include: { category: true },
  });
  res.status(201).json(item);
}

// PUT /api/menu/:id — Admin, Manager
export async function updateMenuItem(req, res) {
  const { name, description, price, imageUrl, available, categoryId } = req.body;
  const item = await prisma.menuItem.update({
    where: { id: req.params.id },
    data: { name, description, price, imageUrl, available, categoryId },
    include: { category: true },
  });
  res.json(item);
}

// DELETE /api/menu/:id — Admin
export async function deleteMenuItem(req, res) {
  await prisma.menuItem.delete({ where: { id: req.params.id } });
  res.status(204).end();
}
