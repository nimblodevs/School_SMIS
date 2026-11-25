import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeModule,
  authorizeRoles,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { TimetableController } from "./timetable.controller.js";

const timetableModuleRouter = Router();

const authSchool = [authenticate, resolveSchoolContext];
const timetableGuard = [...authSchool, authorizeModule("TIMETABLE")];

// Student & Teacher personal schedule view
timetableModuleRouter.get(
  "/timetable/my-timetable",
  ...authSchool,
  authorizeRoles(
    "SUPER_ADMIN",
    "ADMIN",
    "BRANCH_ADMIN",
    "MANAGER",
    "TEACHER",
    "STUDENT",
    "STAFF",
  ),
  requirePermission("timetable:read", "timetable:student_read"),
  TimetableController.getMyTimetable,
);

// Parent read-only child timetable portal
timetableModuleRouter.get(
  "/parent/children/:id/timetable",
  ...authSchool,
  authorizeRoles("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER", "PARENT"),
  requirePermission("timetable:parent_read", "timetable:read"),
  TimetableController.getParentChildTimetable,
);

// Metadata & Settings
timetableModuleRouter.get(
  "/timetable/meta",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.getMeta,
);
timetableModuleRouter.get(
  "/timetable/settings",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.getSettings,
);
timetableModuleRouter.put(
  "/timetable/settings",
  ...timetableGuard,
  requirePermission("timetable:settings", "timetable:update"),
  TimetableController.updateSettings,
);

// Periods
timetableModuleRouter.get(
  "/timetable/periods",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.listPeriods,
);
timetableModuleRouter.post(
  "/timetable/periods",
  ...timetableGuard,
  requirePermission("timetable:settings", "timetable:create"),
  TimetableController.createPeriod,
);
timetableModuleRouter.patch(
  "/timetable/periods/:id",
  ...timetableGuard,
  requirePermission("timetable:settings", "timetable:update"),
  TimetableController.updatePeriod,
);
timetableModuleRouter.delete(
  "/timetable/periods/:id",
  ...timetableGuard,
  requirePermission("timetable:settings", "timetable:update"),
  TimetableController.deletePeriod,
);

// Rooms
timetableModuleRouter.get(
  "/timetable/rooms",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.listRooms,
);
timetableModuleRouter.post(
  "/timetable/rooms",
  ...timetableGuard,
  requirePermission("timetable:create", "timetable:settings"),
  TimetableController.createRoom,
);
timetableModuleRouter.patch(
  "/timetable/rooms/:id",
  ...timetableGuard,
  requirePermission("timetable:update", "timetable:settings"),
  TimetableController.updateRoom,
);
timetableModuleRouter.delete(
  "/timetable/rooms/:id",
  ...timetableGuard,
  requirePermission("timetable:update", "timetable:settings"),
  TimetableController.deleteRoom,
);

// Subject Allocations
timetableModuleRouter.get(
  "/timetable/allocations",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.listAllocations,
);
timetableModuleRouter.post(
  "/timetable/allocations",
  ...timetableGuard,
  requirePermission("timetable:create"),
  TimetableController.createAllocation,
);
timetableModuleRouter.post(
  "/timetable/allocations/copy-from-term",
  ...timetableGuard,
  requirePermission("timetable:create"),
  TimetableController.copyAllocations,
);
timetableModuleRouter.post(
  "/timetable/allocations/bulk",
  ...timetableGuard,
  requirePermission("timetable:create"),
  TimetableController.bulkCreateAllocations,
);
timetableModuleRouter.patch(
  "/timetable/allocations/:id",
  ...timetableGuard,
  requirePermission("timetable:update"),
  TimetableController.updateAllocation,
);
timetableModuleRouter.delete(
  "/timetable/allocations/:id",
  ...timetableGuard,
  requirePermission("timetable:update"),
  TimetableController.deleteAllocation,
);

