import { Router } from "express";
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.get("/", listCategories); // public
router.post("/", authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"), createCategory);
router.put("/:id", authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"), updateCategory);
router.delete("/:id", authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"), deleteCategory);

export default router;
