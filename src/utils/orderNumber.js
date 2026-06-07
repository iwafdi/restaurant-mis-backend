import prisma from "../lib/prisma.js";

// Generates a human-readable order number like ORD-20260604-0001.
// The sequence resets each day (based on the count of orders created today).
export async function generateOrderNumber() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const datePart = `${yyyy}${mm}${dd}`;

  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const countToday = await prisma.order.count({
    where: { createdAt: { gte: startOfDay } },
  });

  const seq = String(countToday + 1).padStart(4, "0");
  return `ORD-${datePart}-${seq}`;
}
