import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import { signToken } from "../utils/jwt.js";

// Strip the password before returning a user object to the client.
function publicUser(user) {
  const { password, ...rest } = user;
  return rest;
}

// POST /api/auth/register — public, always creates a CUSTOMER account.
export async function register(req, res) {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ error: "name, email and password are required" });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { name, email, password: hashed, phone, role: "CUSTOMER" },
  });

  const token = signToken({ id: user.id, role: user.role, branchId: user.branchId });
  res.status(201).json({ token, user: publicUser(user) });
}

// POST /api/auth/login — public.
export async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = signToken({ id: user.id, role: user.role, branchId: user.branchId });
  res.json({ token, user: publicUser(user) });
}

// GET /api/auth/me — any authenticated user.
export async function me(req, res) {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  res.json({ user: publicUser(user) });
}