// Teacher Availability
timetableModuleRouter.get(
  "/timetable/availability",
  ...timetableGuard,
  requirePermission("timetable:read", "timetable:availability_self"),
  TimetableController.listAvailabilities,
);
timetableModuleRouter.put(
  "/timetable/availability",
  ...timetableGuard,
  requirePermission("timetable:update", "timetable:availability_self"),
  TimetableController.upsertAvailability,
);
timetableModuleRouter.post(
  "/timetable/availability",
  ...timetableGuard,
  requirePermission("timetable:create", "timetable:availability_self"),
  TimetableController.upsertAvailability,
);
timetableModuleRouter.patch(
  "/timetable/availability/:id/approve",
  ...timetableGuard,
  requirePermission("timetable:update", "timetable:publish"),
  TimetableController.reviewAvailability,
);

// Versions & Publishing
timetableModuleRouter.get(
  "/timetable/versions",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.listVersions,
);
timetableModuleRouter.post(
  "/timetable/versions",
  ...timetableGuard,
  requirePermission("timetable:create"),
  TimetableController.createVersion,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/clone",
  ...timetableGuard,
  requirePermission("timetable:create"),
  TimetableController.cloneVersion,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/archive",
  ...timetableGuard,
  requirePermission("timetable:publish", "timetable:update"),
  TimetableController.archiveVersion,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/validate",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.validateVersion,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/publish",
  ...timetableGuard,
  requirePermission("timetable:publish", "timetable:update"),
  TimetableController.publishVersion,
);
timetableModuleRouter.get(
  "/timetable/versions/:id/export",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.exportVersion,
);

// Timetable Entries (Grid slots, live conflict check, swap, lock)
timetableModuleRouter.get(
  "/timetable/versions/:id/entries",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.listEntries,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/entries/check",
  ...timetableGuard,
  requirePermission("timetable:create", "timetable:update"),
  TimetableController.checkPlacement,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/entries",
  ...timetableGuard,
  requirePermission("timetable:create"),
  TimetableController.createEntry,
);
timetableModuleRouter.post(
  "/timetable/versions/:id/entries/swap",
  ...timetableGuard,
  requirePermission("timetable:update"),
  TimetableController.swapEntries,
);
timetableModuleRouter.patch(
  "/timetable/versions/:id/entries/:entryId",
  ...timetableGuard,
  requirePermission("timetable:update"),
  TimetableController.updateEntry,
);
timetableModuleRouter.patch(
  "/timetable/versions/:id/entries/:entryId/lock",
  ...timetableGuard,
  requirePermission("timetable:publish", "timetable:update"),
  TimetableController.lockEntry,
);
timetableModuleRouter.delete(
  "/timetable/versions/:id/entries/:entryId",
  ...timetableGuard,
  requirePermission("timetable:update"),
  TimetableController.deleteEntry,
);

// Class, Teacher, Room views
timetableModuleRouter.get(
  "/timetable/views/class/:id",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.getClassView,
);
timetableModuleRouter.get(
  "/timetable/views/teacher/:id",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.getTeacherView,
);
timetableModuleRouter.get(
  "/timetable/views/room/:id",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.getRoomView,
);

// Substitutions & Cover
timetableModuleRouter.get(
  "/timetable/substitutions",
  ...timetableGuard,
  requirePermission("timetable:read", "timetable:substitutions"),
  TimetableController.listSubstitutions,
);
timetableModuleRouter.get(
  "/timetable/substitutions/suggest",
  ...timetableGuard,
  requirePermission("timetable:substitutions", "timetable:update"),
  TimetableController.suggestCovers,
);
timetableModuleRouter.post(
  "/timetable/substitutions",
  ...timetableGuard,
  requirePermission("timetable:substitutions", "timetable:update"),
  TimetableController.assignSubstitution,
);

// Change logs & Reports
timetableModuleRouter.get(
  "/timetable/changes",
  ...timetableGuard,
  requirePermission("timetable:read"),
  TimetableController.listChangeLogs,
);
timetableModuleRouter.get(
  "/reports/timetable",
  ...timetableGuard,
  requirePermission("timetable:reports", "timetable:read"),
  TimetableController.getReports,
);

export default timetableModuleRouter;
