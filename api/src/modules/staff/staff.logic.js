import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";

export const STAFF_CATEGORIES = ["TEACHING", "ADMIN", "SUPPORT"];
export const STAFF_STATUSES = [
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "RESIGNED",
  "RETIRED",
  "TERMINATED",
  "DECEASED",
];
export const TERMINAL_STAFF_STATUSES = [
  "RESIGNED",
  "RETIRED",
  "TERMINATED",
  "DECEASED",
];
export const EMPLOYER_TYPES = ["TSC", "BOM", "PRIVATE", "CONTRACT", "VOLUNTEER"];
export const CONTRACT_TYPES = [
  "PERMANENT",
  "FIXED_TERM",
  "PART_TIME",
  "TEMPORARY",
];
export const QUALIFICATION_TYPES = [
  "DEGREE",
  "DIPLOMA",
  "CERTIFICATE",
  "PROFESSIONAL",
];
export const SPECIALIZATION_LEVELS = ["PRIMARY", "SECONDARY"];
export const STAFF_ROLE_TYPES = [
  "CLASS_TEACHER",
  "HOD",
  "PATRON",
  "COACH",
  "BOARDING_MASTER",
  "EXAMS_OFFICER",
  "OTHER",
];
export const DOCUMENT_TYPES = [
  "CONTRACT",
  "ID_COPY",
  "CERTIFICATE",
  "APPOINTMENT_LETTER",
  "OTHER",
];
export const DEFAULT_LEAVE_TYPES = [
  { code: "ANNUAL", name: "Annual Leave", annualDays: 21, requiresApproval: true, isPaid: true, allowCarryOver: true, maxCarryOverDays: 5 },
  { code: "SICK", name: "Sick Leave", annualDays: 14, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0 },
  { code: "MATERNITY", name: "Maternity Leave", annualDays: 90, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0 },
  { code: "PATERNITY", name: "Paternity Leave", annualDays: 14, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0 },
  { code: "STUDY", name: "Study Leave", annualDays: 10, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0 },
  { code: "COMPASSIONATE", name: "Compassionate Leave", annualDays: 7, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0 },
  { code: "UNPAID", name: "Unpaid Leave", annualDays: 30, requiresApproval: true, isPaid: false, allowCarryOver: false, maxCarryOverDays: 0 },
];

export const ONBOARDING_CHECKLIST_ITEMS = [
  { key: "contractSigned", label: "Signed employment contract filed" },
  { key: "idCopy", label: "National ID / Passport copy verified" },
  { key: "certificates", label: "Academic & TSC / professional certificates verified" },
  { key: "statutoryNumbers", label: "KRA PIN, NSSF & SHA numbers recorded" },
  { key: "emergencyContact", label: "Emergency contact saved" },
  { key: "userAccount", label: "System login & role permissions configured" },
];

export const EXIT_CHECKLIST_ITEMS = [
  { key: "returnKeysEquipment", label: "Return keys, devices & school property" },
  { key: "finalSettlementPayroll", label: "Final settlement cleared with Finance / Bursar" },
  { key: "reassignClassesRoles", label: "Classes, subjects & duties reassigned" },
  { key: "disableLogin", label: "System user account & module access disabled" },
];

export function fullNameOf(person) {
  if (!person) return "";
  return [person.firstName, person.middleName, person.lastName]
    .map((part) => (part ? String(part).trim() : ""))
    .filter(Boolean)
    .join(" ");
}

export function normalizeRoleName(role) {
  const upper = String(role || "").trim().toUpperCase();
  return upper === "SCHOOL_ADMIN" ? "ADMIN" : upper;
}

