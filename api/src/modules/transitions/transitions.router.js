import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeRoles,
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { clientIpKey } from "../../shared/http/rateLimitKey.js";
import { TransitionsController } from "./transitions.controller.js";

const router = Router();

const verifyDocumentRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  keyGenerator: clientIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many document verification requests. Please try again shortly.",
    },
  },
});

const transitionsGuard = [
  authenticate,
  resolveSchoolContext,
  requireModuleAccess("STUDENT_TRANSITIONS"),
];

const readGuard = [...transitionsGuard, requirePermission("transitions:read")];
const createGuard = [
  ...transitionsGuard,
  requirePermission("transitions:create"),
];
const updateGuard = [
  ...transitionsGuard,
  requirePermission("transitions:update"),
];
const adminManagerGuard = [
  ...transitionsGuard,
  authorizeRoles("ADMIN", "MANAGER"),
];

// Metadata & Settings
router.get(
  "/transitions/meta",
  ...transitionsGuard,
  requirePermission("transitions:read", "transitions:parent_read"),
  TransitionsController.meta,
);
router.get(
  "/transitions/templates",
  ...transitionsGuard,
  requirePermission("transitions:read", "transitions:parent_read"),
  TransitionsController.listDocumentTemplates,
);
router.get(
  "/transitions/verify",
  verifyDocumentRateLimit,
  TransitionsController.verifyDocument,
);
router.patch(
  "/transitions/settings",
  ...adminManagerGuard,
  TransitionsController.updateSettings,
);
router.post(
  "/transitions/suspensions/sync",
  ...transitionsGuard,
  requirePermission("transitions:update"),
  TransitionsController.syncExpiredSuspensions,
);

// Promotion Rules
router.get(
  "/promotion-rules",
  ...readGuard,
  TransitionsController.listPromotionRules,
);
router.put(
  "/promotion-rules",
  ...transitionsGuard,
  requirePermission("transitions:rules"),
  TransitionsController.upsertPromotionRule,
);
router.delete(
  "/promotion-rules/:ruleId",
  ...transitionsGuard,
  requirePermission("transitions:rules"),
  TransitionsController.deletePromotionRule,
);

// Batch Promotion & Graduation Runs
router.get(
  "/promotion-runs",
  ...readGuard,
  TransitionsController.listPromotionRuns,
);
router.post(
  "/promotion-runs",
  ...createGuard,
  TransitionsController.createPromotionRun,
);
router.get(
  "/promotion-runs/:runId",
  ...readGuard,
  TransitionsController.getPromotionRun,
);
router.get(
  "/promotion-runs/:runId/preview",
  ...readGuard,
  TransitionsController.getPromotionRun,
);
router.patch(
  "/promotion-runs/:runId/items/:itemId",
  ...transitionsGuard,
  requirePermission("transitions:override_run", "transitions:update"),
  TransitionsController.overridePromotionRunItem,
);
router.post(
  "/promotion-runs/:runId/streams",
  ...updateGuard,
  TransitionsController.allocateRunStreams,
);
router.post(
  "/promotion-runs/:runId/approve",
  ...transitionsGuard,
  requirePermission("transitions:approve_run"),
  TransitionsController.approvePromotionRun,
);
router.post(
  "/promotion-runs/:runId/execute",
  ...transitionsGuard,
  requirePermission("transitions:execute_run"),
  TransitionsController.executePromotionRun,
);
router.post(
  "/promotion-runs/:runId/rollback",
  ...transitionsGuard,
  requirePermission("transitions:rollback_run"),
  TransitionsController.rollbackPromotionRun,
);

// Student Lifecycle Actions & Status History
router.get(
  "/students/:studentId/status-history",
  ...readGuard,
  TransitionsController.getStudentStatusHistory,
);
router.post(
  "/students/:studentId/suspensions",
  ...createGuard,
  TransitionsController.suspendStudent,
);
router.post(
  "/students/:studentId/suspensions/end",
  ...updateGuard,
  TransitionsController.reinstateStudent,
);
router.post(
  "/students/:studentId/reinstate",
  ...updateGuard,
  TransitionsController.reinstateStudent,
);
router.post(
  "/students/:studentId/withdraw",
  ...updateGuard,
  TransitionsController.withdrawStudent,
);
router.post(
  "/students/:studentId/expel",
  ...transitionsGuard,
  requirePermission("transitions:expel_approve"),
  TransitionsController.expelStudent,
);
router.post(
  "/students/:studentId/transfer-out",
  ...createGuard,
  TransitionsController.startTransferOut,
);
router.post(
  "/students/:studentId/transfer-out/approve",
  ...transitionsGuard,
  requirePermission("transitions:approve_run", "transitions:reverse"),
  authorizeRoles("ADMIN", "MANAGER", "BRANCH_ADMIN"),
  TransitionsController.approveTransferOut,
);
router.post(
  "/students/:studentId/transfer-out/complete",
  ...transitionsGuard,
  authorizeRoles("ADMIN", "MANAGER", "BRANCH_ADMIN"),
  TransitionsController.completeTransferOut,
);
router.patch(
  "/students/:studentId/exit-clearance",
  ...transitionsGuard,
  requirePermission(
    "transitions:clearance_fees",
    "transitions:clearance_departments",
    "transitions:update",
  ),
  TransitionsController.updateExitClearanceItem,
);
router.post(
  "/students/:studentId/exit-clearance/waive",
  ...adminManagerGuard,
  TransitionsController.waiveExitClearance,
);
router.post(
  "/students/:studentId/graduate",
  ...transitionsGuard,
  requirePermission("transitions:execute_run"),
  TransitionsController.graduateStudent,
);
router.post(
  "/students/:studentId/readmit",
  ...transitionsGuard,
  requirePermission("transitions:readmit"),
  TransitionsController.readmitStudent,
);
router.post(
  "/students/:studentId/reverse-status",
  ...transitionsGuard,
  requirePermission("transitions:reverse"),
  TransitionsController.reverseStatus,
);

// Transfers, Clearances, Graduations & Reports
router.get(
  "/transfers-out",
  ...readGuard,
  TransitionsController.listTransfersOut,
);
router.get(
  "/exit-clearances",
  ...readGuard,
  TransitionsController.listExitClearances,
);
router.get(
  "/graduations",
  ...readGuard,
  TransitionsController.listGraduations,
);
router.get(
  "/transfers-in",
  ...readGuard,
  TransitionsController.listTransfersIn,
);
router.post(
  "/transfers-in",
  ...createGuard,
  TransitionsController.createTransferIn,
);
router.post(
  "/transfers-in/:transferInId/approve",
  ...transitionsGuard,
  authorizeRoles("ADMIN", "MANAGER", "BRANCH_ADMIN"),
  TransitionsController.approveTransferIn,
);
router.get(
  "/reports/transitions",
  ...transitionsGuard,
  requirePermission("transitions:reports"),
  TransitionsController.reports,
);

// Parent Read-Only Portal
router.get(
  "/parent/transitions",
  ...transitionsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  TransitionsController.parentTransitions,
);

export default router;
