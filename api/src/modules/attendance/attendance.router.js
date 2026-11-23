import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import {
  authorizeModule,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { AttendanceController } from "./attendance.controller.js";

const router = Router();

router.use(authenticate, resolveSchoolContext, authorizeModule("ATTENDANCE"));

router.get(
  "/recent",
  requirePermission("attendance:read"),
  AttendanceController.recentSummary,
);

export default router;
