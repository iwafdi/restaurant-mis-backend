import { Router } from "express";
import prisma from "../lib/prisma.js";

const router = Router();

// GET /api/public/branches — public list (id + name + city only) for order placement.
router.get("/branches", async (req, res) => {
  const branches = await prisma.branch.findMany({
    select: { id: true, name: true, city: true },
    orderBy: { name: "asc" },
  });
  res.json(branches);
});

export default router;
