import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeRoles,
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { StaffController } from "./staff.controller.js";

const router = Router();

const authSchool = [authenticate, resolveSchoolContext];
const staffModuleGuard = [...authSchool, requireModuleAccess("STAFF_MANAGEMENT")];
const hrManageGuard = [
  ...staffModuleGuard,
  authorizeRoles("ADMIN", "MANAGER", "BRANCH_ADMIN", "STAFF"),
  requirePermission("staff:create", "staff:update"),
];
const adminManagerHrGuard = [
  ...staffModuleGuard,
  authorizeRoles("ADMIN", "MANAGER", "STAFF"),
  requirePermission("staff:settings", "staff:status"),
];

// Metadata, Settings & Alerts
router.get(
  "/staff/meta",
  ...authSchool,
  requirePermission("staff:read", "staff:self", "staff:directory_read"),
  StaffController.meta,
);
router.get(
  "/staff/settings",
  ...staffModuleGuard,
  requirePermission("staff:read", "staff:settings"),
  StaffController.getSettings,
);
router.patch(
  "/staff/settings",
  ...staffModuleGuard,
  authorizeRoles("ADMIN", "MANAGER"),
  StaffController.updateSettings,
);
router.get(
  "/staff/alerts",
  ...staffModuleGuard,
  requirePermission("staff:read", "staff:reports"),
  StaffController.getAlerts,
);

// Self-service (/staff/me) & Public Directory (/staff/directory)
router.get(
  "/staff/me",
  ...authSchool,
  requirePermission("staff:self", "staff:read"),
  StaffController.getSelfService,
);
router.patch(
  "/staff/me",
  ...authSchool,
  requirePermission("staff:self", "staff:update"),
  StaffController.updateSelfService,
);
router.get(
  "/staff/directory",
  ...authSchool,
  requirePermission("staff:directory_read", "staff:read"),
  StaffController.publicDirectory,
);

// Role assignments (list & roll-forward across school)
router.get(
  "/staff/role-assignments",
  ...staffModuleGuard,
  requirePermission("staff:read"),
  StaffController.listRoleAssignments,
);
router.post(
  "/staff/role-assignments/roll-forward",
  ...hrManageGuard,
  StaffController.rollForwardRoles,
);

// Core Staff CRUD & Profiles
router.get(
  "/staff",
  ...staffModuleGuard,
  requirePermission("staff:read", "staff:leave_hod_review"),
  StaffController.listStaff,
);
router.post(
  "/staff",
  ...hrManageGuard,
  StaffController.createStaff,
);
router.get(
  "/staff/:staffId",
  ...staffModuleGuard,
  requirePermission("staff:read", "staff:self", "staff:leave_hod_review"),
  StaffController.getStaffProfile,
);
router.patch(
  "/staff/:staffId",
  ...hrManageGuard,
  StaffController.updateStaffProfile,
);

// Employment history
router.post(
  "/staff/:staffId/employment",
  ...hrManageGuard,
  StaffController.addEmployment,
);
router.patch(
  "/staff/:staffId/employment/:employmentId",
  ...hrManageGuard,
  StaffController.updateEmployment,
);

// Qualifications & Subject Specializations
router.post(
  "/staff/:staffId/qualifications",
  ...hrManageGuard,
  StaffController.addQualification,
);
router.delete(
  "/staff/:staffId/qualifications/:qualId",
  ...hrManageGuard,
  StaffController.deleteQualification,
);
router.post(
  "/staff/:staffId/specializations",
  ...hrManageGuard,
  StaffController.upsertSpecialization,
);
router.delete(
  "/staff/:staffId/specializations/:specId",
  ...hrManageGuard,
  StaffController.deleteSpecialization,
);

// Role Assignments on individual staff
router.post(
  "/staff/:staffId/role-assignments",
  ...hrManageGuard,
  StaffController.createRoleAssignment,
);
router.delete(
  "/staff/:staffId/role-assignments/:assignmentId",
  ...hrManageGuard,
  StaffController.deleteRoleAssignment,
);

