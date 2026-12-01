import { ForbiddenError } from "../shared/errors/AppError.js";

// Default modules per role. Extended per-school via StaffModuleAccess for STAFF.
const ROLE_DEFAULT_MODULES = {
  TEACHER: [
    "STUDENTS",
    "ATTENDANCE",
    "TIMETABLE",
    "EXAMS",
    "CBC",
    "REPORTS",
    "LIBRARY",
    "COCURRICULAR",
    "VISITORS",
    "STUDENT_TRANSITIONS",
    "STAFF_MANAGEMENT",
  ],
  BURSAR: [
    "FEES",
    "REPORTS",
    "FINANCE",
    "PROCUREMENT",
    "STORES",
    "STUDENT_TRANSITIONS",
    "STAFF_MANAGEMENT",
  ],
  MANAGER: [
    "STUDENTS",
    "ATTENDANCE",
    "TIMETABLE",
    "EXAMS",
    "CBC",
    "FEES",
    "REPORTS",
    "FINANCE",
    "PROCUREMENT",
    "STORES",
    "PAYROLL",
    "LIBRARY",
    "COCURRICULAR",
    "VISITORS",
    "STUDENT_TRANSITIONS",
    "STAFF_MANAGEMENT",
  ],
  ADMIN: "*",
  BRANCH_ADMIN: [
    "STUDENTS",
    "ATTENDANCE",
    "TIMETABLE",
    "EXAMS",
    "CBC",
    "REPORTS",
    "LIBRARY",
    "COCURRICULAR",
    "VISITORS",
    "STUDENT_TRANSITIONS",
    "STAFF_MANAGEMENT",
  ],
  STUDENT: ["LIBRARY", "COCURRICULAR", "STAFF_MANAGEMENT"],
  PARENT: ["COCURRICULAR", "VISITORS", "STUDENT_TRANSITIONS", "STAFF_MANAGEMENT"],
  SUPER_ADMIN: "*",
};

const MODULE_PERMISSIONS = {
  STUDENTS: ["students:read", "students:create", "students:update"],
  ATTENDANCE: [
    "attendance:read",
    "attendance:create",
    "attendance:update",
    "attendance:approve",
    "attendance:staff",
    "attendance:reports",
  ],
  TIMETABLE: [
    "timetable:read",
    "timetable:create",
    "timetable:update",
    "timetable:publish",
    "timetable:substitutions",
    "timetable:reports",
    "timetable:settings",
  ],
  EXAMS: ["exams:read", "exams:create", "exams:update"],
  CBC: ["cbc:read", "cbc:create", "cbc:update"],
  FEES: ["fees:read", "fees:create", "fees:update", "fees:approve"],
  FINANCE: [
    "fees:read",
    "fees:create",
    "fees:update",
    "fees:refund",
    "fees:approve",
    "finance:read",
    "finance:journal_post",
    "finance:journal_reverse",
    "finance:budget_manage",
    "finance:budget_approve",
    "finance:expense_submit",
    "finance:expense_approve",
    "finance:expense_pay",
    "finance:reconcile",
    "finance:period_manage",
    "finance:reports",
    "finance:settings",
  ],
  PROCUREMENT: [
    "procurement:read",
    "procurement:requisition_create",
    "procurement:requisition_hod_approve",
    "procurement:requisition_finance_approve",
    "procurement:po_manage",
    "procurement:po_approve",
    "procurement:grn_receive",
    "procurement:invoice_record",
    "procurement:payment_create",
    "procurement:payment_release",
    "procurement:supplier_manage",
  ],
  STORES: [
    "stores:read",
    "stores:manage",
    "stores:issue",
    "stores:sell",
    "stores:adjust",
    "stores:stocktake",
    "stores:stocktake_post",
    "stores:writeoff",
    "stores:asset_manage",
    "stores:reports",
  ],
  REPORTS: ["reports:read", "finance:reports", "stores:reports"],
  PAYROLL: [
    "payroll:read",
    "payroll:create",
    "payroll:process",
    "payroll:approve",
  ],
  LIBRARY: ["library:read", "library:create", "library:update"],
  COCURRICULAR: [
    "cocurricular:read",
    "cocurricular:create",
    "cocurricular:update",
    "cocurricular:delete",
  ],
  VISITORS: [
    "visitors:read",
    "visitors:create",
    "visitors:update",
    "visitors:pre_register",
    "visitors:authorize_pickup",
    "visitors:reports",
  ],
  STUDENT_TRANSITIONS: [
    "transitions:read",
    "transitions:create",
    "transitions:update",
    "transitions:clearance_departments",
    "transitions:reports",
  ],
  STAFF_MANAGEMENT: [
    "staff:read",
    "staff:create",
    "staff:update",
    "staff:status",
    "staff:leave_approve",
    "staff:reports",
    "staff:settings",
    "staff:directory_read",
  ],
};

