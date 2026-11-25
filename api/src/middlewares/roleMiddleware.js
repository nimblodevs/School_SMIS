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
  ],
  BURSAR: ["FEES", "REPORTS", "FINANCE", "STUDENT_TRANSITIONS"],
  MANAGER: [
    "STUDENTS",
    "ATTENDANCE",
    "TIMETABLE",
    "EXAMS",
    "CBC",
    "FEES",
    "REPORTS",
    "FINANCE",
    "PAYROLL",
    "LIBRARY",
    "COCURRICULAR",
    "VISITORS",
    "STUDENT_TRANSITIONS",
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
  ],
  STUDENT: ["LIBRARY", "COCURRICULAR"],
  PARENT: ["COCURRICULAR", "VISITORS", "STUDENT_TRANSITIONS"],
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
  ],
  REPORTS: ["reports:read"],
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
  ],
  BURSAR: [
    "fees:read",
    "fees:create",
    "fees:update",
    "fees:refund",
    "fees:approve",
    "reports:read",
    "transitions:read",
    "transitions:clearance_fees",
    "transitions:reports",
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
  ],
  STAFF: [],
  STUDENT: [
    "students:read",
    "library:read",
    "cocurricular:read",
    "attendance:student_read",
    "timetable:student_read",
  ],
  PARENT: [
    "students:read",
    "cocurricular:read",
    "visitors:parent_guardians",
    "transitions:parent_read",
    "attendance:parent_read",
    "attendance:parent_request",
    "timetable:parent_read",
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