// Documents & Emergency Contacts
router.post(
  "/staff/:staffId/documents",
  ...hrManageGuard,
  StaffController.addDocument,
);
router.delete(
  "/staff/:staffId/documents/:docId",
  ...hrManageGuard,
  StaffController.deleteDocument,
);
router.post(
  "/staff/:staffId/emergency-contacts",
  ...hrManageGuard,
  StaffController.addEmergencyContact,
);
router.delete(
  "/staff/:staffId/emergency-contacts/:contactId",
  ...hrManageGuard,
  StaffController.deleteEmergencyContact,
);

// Restricted Statutory & Bank Info
router.get(
  "/staff/:staffId/statutory",
  ...staffModuleGuard,
  StaffController.getStatutory,
);
router.patch(
  "/staff/:staffId/statutory",
  ...staffModuleGuard,
  StaffController.updateStatutory,
);
router.post(
  "/staff/:staffId/statutory/approve",
  ...staffModuleGuard,
  StaffController.approveStatutory,
);

// Status Changes, Exit & Onboarding/Exit Checklists
router.post(
  "/staff/:staffId/status",
  ...adminManagerHrGuard,
  StaffController.changeStatus,
);
router.post(
  "/staff/:staffId/status/:changeId/approve",
  ...adminManagerHrGuard,
  StaffController.approveStatusChange,
);
router.patch(
  "/staff/:staffId/checklist",
  ...hrManageGuard,
  StaffController.updateChecklist,
);

// Account Linking & Module Access
router.post(
  "/staff/:staffId/account",
  ...hrManageGuard,
  StaffController.manageAccount,
);

// Departments
router.get(
  "/departments",
  ...staffModuleGuard,
  requirePermission("staff:read", "staff:self"),
  StaffController.listDepartments,
);
router.post(
  "/departments",
  ...hrManageGuard,
  StaffController.createDepartment,
);
router.patch(
  "/departments/:deptId",
  ...hrManageGuard,
  StaffController.updateDepartment,
);

// Leave Types, Balances & Requests
router.get(
  "/leave/types",
  ...authSchool,
  requirePermission("staff:read", "staff:leave_request", "staff:self"),
  StaffController.listLeaveTypes,
);
router.post(
  "/leave/types",
  ...hrManageGuard,
  StaffController.createLeaveType,
);
router.patch(
  "/leave/types/:leaveTypeId",
  ...hrManageGuard,
  StaffController.updateLeaveType,
);
router.get(
  "/leave/balances",
  ...authSchool,
  requirePermission("staff:read", "staff:self", "staff:leave_request"),
  StaffController.listLeaveBalances,
);
router.post(
  "/leave/balances/adjust",
  ...hrManageGuard,
  StaffController.adjustLeaveBalance,
);
router.get(
  "/leave/requests",
  ...authSchool,
  requirePermission("staff:read", "staff:self", "staff:leave_request", "staff:leave_hod_review"),
  StaffController.listLeaveRequests,
);
router.post(
  "/leave/requests",
  ...authSchool,
  requirePermission("staff:leave_request", "staff:create", "staff:update"),
  StaffController.createLeaveRequest,
);
router.post(
  "/leave/requests/:requestId/approve",
  ...authSchool,
  requirePermission("staff:leave_approve", "staff:leave_hod_review"),
  StaffController.approveLeaveRequest,
);
router.post(
  "/leave/requests/:requestId/reject",
  ...authSchool,
  requirePermission("staff:leave_approve", "staff:leave_hod_review"),
  StaffController.rejectLeaveRequest,
);
router.post(
  "/leave/requests/:requestId/cancel",
  ...authSchool,
  requirePermission("staff:leave_request", "staff:leave_approve"),
  StaffController.cancelLeaveRequest,
);

// Reports
router.get(
  "/reports/staff",
  ...staffModuleGuard,
  requirePermission("staff:reports", "staff:leave_hod_review", "reports:read"),
  StaffController.getReports,
);

export default router;
