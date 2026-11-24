import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeRoles,
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { VisitorsController } from "./visitors.controller.js";

const router = Router();

const visitorsGuard = [
  authenticate,
  resolveSchoolContext,
  requireModuleAccess("VISITORS"),
];

const staffOrTeacherReadGuard = [
  ...visitorsGuard,
  requirePermission("visitors:read"),
];

const gateOperatorGuard = [
  ...visitorsGuard,
  requirePermission("visitors:create", "visitors:update"),
];

const adminManagerGuard = [
  ...visitorsGuard,
  authorizeRoles("ADMIN", "MANAGER"),
];

// Metadata & Settings
router.get(
  "/visitors/meta",
  ...visitorsGuard,
  requirePermission("visitors:read", "visitors:parent_guardians"),
  VisitorsController.meta,
);
router.get(
  "/visitors/settings",
  ...staffOrTeacherReadGuard,
  VisitorsController.getSettings,
);
router.patch(
  "/visitors/settings",
  ...adminManagerGuard,
  VisitorsController.updateSettings,
);

// Visitors directory / lookup
router.get(
  "/visitors",
  ...staffOrTeacherReadGuard,
  VisitorsController.searchVisitors,
);
router.post(
  "/visitors",
  ...gateOperatorGuard,
  VisitorsController.createVisitor,
);
router.patch(
  "/visitors/:visitorId",
  ...gateOperatorGuard,
  VisitorsController.updateVisitor,
);

// Visits & Gate flow
router.get(
  "/visits",
  ...staffOrTeacherReadGuard,
  VisitorsController.listVisits,
);
router.get(
  "/visits/on-site",
  ...staffOrTeacherReadGuard,
  VisitorsController.listOnSite,
);
router.post(
  "/visits/pre-register",
  ...visitorsGuard,
  requirePermission("visitors:pre_register", "visitors:create"),
  VisitorsController.preRegisterVisit,
);
router.post(
  "/visits/walk-in",
  ...gateOperatorGuard,
  VisitorsController.walkInCheckIn,
);
router.post(
  "/visits/:visitId/check-in",
  ...visitorsGuard,
  requirePermission("visitors:update", "visitors:approve_own"),
  VisitorsController.checkInVisit,
);
router.post(
  "/visits/:visitId/approve",
  ...visitorsGuard,
  requirePermission("visitors:update", "visitors:approve_own"),
  VisitorsController.checkInVisit,
);
router.post(
  "/visits/:visitId/check-out",
  ...gateOperatorGuard,
  VisitorsController.checkOutVisit,
);
router.post(
  "/visits/:visitId/deny",
  ...visitorsGuard,
  requirePermission("visitors:update", "visitors:approve_own"),
  VisitorsController.denyVisit,
);
router.post(
  "/visits/:visitId/cancel",
  ...visitorsGuard,
  requirePermission("visitors:update", "visitors:pre_register"),
  VisitorsController.cancelVisit,
);
router.post(
  "/visits/jobs/run",
  ...adminManagerGuard,
  VisitorsController.runLifecycleJobs,
);

// Visit purposes
router.get(
  "/visit-purposes",
  ...staffOrTeacherReadGuard,
  VisitorsController.listPurposes,
);
router.post(
  "/visit-purposes",
  ...adminManagerGuard,
  VisitorsController.createPurpose,
);
router.patch(
  "/visit-purposes/:purposeId",
  ...adminManagerGuard,
  VisitorsController.updatePurpose,
);
router.delete(
  "/visit-purposes/:purposeId",
  ...adminManagerGuard,
  VisitorsController.deletePurpose,
);

// Blacklist / Watchlist
router.get(
  "/blacklist",
  ...gateOperatorGuard,
  VisitorsController.listBlacklist,
);
router.post(
  "/blacklist",
  ...adminManagerGuard,
  VisitorsController.addToBlacklist,
);
router.delete(
  "/blacklist/:entryId",
  ...adminManagerGuard,
  VisitorsController.removeFromBlacklist,
);

// Student Pickups & Authorized Guardians
router.get(
  "/pickups",
  ...staffOrTeacherReadGuard,
  VisitorsController.listPickups,
);
router.post(
  "/pickups",
  ...visitorsGuard,
  requirePermission("visitors:authorize_pickup", "visitors:create"),
  VisitorsController.createPickup,
);
router.get(
  "/students/:studentId/authorized-guardians",
  ...staffOrTeacherReadGuard,
  VisitorsController.listStudentGuardians,
);
router.post(
  "/students/:studentId/authorized-guardians",
  ...gateOperatorGuard,
  VisitorsController.createStudentGuardian,
);
router.patch(
  "/students/:studentId/authorized-guardians/:guardianId",
  ...gateOperatorGuard,
  VisitorsController.updateStudentGuardian,
);
router.delete(
  "/students/:studentId/authorized-guardians/:guardianId",
  ...gateOperatorGuard,
  VisitorsController.deleteStudentGuardian,
);

// Parent Portal Authorized Collectors & Pickup History
router.get(
  "/parent/visitor-children",
  ...visitorsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.listParentChildren,
);
router.get(
  "/parent/children/:studentId/guardians",
  ...visitorsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.listStudentGuardians,
);
router.post(
  "/parent/children/:studentId/guardians",
  ...visitorsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.createStudentGuardian,
);
router.patch(
  "/parent/children/:studentId/guardians/:guardianId",
  ...visitorsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.updateStudentGuardian,
);
router.delete(
  "/parent/children/:studentId/guardians/:guardianId",
  ...visitorsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.deleteStudentGuardian,
);
router.get(
  "/parent/children/:studentId/pickups",
  ...visitorsGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.listParentChildPickups,
);

// Reports
router.get(
  "/reports/visitors",
  ...visitorsGuard,
  requirePermission("visitors:reports", "reports:read"),
  authorizeRoles("ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  VisitorsController.reports,
);

export default router;
