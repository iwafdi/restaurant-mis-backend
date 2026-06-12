import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import menuRoutes from "./routes/menuRoutes.js";
import tableRoutes from "./routes/tableRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import branchRoutes from "./routes/branchRoutes.js";
import headquartersRoutes from "./routes/headquartersRoutes.js";
import publicBranchRoutes from "./routes/publicBranchRoutes.js";

const app = express();

// CLIENT_URL may list several allowed origins (comma-separated). In development
// we also accept any localhost / 127.0.0.1 origin, so the app works whether the
// browser is on http://localhost:5173 or http://127.0.0.1:5173.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const isDev = process.env.NODE_ENV !== "production";

function corsOrigin(origin, callback) {
  // Non-browser clients (curl, server-to-server) send no Origin — allow them.
  if (!origin) return callback(null, true);
  if (allowedOrigins.includes(origin)) return callback(null, true);
  if (isDev && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin not allowed by CORS: ${origin}`));
}

app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

// Health check (deployment smoke test)
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "restaurant-mis-backend" });
});

// --- API routes (mounted as phases are built) ---
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/tables", tableRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/headquarters", headquartersRoutes);
app.use("/api/public", publicBranchRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Centralized error handler — maps common Prisma errors to HTTP codes.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);

  // Prisma known request errors carry a `code` like "P2025".
  if (err.code === "P2025") {
    return res.status(404).json({ error: "Record not found" });
  }
  if (err.code === "P2002") {
    return res.status(409).json({ error: "Unique constraint violation" });
  }
  if (err.code === "P2003") {
    return res.status(400).json({ error: "Related record does not exist" });
  }

  const status = err.status || 500;
  res.status(status).json({ error: err.message || "Internal server error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`🍽️  restaurant-mis-backend listening on http://localhost:${PORT}`);
});

export default app;
