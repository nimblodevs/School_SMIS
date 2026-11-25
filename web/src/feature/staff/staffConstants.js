export const STAFF_CATEGORY_LABELS = {
  TEACHING: "Teaching",
  ADMIN: "Administrative",
  SUPPORT: "Support",
};

export const STAFF_STATUS_LABELS = {
  ACTIVE: "Active",
  ON_LEAVE: "On leave",
  SUSPENDED: "Suspended",
  RESIGNED: "Resigned",
  RETIRED: "Retired",
  TERMINATED: "Terminated",
  DECEASED: "Deceased",
};

export const EMPLOYER_TYPE_LABELS = {
  TSC: "TSC",
  BOM: "BOM",
  PRIVATE: "Private",
  CONTRACT: "Contract",
  VOLUNTEER: "Volunteer",
};

export const CONTRACT_TYPE_LABELS = {
  PERMANENT: "Permanent",
  FIXED_TERM: "Fixed term",
  PART_TIME: "Part-time",
  TEMPORARY: "Temporary",
};

export const QUALIFICATION_TYPE_LABELS = {
  DEGREE: "Degree",
  DIPLOMA: "Diploma",
  CERTIFICATE: "Certificate",
  PROFESSIONAL: "Professional registration",
};

export const STAFF_ROLE_LABELS = {
  CLASS_TEACHER: "Class teacher",
  HOD: "Head of department",
  PATRON: "Club patron",
  COACH: "Sports coach",
  BOARDING_MASTER: "Boarding master",
  EXAMS_OFFICER: "Exams officer",
  OTHER: "Other duty",
};

export const DOCUMENT_TYPE_LABELS = {
  CONTRACT: "Employment contract",
  ID_COPY: "National ID / Passport",
  CERTIFICATE: "Academic / TSC certificate",
  APPOINTMENT_LETTER: "Appointment letter",
  OTHER: "Other document",
};

export const LEAVE_STATUS_LABELS = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const LEAVE_STAGE_LABELS = {
  PENDING_HOD: "Awaiting HOD",
  PENDING_ADMIN: "Awaiting HR / Admin",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const STAFF_MODULE_OPTIONS = [
  { key: "STUDENTS", label: "Students & Admissions" },
  { key: "ATTENDANCE", label: "Attendance" },
  { key: "TIMETABLE", label: "Timetable" },
  { key: "FEES", label: "Fees & Finance" },
  { key: "LIBRARY", label: "Library" },
  { key: "COCURRICULAR", label: "Co-curricular" },
  { key: "VISITORS", label: "Visitors & Gate" },
  { key: "STUDENT_TRANSITIONS", label: "Student Transitions" },
  { key: "STAFF_MANAGEMENT", label: "Staff & HR Management" },
];

export const inputControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep outline-none transition placeholder:text-muted/80 hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted sm:h-10";

export const selectControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep outline-none transition hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted sm:h-10";

export const textareaControlClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-deep outline-none transition placeholder:text-muted/80 hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted";

export const staffQueryKeys = {
  all: ["staff"],
  meta: (schoolId) => ["staff", "meta", schoolId],
  list: (schoolId, filters) => ["staff", "list", schoolId, filters],
  detail: (schoolId, staffId) => ["staff", "detail", schoolId, staffId],
  statutory: (schoolId, staffId, reveal) => [
    "staff",
    "statutory",
    schoolId,
    staffId,
    Boolean(reveal),
  ],
  directory: (schoolId) => ["staff", "directory", schoolId],
  selfService: (schoolId) => ["staff", "self", schoolId],
  departments: (schoolId) => ["staff", "departments", schoolId],
  roleAssignments: (schoolId, filters) => [
    "staff",
    "role-assignments",
    schoolId,
    filters,
  ],
  leaveTypes: (schoolId) => ["staff", "leave-types", schoolId],
  leaveBalances: (schoolId, filters) => [
    "staff",
    "leave-balances",
    schoolId,
    filters,
  ],
  leaveRequests: (schoolId, filters) => [
    "staff",
    "leave-requests",
    schoolId,
    filters,
  ],
  settings: (schoolId) => ["staff", "settings", schoolId],
  alerts: (schoolId) => ["staff", "alerts", schoolId],
  reports: (schoolId) => ["staff", "reports", schoolId],
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatStaffDate(value) {
  if (!value) return "—";
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(String(value))
      ? `${value}T12:00:00Z`
      : value,
  );
  return Number.isNaN(parsed.getTime()) ? String(value) : dateFormatter.format(parsed);
}

export function getStaffStatusTone(status) {
  switch (status) {
    case "ACTIVE":
      return "text-forest";
    case "ON_LEAVE":
      return "text-sky-700 dark:text-sky-400";
    case "SUSPENDED":
      return "text-warning";
    case "TERMINATED":
    case "DECEASED":
      return "text-error";
    default:
      return "text-muted";
  }
}

export function getLeaveStatusTone(status) {
  switch (status) {
    case "APPROVED":
      return "text-forest";
    case "PENDING":
      return "text-warning";
    case "REJECTED":
      return "text-error";
    default:
      return "text-muted";
  }
}
