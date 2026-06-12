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

router.get("/", authenticate, requireRole("ADMIN", "BRANCH_MANAGER", "WAITER"), listTables);
router.post("/", authenticate, requireRole("ADMIN", "BRANCH_MANAGER"), createTable);
router.put(
  "/:id",
  authenticate,
  requireRole("ADMIN", "BRANCH_MANAGER", "WAITER"),
  updateTable
);
router.delete("/:id", authenticate, requireRole("ADMIN", "BRANCH_MANAGER"), deleteTable);

export default router;
