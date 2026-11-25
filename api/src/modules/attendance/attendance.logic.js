import { buildPublicHolidaysForYear } from "../schools/school-events.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export const PRESENT_EQUIVALENT_STATUSES = new Set([
  "PRESENT",
  "LATE",
  "LEFT_EARLY",
]);

export const MARKED_STATUSES = new Set([
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "LEFT_EARLY",
  "SUSPENDED",
  "NOT_ENROLLED",
]);

export function parseIsoDateStrict(value, fieldName = "date") {
  const normalized = String(value || "").trim();
  if (!DATE_PATTERN.test(normalized)) {
    throw new Error(`${fieldName} must be in YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== normalized
  ) {
    throw new Error(`${fieldName} must be a valid calendar date.`);
  }
  return parsed;
}

export function normalizeTimeValue(value) {
  if (value === undefined || value === null || value === "") return null;
  const trimmed = String(value).trim();
  const match = TIME_PATTERN.exec(trimmed);
  if (!match) return null;
  return `${match[1]}:${match[2]}:${match[3] || "00"}`;
}

export function diffDaysIso(fromIso, toIso) {
  const fromDate = new Date(`${fromIso}T00:00:00.000Z`);
  const toDate = new Date(`${toIso}T00:00:00.000Z`);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return 0;
  }
  return Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000);
}

export function getWeekdayEnum(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  const day = parsed.getUTCDay();
  const map = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  return map[day] || "MONDAY";
}

export function calculateAttendancePercentage({
  present = 0,
  late = 0,
  excused = 0,
  leftEarly = 0,
  absent = 0,
  excusedCountsAsPresent = true,
} = {}) {
  const presentCount = Number(present) || 0;
  const lateCount = Number(late) || 0;
  const excusedCount = Number(excused) || 0;
  const leftEarlyCount = Number(leftEarly) || 0;
  const absentCount = Number(absent) || 0;

  const numerator =
    presentCount +
    lateCount +
    leftEarlyCount +
    (excusedCountsAsPresent ? excusedCount : 0);

  const denominator =
    presentCount +
    lateCount +
    leftEarlyCount +
    absentCount +
    (excusedCountsAsPresent ? excusedCount : 0);

  if (denominator <= 0) {
    return 0;
  }
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function isSchoolNonInstructionalDay({
  dateIso,
  closures = [],
  terms = [],
} = {}) {
  const parsed = new Date(`${dateIso}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return { nonInstructional: true, reason: "Invalid date" };
  }
  const dayOfWeek = parsed.getUTCDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return {
      nonInstructional: true,
      reason: dayOfWeek === 0 ? "Sunday (weekend)" : "Saturday (weekend)",
    };
  }

  const year = Number(dateIso.slice(0, 4));
  const holidays = buildPublicHolidaysForYear(year);
  const matchingHoliday = holidays.find((h) => h.date === dateIso);
  if (matchingHoliday) {
    return {
      nonInstructional: true,
      reason: `${matchingHoliday.title} (public holiday)`,
    };
  }

  for (const closure of closures) {
    const start = closure.date;
    const end = closure.endDate || closure.date;
    if (dateIso >= start && dateIso <= end) {
      return {
        nonInstructional: true,
        reason: `${closure.title} (${closure.type || "CLOSURE"})`,
      };
    }
  }

  if (Array.isArray(terms) && terms.length > 0) {
    const insideTerm = terms.some(
      (term) => dateIso >= term.startDate && dateIso <= term.endDate,
    );
    if (!insideTerm) {
      return {
        nonInstructional: true,
        reason: "Date falls outside active academic term dates",
      };
    }
  }

  return { nonInstructional: false, reason: null };
}

export function computeSessionLockState({
  session,
  policy,
  referenceDate = new Date().toISOString().slice(0, 10),
} = {}) {
  if (!session) {
    return { isLocked: false, lockReason: null };
  }
  if (session.status === "LOCKED") {
    return { isLocked: true, lockReason: "MANUAL_OR_LOCKED" };
  }
  const lockAfterDays = Number(policy?.lockAfterDays ?? 2);
  if (lockAfterDays >= 0 && session.date) {
    const ageDays = diffDaysIso(session.date, referenceDate);
    if (ageDays > lockAfterDays) {
      return {
        isLocked: true,
        lockReason: "LOCK_WINDOW_EXPIRED",
        ageDays,
        lockAfterDays,
      };
    }
  }
  return { isLocked: false, lockReason: null };
}

