import { PrismaClient } from "@prisma/client";

// Single PrismaClient instance reused across the app (avoids exhausting DB
// connections during dev hot-reloads).
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ log: ["warn", "error"] });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
