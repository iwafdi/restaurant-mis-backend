import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";

const ROLES = ["ADMIN", "HEADQUARTERS_MANAGER", "BRANCH_MANAGER", "WAITER", "CASHIER", "KITCHEN", "CUSTOMER"];

const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  branchId: true,
  createdAt: true,
  updatedAt: true,
};

// GET /api/users — Admin.
export async function listUsers(req, res) {
  const users = await prisma.user.findMany({
    select: userSelect,
    orderBy: { createdAt: "desc" },
  });
  res.json(users);
}

// POST /api/users — Admin. Creates a staff user with an explicit role.
export async function createUser(req, res) {
  const { name, email, password, phone, role, branchId } = req.body;
  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ error: "name, email and password are required" });
  }
  if (role && !ROLES.includes(role)) {
    return res.status(400).json({ error: "Invalid role" });
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return res.status(409).json({ error: "Email already registered" });

  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone,
      role: role || "WAITER",
      branchId: branchId || null,
      password: await bcrypt.hash(password, 10),
    },
    select: userSelect,
  });
  res.status(201).json(user);
}

// GET /api/users/:id — Admin.
export async function getUser(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: userSelect,
  });
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
}

// PUT /api/users/:id — Admin. May change role and/or reset password.
export async function updateUser(req, res) {
  const { name, email, phone, role, password, branchId } = req.body;
  if (role && !ROLES.includes(role)) {
    return res.status(400).json({ error: "Invalid role" });
  }

  const data = { name, email, phone, role };
  if (branchId !== undefined) data.branchId = branchId || null;
  if (password) data.password = await bcrypt.hash(password, 10);

  const user = await prisma.user.update({
    where: { id: req.params.id },
    data,
    select: userSelect,
  });
  res.json(user);
}

// DELETE /api/users/:id — Admin. Cannot delete yourself.
export async function deleteUser(req, res) {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: "You cannot delete your own account" });
  }
  await prisma.user.delete({ where: { id: req.params.id } });
  res.status(204).end();
}