const ROLE_PERMISSIONS = {
  ADMIN: ["*"],
  SUPER_ADMIN: ["*"],
  BRANCH_ADMIN: [
    "students:read",
    "students:create",
    "students:update",
    "attendance:read",
    "attendance:create",
    "attendance:update",
    "attendance:approve",
    "attendance:policy",
    "attendance:staff",
    "attendance:reports",
    "timetable:read",
    "timetable:create",
    "timetable:update",
    "timetable:publish",
    "timetable:substitutions",
    "timetable:reports",
    "timetable:settings",
    "exams:read",
    "exams:create",
    "exams:update",
    "cbc:read",
    "cbc:create",
    "cbc:update",
    "reports:read",
    "users:read",
    "users:create",
    "users:update",
    "library:read",
    "library:create",
    "library:update",
    "cocurricular:read",
    "cocurricular:create",
    "cocurricular:update",
    "cocurricular:delete",
    "visitors:read",
    "visitors:create",
    "visitors:update",
    "visitors:pre_register",
    "visitors:authorize_pickup",
    "visitors:reports",
    "transitions:read",
    "transitions:create",
    "transitions:update",
    "transitions:override_run",
    "transitions:approve_run",
    "transitions:execute_run",
    "transitions:rollback_run",
    "transitions:clearance_departments",
    "transitions:expel_approve",
    "transitions:readmit",
    "transitions:reports",
    "staff:read",
    "staff:create",
    "staff:update",
    "staff:status",
    "staff:leave_approve",
    "staff:reports",
    "staff:self",
    "staff:leave_request",
    "staff:directory_read",
    "finance:expense_submit",
    "procurement:requisition_create",
    "procurement:requisition_hod_approve",
  ],
  MANAGER: [
    "students:read",
    "students:create",
    "students:update",
    "attendance:read",
    "attendance:create",
    "attendance:update",
    "attendance:approve",
    "attendance:policy",
    "attendance:staff",
    "attendance:reports",
    "timetable:read",
    "timetable:create",
    "timetable:update",
    "timetable:publish",
    "timetable:substitutions",
    "timetable:reports",
    "timetable:settings",
    "exams:read",
    "exams:create",
    "exams:update",
    "cbc:read",
    "cbc:create",
    "cbc:update",
    "fees:read",
    "fees:create",
    "fees:update",
    "fees:refund",
    "fees:approve",
    "finance:read",
    "finance:journal_post",
    "finance:journal_reverse",
    "finance:budget_manage",
    "finance:budget_approve",
    "finance:expense_submit",
    "finance:expense_approve",
    "finance:expense_pay",
    "finance:reconcile",
    "finance:period_manage",
    "finance:reports",
    "finance:settings",
    "procurement:read",
    "procurement:requisition_create",
    "procurement:requisition_hod_approve",
    "procurement:requisition_finance_approve",
    "procurement:po_manage",
    "procurement:po_approve",
    "procurement:grn_receive",
    "procurement:invoice_record",
    "procurement:payment_create",
    "procurement:payment_release",
    "procurement:supplier_manage",
    "procurement:supplier_bank_reveal",
    "stores:read",
    "stores:manage",
    "stores:issue",
    "stores:sell",
    "stores:adjust",
    "stores:stocktake",
    "stores:stocktake_post",
    "stores:writeoff",
    "stores:asset_manage",
    "stores:reports",
    "payroll:read",
    "payroll:create",
    "payroll:process",
    "payroll:approve",
    "reports:read",
    "library:read",
    "library:create",
    "library:update",
    "cocurricular:read",
    "cocurricular:create",
    "cocurricular:update",
    "cocurricular:delete",
    "visitors:read",
    "visitors:create",
    "visitors:update",
    "visitors:delete",
    "visitors:blacklist",
    "visitors:view_full_id",
    "visitors:pre_register",
    "visitors:authorize_pickup",
    "visitors:reports",
    "transitions:read",
    "transitions:create",
    "transitions:update",
    "transitions:override_run",
    "transitions:approve_run",
    "transitions:execute_run",
    "transitions:rollback_run",
    "transitions:rules",
    "transitions:clearance_fees",
    "transitions:clearance_departments",
    "transitions:expel_approve",
    "transitions:readmit",
    "transitions:reports",
    "transitions:reverse",
    "staff:read",
    "staff:create",
    "staff:update",
    "staff:status",
    "staff:leave_approve",
    "staff:statutory_view",
    "staff:statutory_edit",
    "staff:reports",
    "staff:settings",
    "staff:self",
    "staff:leave_request",
    "staff:directory_read",
  ],
  BURSAR: [
    "fees:read",
    "fees:create",
    "fees:update",
    "fees:refund",
    "fees:approve",
    "finance:read",
    "finance:journal_post",
    "finance:journal_reverse",
    "finance:budget_manage",
    "finance:budget_approve",
    "finance:expense_submit",
    "finance:expense_approve",
    "finance:expense_pay",
    "finance:reconcile",
    "finance:period_manage",
    "finance:reports",
    "finance:settings",
    "procurement:read",
    "procurement:requisition_create",
    "procurement:requisition_finance_approve",
    "procurement:po_manage",
    "procurement:po_approve",
    "procurement:grn_receive",
    "procurement:invoice_record",
    "procurement:payment_create",
    "procurement:payment_release",
    "procurement:supplier_manage",
    "procurement:supplier_bank_reveal",
    "stores:read",
    "stores:manage",
    "stores:issue",
    "stores:sell",
    "stores:adjust",
    "stores:stocktake",
    "stores:stocktake_post",
    "stores:writeoff",
    "stores:asset_manage",
    "stores:reports",
    "reports:read",
    "transitions:read",
    "transitions:clearance_fees",
    "transitions:reports",
    "staff:read",
    "staff:statutory_view",
    "staff:reports",
    "staff:self",
    "staff:leave_request",
    "staff:directory_read",
  ],
  TEACHER: [
    "students:read",
    "attendance:read",
    "attendance:create",
    "attendance:update",
    "timetable:read",
    "timetable:availability_self",
    "exams:read",
    "exams:create",
    "exams:update",
    "cbc:read",
    "cbc:create",
    "cbc:update",
    "reports:read",
    "library:read",
    "cocurricular:read",
    "cocurricular:manage_assigned",
    "visitors:read",
    "visitors:pre_register",
    "visitors:approve_own",
    "visitors:authorize_pickup",
    "transitions:read",
    "transitions:override_run",
    "staff:self",
    "staff:leave_request",
    "staff:leave_hod_review",
    "staff:directory_read",
    "finance:expense_submit",
    "procurement:requisition_create",
    "procurement:requisition_hod_approve",
  ],
  STAFF: [
    "staff:self",
    "staff:leave_request",
    "staff:directory_read",
    "finance:expense_submit",
    "procurement:requisition_create",
  ],
  STUDENT: [
    "students:read",
    "library:read",
    "cocurricular:read",
    "attendance:student_read",
    "timetable:student_read",
    "staff:directory_read",
  ],
  PARENT: [
    "students:read",
    "cocurricular:read",
    "visitors:parent_guardians",
    "transitions:parent_read",
    "attendance:parent_read",
    "attendance:parent_request",
    "timetable:parent_read",
    "staff:directory_read",
  ],
};

