import { Router } from "express";
import {
  listBranches,
  getBranch,
  createBranch,
  updateBranch,
  deleteBranch,
} from "../controllers/branchController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();

router.use(authenticate, requireRole("ADMIN", "HEADQUARTERS_MANAGER"));

router.get("/", listBranches);
router.post("/", createBranch);
router.get("/:id", getBranch);
router.patch("/:id", updateBranch);
router.delete("/:id", deleteBranch);

export default router;
