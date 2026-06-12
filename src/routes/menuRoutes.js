import { Router } from "express";
import {
  listMenu,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} from "../controllers/menuController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.get("/", listMenu); // public
router.get("/:id", getMenuItem); // public
router.post("/", authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"), createMenuItem);
router.put("/:id", authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"), updateMenuItem);
router.delete("/:id", authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"), deleteMenuItem);

export default router;
