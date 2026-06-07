import { Router } from "express";
import { dashboard, sales } from "../controllers/reportController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.get("/dashboard", authenticate, requireRole("ADMIN", "MANAGER"), dashboard);
router.get("/sales", authenticate, requireRole("ADMIN", "MANAGER"), sales);

export default router;