function normalizeRole(role) {
  return role?.toUpperCase() === "SCHOOL_ADMIN" ? "ADMIN" : role;
}

function roleHasModule(role, module) {
  const allowed = ROLE_DEFAULT_MODULES[normalizeRole(role)];
  if (!allowed) return false;
  if (allowed === "*") return true;
  return allowed.includes(module);
}

export function userHasModuleAccess(user, module) {
  if (!user) return false;
  if (roleHasModule(normalizeRole(user.role), module)) return true;
  return (
    normalizeRole(user.role) === "STAFF" &&
    user.modulePermissions?.includes(module)
  );
}

export function userHasPermission(user, permission) {
  if (!user || !permission) return false;
  const rolePermissions = ROLE_PERMISSIONS[normalizeRole(user.role)] || [];
  if (rolePermissions.includes("*") || rolePermissions.includes(permission))
    return true;

  return (user.modulePermissions || []).some((module) =>
    (MODULE_PERMISSIONS[module] || []).includes(permission),
  );
}

export const requirePermission = (...requiredPermissions) => {
  if (requiredPermissions.length === 0) {
    throw new Error("requirePermission requires at least one permission");
  }

  return (req, res, next) => {
    if (!req.user)
      return next(new ForbiddenError("User context unauthenticated"));
    if (
      requiredPermissions.some((permission) =>
        userHasPermission(req.user, permission),
      )
    ) {
      return next();
    }
    return next(
      new ForbiddenError("You do not have permission to perform this action"),
    );
  };
};

export const authorizeRoles = (...allowedRoles) => {
  if (allowedRoles.length === 0) {
    throw new Error("authorizeRoles requires at least one role");
  }
  const set = new Set(allowedRoles);

  return (req, res, next) => {
    if (!req.user)
      return next(new ForbiddenError("User context unauthenticated"));
    if (normalizeRole(req.user.role) === "SUPER_ADMIN") return next();
    if (!set.has(normalizeRole(req.user.role))) {
      return next(
        new ForbiddenError(
          "You do not have permission to access this resource",
        ),
      );
    }
    return next();
  };
};

export const authorizeModule = (requiredModule) => {
  return (req, res, next) => {
    if (!req.user)
      return next(new ForbiddenError("User context unauthenticated"));

    if (userHasModuleAccess(req.user, requiredModule)) return next();

    return next(
      new ForbiddenError(`Access denied to the ${requiredModule} module`),
    );
  };
};

export const requireModuleAccess = authorizeModule;

export const isSuperAdmin = (req, res, next) => {
  if (!req.user)
    return next(new ForbiddenError("User context unauthenticated"));
  if (normalizeRole(req.user.role) !== "SUPER_ADMIN") {
    return next(
      new ForbiddenError("This action requires platform operator privileges"),
    );
  }
  return next();
};
