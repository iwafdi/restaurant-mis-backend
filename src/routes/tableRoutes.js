import { Router } from "express";
import {
  listTables,
  createTable,
  updateTable,
  deleteTable,
} from "../controllers/tableController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.get("/", authenticate, requireRole("ADMIN", "MANAGER", "WAITER"), listTables);
router.post("/", authenticate, requireRole("ADMIN", "MANAGER"), createTable);
router.put(
  "/:id",
  authenticate,
  requireRole("ADMIN", "MANAGER", "WAITER"),
  updateTable
);
router.delete("/:id", authenticate, requireRole("ADMIN"), deleteTable);

export default router;
