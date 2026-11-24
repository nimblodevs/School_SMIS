import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeRoles,
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { CocurricularController } from "./cocurricular.controller.js";

const router = Router();

const cocurricularGuard = [
  authenticate,
  resolveSchoolContext,
  requireModuleAccess("COCURRICULAR"),
];

const readGuard = [
  ...cocurricularGuard,
  requirePermission("cocurricular:read"),
];

const manageAssignedGuard = [
  ...cocurricularGuard,
  requirePermission(
    "cocurricular:create",
    "cocurricular:update",
    "cocurricular:manage_assigned",
  ),
];

const coordinatorCreateGuard = [
  ...cocurricularGuard,
  requirePermission("cocurricular:create"),
];

const coordinatorDeleteGuard = [
  ...cocurricularGuard,
  requirePermission("cocurricular:delete"),
];

// Metadata & Patron Dashboard
router.get(
  "/cocurricular/meta",
  ...readGuard,
  CocurricularController.meta,
);
router.get(
  "/cocurricular/patron-dashboard",
  ...cocurricularGuard,
  requirePermission("cocurricular:read", "cocurricular:manage_assigned"),
  CocurricularController.patronDashboard,
);

// Activities CRUD
router.get(
  "/activities",
  ...readGuard,
  CocurricularController.listActivities,
);
router.post(
  "/activities",
  ...coordinatorCreateGuard,
  CocurricularController.createActivity,
);
router.get(
  "/activities/:activityId",
  ...readGuard,
  CocurricularController.getActivity,
);
router.patch(
  "/activities/:activityId",
  ...manageAssignedGuard,
  CocurricularController.updateActivity,
);
router.delete(
  "/activities/:activityId",
  ...coordinatorDeleteGuard,
  CocurricularController.deleteActivity,
);

// Staff / Patrons / Coaches
router.get(
  "/activities/:activityId/staff",
  ...readGuard,
  CocurricularController.listStaff,
);
router.post(
  "/activities/:activityId/staff",
  ...coordinatorCreateGuard,
  CocurricularController.assignStaff,
);
router.delete(
  "/activities/:activityId/staff/:staffAssignmentId",
  ...coordinatorDeleteGuard,
  CocurricularController.removeStaff,
);

// Memberships
router.get(
  "/activities/:activityId/members",
  ...readGuard,
  CocurricularController.listMembers,
);
router.post(
  "/activities/:activityId/members",
  ...manageAssignedGuard,
  CocurricularController.addMember,
);
router.post(
  "/activities/:activityId/members/bulk",
  ...manageAssignedGuard,
  CocurricularController.bulkAddMembers,
);
router.patch(
  "/activities/:activityId/members/:membershipId",
  ...manageAssignedGuard,
  CocurricularController.updateMember,
);
router.delete(
  "/activities/:activityId/members/:membershipId",
  ...manageAssignedGuard,
  CocurricularController.withdrawMember,
);

// Sessions & Session Attendance
router.get(
  "/activities/:activityId/sessions",
  ...readGuard,
  CocurricularController.listSessions,
);
router.post(
  "/activities/:activityId/sessions",
  ...manageAssignedGuard,
  CocurricularController.createSession,
);
router.patch(
  "/activities/:activityId/sessions/:sessionId",
  ...manageAssignedGuard,
  CocurricularController.updateSession,
);
router.delete(
  "/activities/:activityId/sessions/:sessionId",
  ...manageAssignedGuard,
  CocurricularController.deleteSession,
);
router.get(
  "/sessions/:sessionId/attendance",
  ...readGuard,
  CocurricularController.getSessionAttendance,
);
router.put(
  "/sessions/:sessionId/attendance",
  ...manageAssignedGuard,
  CocurricularController.recordSessionAttendance,
);
router.post(
  "/sessions/:sessionId/attendance",
  ...manageAssignedGuard,
  CocurricularController.recordSessionAttendance,
);

// Events, Notifications & Participants
router.get(
  "/activities/:activityId/events",
  ...readGuard,
  CocurricularController.listEvents,
);
router.post(
  "/activities/:activityId/events",
  ...manageAssignedGuard,
  CocurricularController.createEvent,
);
router.patch(
  "/activities/:activityId/events/:eventId",
  ...manageAssignedGuard,
  CocurricularController.updateEvent,
);
router.delete(
  "/activities/:activityId/events/:eventId",
  ...manageAssignedGuard,
  CocurricularController.deleteEvent,
);
router.post(
  "/activities/:activityId/events/:eventId/notify",
  ...manageAssignedGuard,
  CocurricularController.notifyEvent,
);
router.get(
  "/events/:eventId/participants",
  ...readGuard,
  CocurricularController.listEventParticipants,
);
router.post(
  "/events/:eventId/participants",
  ...manageAssignedGuard,
  CocurricularController.addEventParticipant,
);
router.patch(
  "/events/:eventId/participants/:participantId",
  ...manageAssignedGuard,
  CocurricularController.updateEventParticipant,
);
router.delete(
  "/events/:eventId/participants/:participantId",
  ...manageAssignedGuard,
  CocurricularController.removeEventParticipant,
);

// Achievements (Activity-level & Student-level)
router.post(
  "/activities/:activityId/achievements",
  ...manageAssignedGuard,
  CocurricularController.createActivityAchievement,
);
router.get(
  "/students/:studentId/activities",
  ...readGuard,
  CocurricularController.getStudentActivities,
);
router.get(
  "/students/:studentId/achievements",
  ...readGuard,
  CocurricularController.listStudentAchievements,
);
router.post(
  "/students/:studentId/achievements",
  ...manageAssignedGuard,
  CocurricularController.createStudentAchievement,
);
router.patch(
  "/students/:studentId/achievements/:achievementId",
  ...manageAssignedGuard,
  CocurricularController.updateStudentAchievement,
);
router.delete(
  "/students/:studentId/achievements/:achievementId",
  ...manageAssignedGuard,
  CocurricularController.deleteStudentAchievement,
);

// Parent read-only views
router.get(
  "/parent/children",
  ...readGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  CocurricularController.listParentChildren,
);
router.get(
  "/parent/children/:studentId/activities",
  ...readGuard,
  authorizeRoles("PARENT", "ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  CocurricularController.getParentChildActivities,
);

// Co-curricular reports
router.get(
  "/reports/cocurricular",
  ...readGuard,
  authorizeRoles("ADMIN", "MANAGER", "BRANCH_ADMIN", "TEACHER", "STAFF"),
  CocurricularController.reports,
);

export default router;
