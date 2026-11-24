import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import { auditLogs, users } from "../../db/schema.js";

const SETTINGS_FIELD_LABELS = {
  mpesaEnabled: "M-Pesa payments",
  mpesaShortcode: "M-Pesa shortcode",
  schoolName: "school name",
  schoolType: "school structure",
  county: "location",
  email: "school contact email",
  phone: "school phone",
  logo: "school logo",
};

const SECURITY_ACTIONS = [
  "AUTH_LOGIN_SUCCESS",
  "AUTH_LOGIN_FAILED",
  "AUTH_REFRESH_TOKEN_REUSE",
  "AUTH_LOGOUT",
  "PASSWORD_CHANGED",
  "PASSWORD_CHANGE_FAILED",
  "ACCOUNT_LOCKED",
  "IMPERSONATION_STARTED",
  "IMPERSONATED_ACTION",
  "IMPERSONATION_ENDED",
];

const FINANCE_ACTIONS = [
  "PAYMENT_RECORDED",
  "PAYMENT_ALLOCATED",
  "PAYMENT_REFUNDED",
  "INVOICE_ISSUED",
  "PAYROLL_PROCESSED",
];

function humanizeToken(value) {
  if (!value) return "";
  return String(value)
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatUpdatedFields(fields) {
  if (!Array.isArray(fields) || fields.length === 0) return "";
  const formatted = fields
    .slice(0, 4)
    .map((field) => SETTINGS_FIELD_LABELS[field] || field.replace(/([A-Z])/g, " $1").toLowerCase().trim());
  const suffix = fields.length > 4 ? ` +${fields.length - 4} more` : "";
  return `Updated ${formatted.join(", ")}${suffix}`;
}

export function describeAuditActivity(log) {
  const action = log?.action || "";
  const entityType = log?.entityType || "";
  const metadata =
    log?.metadata && typeof log.metadata === "object" ? log.metadata : {};

  if (
    [
      "StudentTransition",
      "PromotionRun",
      "PromotionRunItem",
      "PromotionRule",
      "ExitClearance",
      "GraduationRecord",
      "TransferOut",
      "TransferIn",
      "TransitionSettings",
    ].includes(entityType)
  ) {
    const label =
      metadata.type ||
      metadata.action ||
      entityType.replace(/([A-Z])/g, " $1").trim();
    return {
      category: "transitions",
      categoryLabel: "Transitions",
      title: `Student transition: ${humanizeToken(label)}`,
      description:
        metadata.reason ||
        metadata.certificateNo ||
        metadata.transferLetterNo ||
        metadata.destinationSchool ||
        metadata.previousSchool ||
        "Student transition record updated",
      href: "/transitions",
    };
  }

  if (entityType.startsWith("library_")) {
    if (entityType === "library_loan") {
      if (action === "CREATE") {
        const parts = [
          metadata.bookTitle || null,
          metadata.accessionNumber ? `Copy ${metadata.accessionNumber}` : null,
          metadata.borrowerType
            ? `to ${String(metadata.borrowerType).toLowerCase()}`
            : null,
          metadata.dueDate ? `Due ${metadata.dueDate}` : null,
        ].filter(Boolean);
        return {
          category: "library",
          categoryLabel: "Library",
          title: "Library book checked out",
          description: parts.join(" · ") || "Book issued to borrower",
          href: "/library",
        };
      }
      if (metadata.action === "RETURN") {
        const parts = [
          metadata.bookTitle || null,
          metadata.condition
            ? `Condition: ${String(metadata.condition).toLowerCase()}`
            : null,
          Number(metadata.fineAmount || 0) > 0
            ? `Fine KES ${Number(metadata.fineAmount).toLocaleString("en-US")}`
            : null,
        ].filter(Boolean);
        return {
          category: "library",
          categoryLabel: "Library",
          title: "Library book returned",
          description: parts.join(" · ") || "Book copy returned to shelf",
          href: "/library",
        };
      }
      if (metadata.action === "RENEW") {
        const parts = [
          metadata.bookTitle || null,
          metadata.dueDate ? `Extended to ${metadata.dueDate}` : null,
        ].filter(Boolean);
        return {
          category: "library",
          categoryLabel: "Library",
          title: "Library loan renewed",
          description: parts.join(" · ") || "Loan due date extended",
          href: "/library",
        };
      }
      if (metadata.action === "FINE_SETTLED") {
        return {
          category: "library",
          categoryLabel: "Library",
          title: metadata.finePaid
            ? "Library overdue fine settled"
            : "Library fine reopened",
          description: metadata.bookTitle || "Circulation fine status updated",
          href: "/library",
        };
      }
      return {
        category: "library",
        categoryLabel: "Library",
        title: "Library circulation updated",
        description: metadata.bookTitle || "Loan record updated",
        href: "/library",
      };
    }

    if (entityType === "library_book") {
      return {
        category: "library",
        categoryLabel: "Library",
        title:
          action === "CREATE"
            ? "Book added to library catalog"
            : metadata.addedCopies
              ? "Library book copies added"
              : "Library book updated",
        description:
          metadata.title ||
          (metadata.addedCopies
            ? `Added ${metadata.addedCopies} physical ${Number(metadata.addedCopies) === 1 ? "copy" : "copies"}`
            : formatUpdatedFields(metadata.updatedFields)) ||
          "Library catalog updated",
        href: "/library",
      };
    }

    if (entityType === "library_category") {
      return {
        category: "library",
        categoryLabel: "Library",
        title:
          action === "CREATE"
            ? "Library category created"
            : "Library category updated",
        description: metadata.name || "Catalog organization updated",
        href: "/library",
      };
    }

    return {
      category: "library",
      categoryLabel: "Library",
      title: "Library copy status updated",
      description: metadata.status
        ? `Copy marked ${String(metadata.status).toLowerCase()}`
        : "Physical copy inventory updated",
      href: "/library",
    };
  }

  if (entityType.startsWith("cocurricular_")) {
    const verb =
      action === "CREATE"
        ? "created"
        : action === "DELETE"
          ? "removed"
          : "updated";
    const labels = {
      cocurricular_activity: "Activity",
      cocurricular_staff: "Activity patron assignment",
      cocurricular_membership: "Activity membership",
      cocurricular_session: "Activity session",
      cocurricular_attendance: "Session attendance",
      cocurricular_event: "Activity event",
      cocurricular_event_participant: "Event participant",
      cocurricular_achievement: "Co-curricular achievement",
    };
    const parts = [
      metadata.activityName,
      metadata.studentName,
      metadata.eventTitle,
      metadata.title,
      metadata.venue,
      metadata.date,
    ].filter(Boolean);
    return {
      category: "cocurricular",
      categoryLabel: "Co-curricular",
      title: `${labels[entityType] || "Co-curricular record"} ${verb}`,
      description: parts.join(" · ") || "Clubs and sports record updated",
      href: metadata.activityId ? `/cocurricular/${metadata.activityId}` : "/cocurricular",
    };
  }

  if (
    [
      "VISITOR",
      "VISIT",
      "VISIT_PURPOSE",
      "VISITOR_BLACKLIST",
      "STUDENT_PICKUP",
      "AUTHORIZED_GUARDIAN",
      "VISITOR_SETTINGS",
      "VISITOR_LIFECYCLE_JOBS",
    ].includes(entityType)
  ) {
    const labels = {
      VISITOR: "Visitor profile",
      VISIT: "Campus visit",
      VISIT_PURPOSE: "Visit purpose",
      VISITOR_BLACKLIST: "Visitor watchlist",
      STUDENT_PICKUP: "Student pickup release",
      AUTHORIZED_GUARDIAN: "Authorized guardian",
      VISITOR_SETTINGS: "Visitor settings",
      VISITOR_LIFECYCLE_JOBS: "Visitor lifecycle check",
    };
    const verb =
      action === "CREATE"
        ? "recorded"
        : action === "DELETE"
          ? "removed"
          : "updated";
    const parts = [
      metadata.visitorName || metadata.fullName || null,
      metadata.studentName || null,
      metadata.pickedUpByName ? `Collector: ${metadata.pickedUpByName}` : null,
      metadata.badgeNumber ? `Badge ${metadata.badgeNumber}` : null,
      metadata.action ? humanizeToken(metadata.action) : null,
    ].filter(Boolean);
    return {
      category: "visitors",
      categoryLabel: "Visitors",
      title: `${labels[entityType] || "Visitor record"} ${verb}`,
      description: parts.join(" · ") || "Gate desk and visitor records updated",
      href: "/visitors",
    };
  }

  if (
    entityType === "AdmissionApplication" ||
    entityType === "AdmissionApplicationDocument"
  ) {
    if (entityType === "AdmissionApplicationDocument") {
      return {
        category: "admissions",
        categoryLabel: "Admissions",
        title: "Admission documents uploaded",
        description: metadata.count
          ? `${metadata.count} supporting ${Number(metadata.count) === 1 ? "file" : "files"} attached`
          : "Supporting documents attached to application",
        href: "/admissions",
      };
    }
    if (action === "CREATE") {
      const parts = [metadata.applicationNo, metadata.applicantName].filter(
        Boolean,
      );
      return {
        category: "admissions",
        categoryLabel: "Admissions",
        title: "New admission application",
        description:
          parts.join(" · ") || "New learner application submitted for review",
        href: "/admissions",
      };
    }
    const statusLabel = metadata.status
      ? humanizeToken(metadata.status).toLowerCase()
      : "updated";
    const parts = [metadata.applicationNo, metadata.applicantName].filter(
      Boolean,
    );
    return {
      category: "admissions",
      categoryLabel: "Admissions",
      title: `Admission application ${statusLabel}`,
      description: parts.join(" · ") || "Application review status changed",
      href: "/admissions",
    };
  }

  if (entityType === "Student" && metadata.admissionApplicationId) {
    const parts = [metadata.admissionNo, metadata.studentName].filter(Boolean);
    return {
      category: "admissions",
      categoryLabel: "Admissions",
      title: "Applicant enrolled as student",
      description: parts.join(" · ") || "Accepted applicant converted to student",
      href: "/students",
    };
  }

  if (
    entityType === "AcademicYear" ||
    entityType === "ClassLevel" ||
    entityType === "ClassStream"
  ) {
    const labelMap = {
      AcademicYear: "Academic year",
      ClassLevel: "Class level",
      ClassStream: "Class stream",
    };
    const verb =
      action === "CREATE"
        ? "created"
        : action === "DELETE"
          ? "removed"
          : "updated";
    return {
      category: "admissions",
      categoryLabel: "Academics",
      title: `${labelMap[entityType]} ${verb}`,
      description: "Academic calendar and class structure updated",
      href:
        entityType === "AcademicYear"
          ? "/admissions/academic-years"
          : "/admissions/classes",
    };
  }

  if (entityType === "SchoolSettings" || entityType === "School") {
    if (entityType === "SchoolSettings") {
      return {
        category: "settings",
        categoryLabel: "Settings",
        title: "System settings updated",
        description:
          formatUpdatedFields(metadata.fields) ||
          "School payment and system preferences updated",
        href: "/school/profile",
      };
    }
    const isLogoUpdate =
      Array.isArray(metadata.fields) && metadata.fields.includes("logo");
    return {
      category: "settings",
      categoryLabel: "Settings",
      title:
        action === "CREATE"
          ? "School workspace created"
          : isLogoUpdate
            ? "School logo updated"
            : "School profile updated",
      description:
        metadata.schoolCode
          ? `School code ${metadata.schoolCode}`
          : formatUpdatedFields(metadata.fields) ||
            "School configuration and branch details updated",
      href: "/school/profile",
    };
  }

  if (FINANCE_ACTIONS.includes(action)) {
    return {
      category: "finance",
      categoryLabel: "Finance",
      title: humanizeToken(action),
      description: "Fee billing and payment records updated",
      href:
        action === "INVOICE_ISSUED" ? "/fees" : "/fees/payments",
    };
  }

  if (SECURITY_ACTIONS.includes(action)) {
    return {
      category: "security",
      categoryLabel: "Security",
      title: humanizeToken(action),
      description:
        metadata.targetRole
          ? `Target role: ${humanizeToken(metadata.targetRole)}`
          : metadata.provider
            ? `Signed in with ${humanizeToken(metadata.provider)}`
            : "Authentication and account access event",
      href: "/audit-logs",
    };
  }

  if (["User", "Teacher", "Staff", "BranchAdmin", "Parent", "Student"].includes(entityType)) {
    const verb =
      action === "CREATE"
        ? "created"
        : action === "DELETE"
          ? "removed"
          : action === "INVITE"
            ? "invited"
            : "updated";
    return {
      category: "users",
      categoryLabel: "Directory",
      title: `${humanizeToken(entityType)} account ${verb}`,
      description:
        formatUpdatedFields(metadata.updatedFields) ||
        (metadata.role ? `Role: ${humanizeToken(metadata.role)}` : "Directory account record updated"),
      href:
        entityType === "Student"
          ? "/students"
          : entityType === "Parent"
            ? "/parents"
            : "/users",
    };
  }

  return {
    category: "general",
    categoryLabel: "System",
    title: `${humanizeToken(entityType)} ${humanizeToken(action).toLowerCase()}`.trim(),
    description: "School workspace activity recorded",
    href: "/audit-logs",
  };
}

function buildCategoryFilter(category) {
  switch (category) {
    case "library":
      return inArray(auditLogs.entityType, [
        "library_loan",
        "library_book",
        "library_copy",
        "library_category",
      ]);
    case "cocurricular":
      return inArray(auditLogs.entityType, [
        "cocurricular_activity",
        "cocurricular_staff",
        "cocurricular_membership",
        "cocurricular_session",
        "cocurricular_attendance",
        "cocurricular_event",
        "cocurricular_event_participant",
        "cocurricular_achievement",
      ]);
    case "visitors":
      return inArray(auditLogs.entityType, [
        "VISITOR",
        "VISIT",
        "VISIT_PURPOSE",
        "VISITOR_BLACKLIST",
        "STUDENT_PICKUP",
        "AUTHORIZED_GUARDIAN",
        "VISITOR_SETTINGS",
        "VISITOR_LIFECYCLE_JOBS",
      ]);
    case "admissions":
      return inArray(auditLogs.entityType, [
        "AdmissionApplication",
        "AdmissionApplicationDocument",
        "AcademicYear",
        "ClassLevel",
        "ClassStream",
        "Student",
      ]);
    case "transitions":
      return inArray(auditLogs.entityType, [
        "StudentTransition",
        "PromotionRun",
        "PromotionRunItem",
        "PromotionRule",
        "ExitClearance",
        "GraduationRecord",
        "TransferOut",
        "TransferIn",
        "TransitionSettings",
      ]);
    case "settings":
      return inArray(auditLogs.entityType, ["School", "SchoolSettings"]);
    case "finance":
      return inArray(auditLogs.action, FINANCE_ACTIONS);
    case "users":
      return and(
        inArray(auditLogs.entityType, [
          "User",
          "Teacher",
          "Staff",
          "BranchAdmin",
          "Parent",
          "Student",
        ]),
        inArray(auditLogs.action, ["CREATE", "UPDATE", "DELETE", "INVITE"]),
      );
    case "security":
      return inArray(auditLogs.action, SECURITY_ACTIONS);
    default:
      return null;
  }
}

export class AuditService {
  static async list({
    schoolId,
    action,
    category,
    search,
    from,
    to,
    page,
    pageSize,
  }) {
    const filters = [eq(auditLogs.schoolId, schoolId)];
    if (action) filters.push(eq(auditLogs.action, action));
    if (category && category !== "all") {
      const categoryFilter = buildCategoryFilter(category);
      if (categoryFilter) filters.push(categoryFilter);
    }
    if (from) filters.push(gte(auditLogs.createdAt, from));
    if (to) {
      const endOfDay = new Date(to);
      endOfDay.setUTCHours(23, 59, 59, 999);
      filters.push(lte(auditLogs.createdAt, endOfDay));
    }
    if (search) {
      const term = `%${search}%`;
      filters.push(
        or(
          ilike(auditLogs.entityType, term),
          ilike(auditLogs.entityId, term),
          ilike(users.fullName, term),
        ),
      );
    }
    const where = and(...filters);
    const [rows, [{ total }]] = await Promise.all([
      getDatabase()
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          traceId: auditLogs.traceId,
          metadata: auditLogs.metadata,
          createdAt: auditLogs.createdAt,
          actorName: users.fullName,
        })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .where(where)
        .orderBy(desc(auditLogs.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      getDatabase()
        .select({ total: count() })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .where(where),
    ]);

    return {
      logs: rows.map((row) => ({
        ...row,
        activity: describeAuditActivity(row),
      })),
      total: Number(total),
      page,
      pageSize,
      totalPages: Math.ceil(Number(total) / pageSize),
    };
  }
}
