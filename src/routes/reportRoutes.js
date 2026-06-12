import { Router } from "express";
import { dashboard, sales } from "../controllers/reportController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.get("/dashboard", authenticate, requireRole("ADMIN", "BRANCH_MANAGER"), dashboard);
router.get("/sales", authenticate, requireRole("ADMIN", "BRANCH_MANAGER"), sales);

export default router;
