export const VISIT_STATUS_LABELS = {
  EXPECTED: "Expected",
  CHECKED_IN: "On-site",
  CHECKED_OUT: "Checked out",
  DENIED: "Denied",
  NO_SHOW: "No-show",
  CANCELLED: "Cancelled",
};

export const VISITOR_ID_TYPE_LABELS = {
  NATIONAL_ID: "National ID",
  PASSPORT: "Passport",
  DL: "Driver's license",
  OTHER: "Other ID",
};

export const PICKUP_REASON_LABELS = {
  SICK: "Illness / medical",
  APPOINTMENT: "Appointment",
  FAMILY: "Family request",
  OTHER: "Other",
};

export const PICKUP_VERIFICATION_LABELS = {
  AUTHORIZED_GUARDIAN: "Authorized collector",
  ONE_TIME_AUTHORIZATION: "One-time parent approval",
};

export const selectControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep outline-none transition hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted sm:h-10";

export const inputControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep outline-none transition placeholder:text-muted/80 hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted sm:h-10";

export const textareaControlClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-deep outline-none transition placeholder:text-muted/80 hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted";

export const visitorQueryKeys = {
  all: ["visitors"],
  meta: (schoolId) => ["visitors", "meta", schoolId],
  onSite: (schoolId) => ["visitors", "on-site", schoolId],
  visits: (schoolId, filters) => ["visitors", "visits", schoolId, filters],
  directory: (schoolId, filters) => ["visitors", "directory", schoolId, filters],
  blacklist: (schoolId, includeRemoved) => [
    "visitors",
    "blacklist",
    schoolId,
    includeRemoved,
  ],
  purposes: (schoolId) => ["visitors", "purposes", schoolId],
  pickups: (schoolId, filters) => ["visitors", "pickups", schoolId, filters],
  guardians: (schoolId, studentId, isParent) => [
    "visitors",
    "guardians",
    schoolId,
    studentId,
    Boolean(isParent),
  ],
  parentChildren: (schoolId) => ["visitors", "parent-children", schoolId],
  settings: (schoolId) => ["visitors", "settings", schoolId],
  reports: (schoolId, filters) => ["visitors", "reports", schoolId, filters],
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

export function formatVisitDate(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : dateFormatter.format(parsed);
}

export function formatVisitTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : timeFormatter.format(parsed);
}

export function formatVisitDateTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return `${dateFormatter.format(parsed)} · ${timeFormatter.format(parsed)}`;
}

export function formatVisitDuration(checkInAt, checkOutAt) {
  if (!checkInAt) return "—";
  const start = new Date(checkInAt).getTime();
  const end = checkOutAt ? new Date(checkOutAt).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "—";
  const mins = Math.round((end - start) / 60_000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
}

export function getVisitStatusTone(status, isFlagged = false) {
  if (isFlagged) return "text-warning";
  switch (status) {
    case "CHECKED_IN":
      return "text-forest";
    case "EXPECTED":
      return "text-sky-700 dark:text-sky-400";
    case "DENIED":
      return "text-error";
    case "NO_SHOW":
      return "text-warning";
    default:
      return "text-muted";
  }
}

export function toLocalDateTimeInput(date = new Date(Date.now() + 3_600_000)) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
