import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeRoles,
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { AttendanceController } from "./attendance.controller.js";

const router = Router();

const attendanceGuard = [
  authenticate,
  resolveSchoolContext,
  requireModuleAccess("ATTENDANCE"),
];

const readGuard = [...attendanceGuard, requirePermission("attendance:read")];
const markGuard = [
  ...attendanceGuard,
  requirePermission("attendance:create", "attendance:update"),
];
const approveGuard = [
  ...attendanceGuard,
  requirePermission("attendance:approve"),
];
const policyGuard = [
  ...attendanceGuard,
  authorizeRoles("ADMIN", "BRANCH_ADMIN", "MANAGER"),
];
const staffAttendanceGuard = [
  ...attendanceGuard,
  requirePermission("attendance:staff"),
];
const reportsGuard = [
  ...attendanceGuard,
  requirePermission("attendance:reports", "reports:read"),
];

const parentPortalReadGuard = [
  authenticate,
  resolveSchoolContext,
  authorizeRoles("PARENT", "ADMIN", "BRANCH_ADMIN", "MANAGER", "STAFF"),
  requirePermission("attendance:parent_read", "attendance:read"),
];

const parentPortalWriteGuard = [
  authenticate,
  resolveSchoolContext,
  authorizeRoles("PARENT", "ADMIN", "BRANCH_ADMIN", "MANAGER", "STAFF"),
  requirePermission("attendance:parent_request", "attendance:create"),
];

const studentSelfGuard = [
  authenticate,
  resolveSchoolContext,
  authorizeRoles("STUDENT", "ADMIN", "MANAGER"),
  requirePermission("attendance:student_read", "attendance:read"),
];

// Dashboard & metadata
router.get("/attendance/recent", ...readGuard, AttendanceController.recentSummary);
router.get("/attendance/meta", ...readGuard, AttendanceController.meta);

// Sessions & marking
router.get("/attendance/sessions", ...readGuard, AttendanceController.listSessions);
router.post("/attendance/sessions/open", ...markGuard, AttendanceController.openSession);
router.get("/attendance/sessions/:id", ...readGuard, AttendanceController.getSession);
router.put(
  "/attendance/sessions/:id/records",
  ...markGuard,
  AttendanceController.upsertSessionRecords,
);
router.post(
  "/attendance/sessions/:id/submit",
  ...markGuard,
  AttendanceController.submitSession,
);
router.post(
  "/attendance/sessions/:id/lock",
  ...approveGuard,
  AttendanceController.lockSession,
);

// Corrections workflow
router.post(
  "/attendance/records/:recordId/corrections",
  ...markGuard,
  AttendanceController.requestCorrection,
);
router.get("/attendance/corrections", ...readGuard, AttendanceController.listCorrections);
router.patch(
  "/attendance/corrections/:id",
  ...approveGuard,
  AttendanceController.reviewCorrection,
);

// Student & class views
router.get(
  "/attendance/my-attendance",
  ...studentSelfGuard,
  AttendanceController.myAttendance,
);
router.get(
  "/attendance/students/:studentId",
  ...readGuard,
  AttendanceController.studentHistory,
);
router.get(
  "/attendance/classes/:streamId",
  ...readGuard,
  AttendanceController.classSummary,
);

// Absence reasons
router.get(
  "/attendance/absence-reasons",
  ...readGuard,
  AttendanceController.listReasons,
);
router.post(
  "/attendance/absence-reasons",
  ...policyGuard,
  AttendanceController.createReason,
);
router.patch(
  "/attendance/absence-reasons/:id",
  ...policyGuard,
  AttendanceController.updateReason,
);

// Absence requests (internal & staff)
router.get(
  "/attendance/absence-requests",
  ...readGuard,
  AttendanceController.listAbsenceRequests,
);
router.post(
  "/attendance/absence-requests",
  ...markGuard,
  AttendanceController.createAbsenceRequest,
);
router.patch(
  "/attendance/absence-requests/:id",
  ...approveGuard,
  AttendanceController.reviewAbsenceRequest,
);

// Policy & instructional calendar closures
router.get("/attendance/policy", ...readGuard, AttendanceController.getPolicy);
router.put("/attendance/policy", ...policyGuard, AttendanceController.updatePolicy);
router.get("/attendance/closures", ...readGuard, AttendanceController.listClosures);
router.post("/attendance/closures", ...policyGuard, AttendanceController.createClosure);
router.delete(
  "/attendance/closures/:id",
  ...policyGuard,
  AttendanceController.deleteClosure,
);

// Staff attendance
router.get(
  "/attendance/staff",
  ...staffAttendanceGuard,
  AttendanceController.getStaffAttendance,
);
router.put(
  "/attendance/staff",
  ...staffAttendanceGuard,
  AttendanceController.upsertStaffAttendance,
);

// Follow-up alerts
router.get("/attendance/alerts", ...readGuard, AttendanceController.listAlerts);
router.post(
  "/attendance/alerts/run",
  ...approveGuard,
  AttendanceController.runFollowUpAlerts,
);
router.patch(
  "/attendance/alerts/:id",
  ...markGuard,
  AttendanceController.updateAlertStatus,
);

// Reports & CSV export
router.get("/reports/attendance", ...reportsGuard, AttendanceController.reports);

// Parent portal endpoints
router.get(
  "/parent/attendance/overview",
  ...parentPortalReadGuard,
  AttendanceController.parentOverview,
);
router.get(
  "/parent/children/:studentId/attendance",
  ...parentPortalReadGuard,
  AttendanceController.parentChildAttendance,
);
router.get(
  "/parent/children/:studentId/absence-requests",
  ...parentPortalReadGuard,
  AttendanceController.listParentChildAbsenceRequests,
);
router.post(
  "/parent/children/:studentId/absence-requests",
  ...parentPortalWriteGuard,
  AttendanceController.createParentChildAbsenceRequest,
);

export default router;
