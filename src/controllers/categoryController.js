import prisma from "../lib/prisma.js";

// GET /api/categories — public
export async function listCategories(req, res) {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { items: true } } },
  });
  res.json(categories);
}

// POST /api/categories — Admin, Manager
export async function createCategory(req, res) {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: "name is required" });

  const exists = await prisma.category.findUnique({ where: { name } });
  if (exists) return res.status(409).json({ error: "Category already exists" });

  const category = await prisma.category.create({ data: { name, description } });
  res.status(201).json(category);
}

// PUT /api/categories/:id — Admin, Manager
export async function updateCategory(req, res) {
  const { id } = req.params;
  const { name, description } = req.body;
  const category = await prisma.category.update({
    where: { id },
    data: { name, description },
  });
  res.json(category);
}

// DELETE /api/categories/:id — Admin
export async function deleteCategory(req, res) {
  const { id } = req.params;
  await prisma.category.delete({ where: { id } });
  res.status(204).end();
}