const PRIVILEGED_NOTE_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "BRANCH_ADMIN",
  "MANAGER",
]);

export function sanitizeNoteForActor({
  note,
  isSensitiveReason = false,
  actor = null,
  isClassTeacher = false,
  isOwnerParent = false,
} = {}) {
  if (!note) return null;
  const role = String(actor?.role || "").toUpperCase();
  if (isOwnerParent || PRIVILEGED_NOTE_ROLES.has(role)) {
    return note;
  }
  if (isSensitiveReason) {
    return null;
  }
  if (role === "TEACHER" && !isClassTeacher) {
    return null;
  }
  if (
    role === "STAFF" &&
    Array.isArray(actor?.modulePermissions) &&
    actor.modulePermissions.includes("ATTENDANCE")
  ) {
    return isSensitiveReason ? null : note;
  }
  return null;
}

export function computeConsecutiveAbsences(orderedRecords = []) {
  // orderedRecords should be sorted ascending by date (one status per date).
  let maxStreak = 0;
  let currentStreak = 0;
  const sorted = [...orderedRecords].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );
  for (const row of sorted) {
    if (row.status === "ABSENT") {
      currentStreak += 1;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else if (row.status && row.status !== "UNMARKED" && row.status !== "NOT_ENROLLED") {
      currentStreak = 0;
    }
  }
  return { currentStreak, maxStreak };
}

export function evaluateAttendanceAlerts({
  streams = [],
  submittedOrLockedStreamIds = new Set(),
  studentSummaries = [],
  policy = {},
  dateIso,
} = {}) {
  const alerts = [];
  const consecutiveThreshold = Number(policy?.consecutiveAbsenceAlert ?? 3);
  const chronicThreshold = Number(policy?.chronicAbsenceThreshold ?? 80);

  for (const stream of streams) {
    if (!submittedOrLockedStreamIds.has(stream.id)) {
      alerts.push({
        type: "UNSUBMITTED_SESSION",
        date: dateIso,
        streamId: stream.id,
        studentId: null,
        sessionId: stream.sessionId || null,
        metricValue: "0",
        thresholdValue: "1",
        message: `${stream.label || stream.name || "Class stream"} daily attendance has not been submitted for ${dateIso}.`,
        notifiedRoles: ["TEACHER", "ADMIN", "BRANCH_ADMIN"],
      });
    }
  }

  for (const stu of studentSummaries) {
    const streak = Number(stu.currentAbsenceStreak ?? 0);
    if (streak >= consecutiveThreshold && consecutiveThreshold >= 1) {
      alerts.push({
        type: "CONSECUTIVE_ABSENCE",
        date: dateIso,
        studentId: stu.studentId,
        streamId: stu.streamId || null,
        sessionId: null,
        metricValue: String(streak),
        thresholdValue: String(consecutiveThreshold),
        message: `${stu.studentName} has ${streak} consecutive unexcused absences (threshold: ${consecutiveThreshold}).`,
        notifiedRoles: ["PARENT", "TEACHER", "ADMIN"],
      });
    }

    const totalMarked = Number(stu.totalMarked ?? 0);
    const presentPct = Number(stu.attendancePercent ?? 100);
    if (totalMarked >= 3 && presentPct < chronicThreshold) {
      alerts.push({
        type: "CHRONIC_ABSENCE",
        date: dateIso,
        studentId: stu.studentId,
        streamId: stu.streamId || null,
        sessionId: null,
        metricValue: String(presentPct),
        thresholdValue: String(chronicThreshold),
        message: `${stu.studentName} attendance rate is ${presentPct}% (below ${chronicThreshold}% threshold).`,
        notifiedRoles: ["PARENT", "ADMIN", "MANAGER"],
      });
    }
  }

  return alerts;
}

function escapeCsvCell(raw) {
  if (raw === null || raw === undefined) return "";
  let str = String(raw);
  // Prevent CSV formula injection in spreadsheet tools.
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function formatAttendanceCsv({ headers = [], rows = [] } = {}) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\n");
}
