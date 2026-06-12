import { Router } from "express";
import {
  dashboard,
  performance,
  sales,
  createStaff,
} from "../controllers/headquartersController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.use(authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"));

router.get("/dashboard", dashboard);
router.get("/reports/performance", performance);
router.get("/reports/sales", sales);
router.post("/staff", createStaff);

export default router;
