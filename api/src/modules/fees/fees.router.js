import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import {
  authorizeModule,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { FeesController } from "./fees.controller.js";

const router = Router();

router.use(authenticate, resolveSchoolContext, authorizeModule("FEES"));

router.get("/summary", requirePermission("fees:read"), FeesController.summary);
router.get("/invoices", requirePermission("fees:read"), FeesController.invoices);
router.get("/payments", requirePermission("fees:read"), FeesController.payments);

export default router;