export function canViewStatutory(actor) {
  if (!actor) return false;
  const role = normalizeRoleName(actor.role);
  if (["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(role)) {
    return true;
  }
  return role === "STAFF" && Boolean(actor.canViewStatutoryStaff);
}

export function canEditStatutory(actor) {
  if (!actor) return false;
  const role = normalizeRoleName(actor.role);
  if (["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(role)) {
    return true;
  }
  return (
    role === "STAFF" &&
    Boolean(actor.modulePermissions?.includes("STAFF_MANAGEMENT")) &&
    Boolean(actor.canViewStatutoryStaff)
  );
}

export function canManageStaffHr(actor) {
  if (!actor) return false;
  const role = normalizeRoleName(actor.role);
  if (["ADMIN", "SUPER_ADMIN", "MANAGER", "BRANCH_ADMIN"].includes(role)) {
    return true;
  }
  return (
    role === "STAFF" &&
    Boolean(actor.modulePermissions?.includes("STAFF_MANAGEMENT"))
  );
}

function deriveEncryptionKey(secretOverride) {
  const secret = String(secretOverride || env.STAFF_PII_SECRET || "dev-ephemeral");
  return createHash("sha256").update(secret, "utf8").digest();
}

export function encryptSensitiveValue(plaintext, { secret } = {}) {
  const cleaned = plaintext === null || plaintext === undefined ? "" : String(plaintext).trim();
  if (!cleaned) return { encrypted: null, last4: null };

  const key = deriveEncryptionKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encryptedBuf = Buffer.concat([
    cipher.update(cleaned, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const payload = [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    encryptedBuf.toString("base64url"),
  ].join(":");

  return {
    encrypted: payload,
    last4: cleaned.slice(-4),
  };
}

export function decryptSensitiveValue(payload, { secret } = {}) {
  if (!payload || typeof payload !== "string") return null;
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    return payload;
  }
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const key = deriveEncryptionKey(secret);
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivB64, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function maskSensitiveValue(value, visibleTail = 4) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str) return null;
  if (str.length <= visibleTail) return "*".repeat(str.length);
  const tail = str.slice(-visibleTail);
  return `${"*".repeat(Math.max(4, str.length - visibleTail))}${tail}`;
}

export function maskNationalId(value) {
  return maskSensitiveValue(value, 3);
}

export function formatStatutoryForActor(row, actor, { reveal = false, secret } = {}) {
  if (!row) {
    return {
      hasRecord: false,
      kraPinMasked: null,
      nssfNoMasked: null,
      shaNoMasked: null,
      bankName: null,
      bankBranch: null,
      bankAccountName: null,
      bankAccountMasked: null,
      kraPin: null,
      nssfNo: null,
      shaNo: null,
      bankAccount: null,
      pendingBankChange: null,
      retentionUntil: null,
    };
  }

  const allowed = canViewStatutory(actor);
  const shouldDecrypt = Boolean(reveal && allowed);

  const kraDecrypted = shouldDecrypt
    ? decryptSensitiveValue(row.kraPinEncrypted, { secret })
    : null;
  const nssfDecrypted = shouldDecrypt
    ? decryptSensitiveValue(row.nssfNoEncrypted, { secret })
    : null;
  const shaDecrypted = shouldDecrypt
    ? decryptSensitiveValue(row.shaNoEncrypted, { secret })
    : null;
  const bankDecrypted = shouldDecrypt
    ? decryptSensitiveValue(row.bankAccountEncrypted, { secret })
    : null;

  return {
    id: row.id,
    staffId: row.staffId,
    hasRecord: true,
    canViewFull: allowed,
    kraPinMasked: row.kraPinLast4 ? `****${row.kraPinLast4}` : null,
    nssfNoMasked: row.nssfNoLast4 ? `****${row.nssfNoLast4}` : null,
    shaNoMasked: row.shaNoLast4 ? `****${row.shaNoLast4}` : null,
    bankName: row.bankName || null,
    bankBranch: row.bankBranch || null,
    bankAccountName: allowed ? row.bankAccountName || null : maskSensitiveValue(row.bankAccountName, 4),
    bankAccountMasked: row.bankAccountLast4 ? `****${row.bankAccountLast4}` : null,
    kraPin: kraDecrypted,
    nssfNo: nssfDecrypted,
    shaNo: shaDecrypted,
    bankAccount: bankDecrypted,
    pendingBankChange: allowed && row.pendingBankChange
      ? {
          bankName: row.pendingBankChange.bankName || null,
          bankBranch: row.pendingBankChange.bankBranch || null,
          bankAccountName: row.pendingBankChange.bankAccountName || null,
          bankAccountMasked: row.pendingBankChange.bankAccountLast4
            ? `****${row.pendingBankChange.bankAccountLast4}`
            : null,
          reason: row.pendingBankChange.reason || null,
          requestedById: row.pendingBankChange.requestedById || null,
          requestedAt: row.pendingBankChange.requestedAt || null,
        }
      : null,
    retentionUntil: row.retentionUntil || null,
    updatedAt: row.updatedAt || null,
  };
}

export function isSafeDocumentUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/api/")) return true;
  if (
    /^data:(application\/pdf|image\/png|image\/jpeg|image\/webp);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeIsoDate(value) {
  if (!value) return null;
  const str = String(value).trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : null;
}

export function calculateLeaveDays(fromDate, toDate, { excludeWeekends = true } = {}) {
  const startStr = normalizeIsoDate(fromDate);
  const endStr = normalizeIsoDate(toDate);
  if (!startStr || !endStr) return 0;
  const start = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }

  let total = 0;
  let weekdays = 0;
  for (
    let ts = start.getTime();
    ts <= end.getTime();
    ts += 86_400_000
  ) {
    total += 1;
    const day = new Date(ts).getUTCDay();
    if (day !== 0 && day !== 6) {
      weekdays += 1;
    }
  }
  if (!excludeWeekends) return total;
  return weekdays > 0 ? weekdays : total;
}

export function datesOverlap(aStart, aEnd, bStart, bEnd) {
  const s1 = normalizeIsoDate(aStart);
  const e1 = normalizeIsoDate(aEnd);
  const s2 = normalizeIsoDate(bStart);
  const e2 = normalizeIsoDate(bEnd);
  if (!s1 || !e1 || !s2 || !e2) return false;
  return s1 <= e2 && s2 <= e1;
}

export function computeRetirementDate(dateOfBirth, retirementAge = 60) {
  const dob = normalizeIsoDate(dateOfBirth);
  if (!dob) return null;
  const [y, m, d] = dob.split("-").map(Number);
  const age = Math.max(40, Math.min(85, Number(retirementAge || 60)));
  const targetYear = y + age;
  const mm = String(m).padStart(2, "0");
  const dd = String(m === 2 && d === 29 ? 28 : d).padStart(2, "0");
  return `${targetYear}-${mm}-${dd}`;
}

export function computeRetentionUntil(dateLeft, retentionYears = 7) {
  const baseDate = normalizeIsoDate(dateLeft);
  if (!baseDate) return null;
  const [y, m, d] = baseDate.split("-").map(Number);
  const years = Math.max(1, Math.min(30, Number(retentionYears || 7)));
  return `${y + years}-${String(m).padStart(2, "0")}-${String(m === 2 && d === 29 ? 28 : d).padStart(2, "0")}`;
}

export function normalizeChecklist(raw, items) {
  const source = raw && typeof raw === "object" ? raw : {};
  const result = {};
  for (const item of items) {
    result[item.key] = Boolean(source[item.key]);
  }
  return result;
}

export function buildDefaultOnboardingChecklist(overrides = {}) {
  return normalizeChecklist(overrides, ONBOARDING_CHECKLIST_ITEMS);
}

export function buildDefaultExitChecklist(overrides = {}) {
  return normalizeChecklist(overrides, EXIT_CHECKLIST_ITEMS);
}

export function daysBetweenIso(fromIso, toIso) {
  const a = normalizeIsoDate(fromIso);
  const b = normalizeIsoDate(toIso);
  if (!a || !b) return null;
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export function buildStaffAlerts({
  profiles = [],
  employments = [],
  documents = [],
  qualifications = [],
  leaveRequests = [],
  settings = {},
  todayIso = new Date().toISOString().slice(0, 10),
  nowMs = Date.now(),
}) {
  const contractWindow = Number(settings.contractAlertDays ?? 60);
  const probationWindow = Number(settings.probationAlertDays ?? 30);
  const documentWindow = Number(settings.documentAlertDays ?? 60);
  const retirementAge = Number(settings.retirementAge ?? 60);
  const overdueLeaveHours = Number(settings.overdueLeaveHours ?? 72);

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const alerts = [];

  for (const emp of employments) {
    if (!emp.isCurrent) continue;
    const person = profileMap.get(emp.staffId);
    if (!person || TERMINAL_STAFF_STATUSES.includes(person.status)) continue;
    const staffName = fullNameOf(person);

    if (emp.endDate) {
      const daysLeft = daysBetweenIso(todayIso, emp.endDate);
      if (daysLeft !== null && daysLeft <= contractWindow) {
        alerts.push({
          id: `contract-${emp.id}`,
          type: "CONTRACT_EXPIRING",
          severity: daysLeft <= 14 ? "HIGH" : "MEDIUM",
          staffId: person.id,
          staffName,
          staffNo: person.staffNo,
          dueDate: emp.endDate,
          daysRemaining: daysLeft,
          title:
            daysLeft < 0
              ? `Contract expired (${Math.abs(daysLeft)}d ago)`
              : `Contract expiring in ${daysLeft} day(s)`,
          detail: `${emp.jobTitle} · ${emp.contractType}`,
        });
      }
    }

    if (emp.probationEndDate) {
      const daysLeft = daysBetweenIso(todayIso, emp.probationEndDate);
      if (daysLeft !== null && daysLeft <= probationWindow && daysLeft >= -14) {
        alerts.push({
          id: `probation-${emp.id}`,
          type: "PROBATION_ENDING",
          severity: daysLeft <= 7 ? "HIGH" : "MEDIUM",
          staffId: person.id,
          staffName,
          staffNo: person.staffNo,
          dueDate: emp.probationEndDate,
          daysRemaining: daysLeft,
          title:
            daysLeft < 0
              ? `Probation review overdue (${Math.abs(daysLeft)}d)`
              : `Probation ends in ${daysLeft} day(s)`,
          detail: emp.jobTitle,
        });
      }
    }
  }

  for (const doc of documents) {
    if (!doc.expiresAt) continue;
    const person = profileMap.get(doc.staffId);
    if (!person || TERMINAL_STAFF_STATUSES.includes(person.status)) continue;
    const daysLeft = daysBetweenIso(todayIso, doc.expiresAt);
    if (daysLeft !== null && daysLeft <= documentWindow) {
      alerts.push({
        id: `doc-${doc.id}`,
        type: "DOCUMENT_EXPIRING",
        severity: daysLeft <= 14 ? "HIGH" : "MEDIUM",
        staffId: person.id,
        staffName: fullNameOf(person),
        staffNo: person.staffNo,
        dueDate: doc.expiresAt,
        daysRemaining: daysLeft,
        title:
          daysLeft < 0
            ? `${doc.title} expired (${Math.abs(daysLeft)}d ago)`
            : `${doc.title} expires in ${daysLeft} day(s)`,
        detail: doc.type,
      });
    }
  }

  for (const qual of qualifications) {
    if (!qual.expiresAt) continue;
    const person = profileMap.get(qual.staffId);
    if (!person || TERMINAL_STAFF_STATUSES.includes(person.status)) continue;
    const daysLeft = daysBetweenIso(todayIso, qual.expiresAt);
    if (daysLeft !== null && daysLeft <= documentWindow) {
      alerts.push({
        id: `qual-${qual.id}`,
        type: "CERTIFICATION_EXPIRING",
        severity: daysLeft <= 14 ? "HIGH" : "MEDIUM",
        staffId: person.id,
        staffName: fullNameOf(person),
        staffNo: person.staffNo,
        dueDate: qual.expiresAt,
        daysRemaining: daysLeft,
        title:
          daysLeft < 0
            ? `Certification expired: ${qual.title}`
            : `Certification expiring in ${daysLeft}d: ${qual.title}`,
        detail: qual.registrationNo || qual.institution,
      });
    }
  }

  for (const person of profiles) {
    if (TERMINAL_STAFF_STATUSES.includes(person.status) || !person.dateOfBirth) {
      continue;
    }
    const retireDate = computeRetirementDate(person.dateOfBirth, retirementAge);
    const daysLeft = daysBetweenIso(todayIso, retireDate);
    if (daysLeft !== null && daysLeft <= 365) {
      alerts.push({
        id: `retire-${person.id}`,
        type: "APPROACHING_RETIREMENT",
        severity: daysLeft <= 90 ? "HIGH" : "LOW",
        staffId: person.id,
        staffName: fullNameOf(person),
        staffNo: person.staffNo,
        dueDate: retireDate,
        daysRemaining: daysLeft,
        title:
          daysLeft <= 0
            ? `Reached mandatory retirement age (${retirementAge})`
            : `Reaches retirement age (${retirementAge}) in ${daysLeft} day(s)`,
        detail: `DOB ${person.dateOfBirth}`,
      });
    }
  }

  for (const reqItem of leaveRequests) {
    if (reqItem.status !== "PENDING") continue;
    const createdMs = Date.parse(reqItem.createdAt || "");
    if (Number.isNaN(createdMs)) continue;
    const ageHours = Math.floor((nowMs - createdMs) / 3_600_000);
    if (ageHours >= overdueLeaveHours) {
      const person = profileMap.get(reqItem.staffProfileId);
      alerts.push({
        id: `leave-${reqItem.id}`,
        type: "OVERDUE_LEAVE_REQUEST",
        severity: ageHours >= overdueLeaveHours * 2 ? "HIGH" : "MEDIUM",
        staffId: person?.id || reqItem.staffProfileId || null,
        staffName: person ? fullNameOf(person) : reqItem.staffName || "Staff member",
        staffNo: person?.staffNo || null,
        dueDate: reqItem.startDate,
        daysRemaining: daysBetweenIso(todayIso, reqItem.startDate),
        title: `Leave request pending ${ageHours}h (${reqItem.approvalStage || "PENDING"})`,
        detail: `${reqItem.startDate} to ${reqItem.endDate} · ${reqItem.daysRequested}d`,
      });
    }
  }

  const severityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  alerts.sort((a, b) => {
    const rankDiff = (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999);
  });

  return {
    alerts,
    summary: {
      total: alerts.length,
      contractsExpiring: alerts.filter((a) => a.type === "CONTRACT_EXPIRING").length,
      probationEnding: alerts.filter((a) => a.type === "PROBATION_ENDING").length,
      documentsExpiring: alerts.filter(
        (a) => a.type === "DOCUMENT_EXPIRING" || a.type === "CERTIFICATION_EXPIRING",
      ).length,
      approachingRetirement: alerts.filter((a) => a.type === "APPROACHING_RETIREMENT").length,
      overdueLeaveRequests: alerts.filter((a) => a.type === "OVERDUE_LEAVE_REQUEST").length,
    },
  };
}

export function buildStaffReports({
  profiles = [],
  employments = [],
  departments = [],
  leaveTypes = [],
  leaveRequests = [],
  roleAssignments = [],
  allocations = [],
  subjects = [],
  streams = [],
  classLevels = [],
  settings = {},
  todayIso = new Date().toISOString().slice(0, 10),
}) {
  const deptMap = new Map(departments.map((d) => [d.id, d.name]));
  const currentEmpMap = new Map(
    employments.filter((e) => e.isCurrent).map((e) => [e.staffId, e]),
  );
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const streamMap = new Map(streams.map((s) => [s.id, s]));
  const classMap = new Map(classLevels.map((c) => [c.id, c]));

  const activeHeadcount = profiles.filter(
    (p) => !TERMINAL_STAFF_STATUSES.includes(p.status),
  );
  const byCategory = {};
  const byStatus = {};
  const byEmployer = {};
  const byDepartment = {};

  for (const person of profiles) {
    byStatus[person.status] = (byStatus[person.status] || 0) + 1;
    if (!TERMINAL_STAFF_STATUSES.includes(person.status)) {
      byCategory[person.category] = (byCategory[person.category] || 0) + 1;
      const emp = currentEmpMap.get(person.id);
      const employer = emp?.employerType || "UNSPECIFIED";
      byEmployer[employer] = (byEmployer[employer] || 0) + 1;
      const deptName = emp?.departmentId
        ? deptMap.get(emp.departmentId) || "Unassigned"
        : "Unassigned";
      byDepartment[deptName] = (byDepartment[deptName] || 0) + 1;
    }
  }

  const contractWindow = Number(settings.contractAlertDays ?? 60);
  const expiringContracts = employments
    .filter((emp) => {
      if (!emp.isCurrent || !emp.endDate) return false;
      const person = profiles.find((p) => p.id === emp.staffId);
      if (!person || TERMINAL_STAFF_STATUSES.includes(person.status)) return false;
      const daysLeft = daysBetweenIso(todayIso, emp.endDate);
      return daysLeft !== null && daysLeft <= contractWindow;
    })
    .map((emp) => {
      const person = profiles.find((p) => p.id === emp.staffId);
      return {
        staffId: emp.staffId,
        staffNo: person?.staffNo || null,
        staffName: fullNameOf(person),
        jobTitle: emp.jobTitle,
        employerType: emp.employerType,
        contractType: emp.contractType,
        endDate: emp.endDate,
        daysRemaining: daysBetweenIso(todayIso, emp.endDate),
      };
    })
    .sort((a, b) => (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999));

  const leaveTypeMap = new Map(leaveTypes.map((lt) => [lt.id, lt]));
  const leaveUtilizationMap = new Map();
  for (const reqItem of leaveRequests) {
    if (reqItem.status !== "APPROVED") continue;
    const lt = leaveTypeMap.get(reqItem.leaveTypeId);
    const key = lt?.name || "Other Leave";
    const entry = leaveUtilizationMap.get(key) || {
      leaveType: key,
      requestsCount: 0,
      daysTaken: 0,
    };
    entry.requestsCount += 1;
    entry.daysTaken += Number(reqItem.daysRequested || 0);
    leaveUtilizationMap.set(key, entry);
  }

  const currentYear = todayIso.slice(0, 4);
  const joinersThisYear = profiles.filter((p) =>
    String(p.dateJoined || "").startsWith(currentYear),
  ).length;
  const leaversThisYear = profiles.filter(
    (p) =>
      TERMINAL_STAFF_STATUSES.includes(p.status) &&
      String(p.dateLeft || "").startsWith(currentYear),
  ).length;

  // Teaching loads: correlate SubjectAllocation by legacyTeacherId -> staffProfile
  const staffByLegacyTeacher = new Map(
    profiles.filter((p) => p.legacyTeacherId).map((p) => [p.legacyTeacherId, p]),
  );
  const loadMap = new Map();

  for (const alloc of allocations) {
    const profile = staffByLegacyTeacher.get(alloc.teacherId);
    if (!profile) continue;
    const entry = loadMap.get(profile.id) || {
      staffId: profile.id,
      staffNo: profile.staffNo,
      staffName: fullNameOf(profile),
      totalLessonsPerWeek: 0,
      subjects: new Set(),
      classes: new Set(),
      roles: [],
    };
    entry.totalLessonsPerWeek += Number(alloc.lessonsPerWeek || 0);
    const sub = subjectMap.get(alloc.subjectId);
    if (sub) entry.subjects.add(sub.name);
    const cls = classMap.get(alloc.classLevelId);
    const st = streamMap.get(alloc.streamId);
    if (cls || st) {
      entry.classes.add([cls?.name, st?.name].filter(Boolean).join(" "));
    }
    loadMap.set(profile.id, entry);
  }

  for (const roleItem of roleAssignments) {
    if (!roleItem.isActive) continue;
    const profile = profiles.find((p) => p.id === roleItem.staffId);
    if (!profile) continue;
    const entry = loadMap.get(profile.id) || {
      staffId: profile.id,
      staffNo: profile.staffNo,
      staffName: fullNameOf(profile),
      totalLessonsPerWeek: 0,
      subjects: new Set(),
      classes: new Set(),
      roles: [],
    };
    entry.roles.push(roleItem.role);
    loadMap.set(profile.id, entry);
  }

  const teachingLoads = Array.from(loadMap.values())
    .map((item) => ({
      staffId: item.staffId,
      staffNo: item.staffNo,
      staffName: item.staffName,
      totalLessonsPerWeek: item.totalLessonsPerWeek,
      subjects: Array.from(item.subjects),
      classes: Array.from(item.classes),
      roles: Array.from(new Set(item.roles)),
    }))
    .sort((a, b) => b.totalLessonsPerWeek - a.totalLessonsPerWeek);

  return {
    headcount: {
      totalProfiles: profiles.length,
      activeCount: activeHeadcount.length,
      onLeaveCount: profiles.filter((p) => p.status === "ON_LEAVE").length,
      suspendedCount: profiles.filter((p) => p.status === "SUSPENDED").length,
      exitedCount: profiles.filter((p) => TERMINAL_STAFF_STATUSES.includes(p.status)).length,
      byCategory: Object.entries(byCategory).map(([category, count]) => ({ category, count })),
      byStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      byEmployer: Object.entries(byEmployer).map(([employerType, count]) => ({ employerType, count })),
      byDepartment: Object.entries(byDepartment).map(([department, count]) => ({ department, count })),
    },
    expiringContracts,
    leaveUtilization: Array.from(leaveUtilizationMap.values()),
    turnover: {
      year: Number(currentYear),
      joiners: joinersThisYear,
      leavers: leaversThisYear,
      netChange: joinersThisYear - leaversThisYear,
      turnoverRatePercent:
        profiles.length > 0
          ? Math.round((leaversThisYear / profiles.length) * 1000) / 10
          : 0,
    },
    teachingLoads,
  };
}
