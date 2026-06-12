import { Router } from "express";
import {
  createPayment,
  listPayments,
  getPayment,
} from "../controllers/paymentController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.post(
  "/",
  authenticate,
  requireRole("CASHIER", "CUSTOMER", "ADMIN", "BRANCH_MANAGER"),
  createPayment
);
router.get(
  "/",
  authenticate,
  requireRole("ADMIN", "BRANCH_MANAGER", "CASHIER"),
  listPayments
);
router.get(
  "/:id",
  authenticate,
  requireRole("ADMIN", "BRANCH_MANAGER", "CASHIER"),
  getPayment
);

export default router;
