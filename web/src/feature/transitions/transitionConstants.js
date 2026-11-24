export const STATUS_LABELS = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  GRADUATED: "Graduated",
  TRANSFERRED_OUT: "Transferred Out",
  WITHDRAWN: "Withdrawn",
  EXPELLED: "Expelled",
};

export const STATUS_BADGE_CLASSES = {
  ACTIVE: "bg-emerald-100 text-emerald-800",
  SUSPENDED: "bg-amber-100 text-amber-900",
  GRADUATED: "bg-sky-100 text-sky-800",
  TRANSFERRED_OUT: "bg-slate-200 text-slate-800",
  WITHDRAWN: "bg-orange-100 text-orange-900",
  EXPELLED: "bg-error-soft text-error",
};

export const EVENT_TYPE_LABELS = {
  PROMOTION: "Promoted",
  REPETITION: "Repeated Class",
  GRADUATION: "Graduated",
  TRANSFER_OUT: "Transferred Out",
  TRANSFER_IN: "Transferred In",
  SUSPENSION: "Suspended",
  WITHDRAWAL: "Withdrawn",
  EXPULSION: "Expelled",
  REINSTATEMENT: "Reinstated",
  RE_ADMISSION: "Re-admitted",
  REVERSAL: "Status Reversed",
};

export const PROMOTION_DECISION_LABELS = {
  PROMOTE: "Promote",
  REPEAT: "Repeat",
  GRADUATE: "Graduate",
  HOLD: "Hold",
  EXCLUDE: "Exclude",
};

export const PROMOTION_DECISION_CLASSES = {
  PROMOTE: "bg-emerald-100 text-emerald-800",
  REPEAT: "bg-amber-100 text-amber-900",
  GRADUATE: "bg-sky-100 text-sky-800",
  HOLD: "bg-slate-200 text-slate-700",
  EXCLUDE: "bg-error-soft text-error",
};

export const RUN_STATUS_LABELS = {
  DRAFT: "Draft",
  APPROVED: "Approved",
  EXECUTED: "Executed",
  ROLLED_BACK: "Rolled Back",
};

export const CLEARANCE_DEPARTMENT_LABELS = {
  FEES: "Fees & Bursary",
  LIBRARY: "Library",
  STORES: "Stores",
  BOARDING: "Boarding",
  TEXTBOOKS: "Textbooks",
  OTHER: "Other / General",
};

export const CLEARANCE_STATUS_CLASSES = {
  PENDING: "bg-amber-100 text-amber-900",
  CLEARED: "bg-emerald-100 text-emerald-800",
  WAIVED: "bg-sky-100 text-sky-800",
};

export const inputControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep placeholder:text-muted/70 outline-none transition focus:border-forest focus:ring-3 focus:ring-forest/15 sm:h-10";

export const selectControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-deep outline-none transition focus:border-forest focus:ring-3 focus:ring-forest/15 sm:h-10";

export const textareaControlClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-deep placeholder:text-muted/70 outline-none transition focus:border-forest focus:ring-3 focus:ring-forest/15";

export const transitionQueryKeys = {
  meta: (schoolId) => ["transitions", schoolId, "meta"],
  rules: (schoolId) => ["transitions", schoolId, "rules"],
  runs: (schoolId, filters = {}) => ["transitions", schoolId, "runs", filters],
  runDetail: (schoolId, runId) => ["transitions", schoolId, "run", runId],
  studentHistory: (schoolId, studentId) => [
    "transitions",
    schoolId,
    "student-history",
    studentId,
  ],
  transfersOut: (schoolId, filters = {}) => [
    "transitions",
    schoolId,
    "transfers-out",
    filters,
  ],
  clearances: (schoolId, filters = {}) => [
    "transitions",
    schoolId,
    "clearances",
    filters,
  ],
  graduations: (schoolId, filters = {}) => [
    "transitions",
    schoolId,
    "graduations",
    filters,
  ],
  transfersIn: (schoolId, filters = {}) => [
    "transitions",
    schoolId,
    "transfers-in",
    filters,
  ],
  reports: (schoolId, filters = {}) => [
    "transitions",
    schoolId,
    "reports",
    filters,
  ],
  parent: (schoolId) => ["transitions", schoolId, "parent"],
};

export function formatDateShort(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTimeShort(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatKes(value) {
  return `KES ${Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function todayInputDate() {
  return new Date().toISOString().slice(0, 10);
}
