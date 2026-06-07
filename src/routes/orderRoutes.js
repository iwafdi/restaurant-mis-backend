import { Router } from "express";
import {
  createOrder,
  listOrders,
  myOrders,
  getOrder,
  updateOrderStatus,
  updateItemStatus,
  deleteOrder,
} from "../controllers/orderController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.get(
  "/",
  authenticate,
  requireRole("ADMIN", "MANAGER", "CASHIER", "KITCHEN", "WAITER"),
  listOrders
);
router.get("/my", authenticate, requireRole("CUSTOMER"), myOrders);
router.get("/:id", authenticate, getOrder); // owner-or-staff check inside

router.post(
  "/",
  authenticate,
  requireRole("WAITER", "CUSTOMER", "ADMIN", "MANAGER"),
  createOrder
);

router.put(
  "/:id/status",
  authenticate,
  requireRole("WAITER", "KITCHEN", "MANAGER", "ADMIN"),
  updateOrderStatus
);

router.put(
  "/:orderId/items/:itemId/status",
  authenticate,
  requireRole("KITCHEN", "WAITER", "ADMIN", "MANAGER"),
  updateItemStatus
);

router.delete("/:id", authenticate, requireRole("ADMIN", "MANAGER"), deleteOrder);

export default router;
