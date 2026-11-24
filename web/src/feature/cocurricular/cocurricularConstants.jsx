export const ACTIVITY_TYPE_LABELS = {
  CLUB: "Club",
  SPORT: "Sport",
  ARTS: "Arts",
  OTHER: "Other",
};

export const ACTIVITY_STATUS_LABELS = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

export const STAFF_ROLE_LABELS = {
  PATRON: "Patron",
  COACH: "Coach",
  ASSISTANT: "Assistant",
};

export const MEMBER_ROLE_LABELS = {
  MEMBER: "Member",
  CAPTAIN: "Captain",
  OFFICIAL: "Official",
};

export const EVENT_TYPE_LABELS = {
  MATCH: "Match",
  COMPETITION: "Competition",
  TRIP: "Trip",
  PERFORMANCE: "Performance",
};

export const EVENT_LEVEL_LABELS = {
  INTRA_SCHOOL: "Intra-school",
  INTER_SCHOOL: "Inter-school",
  COUNTY: "County",
  NATIONAL: "National",
};

export const ATTENDANCE_STATUS_LABELS = {
  PRESENT: "Present",
  ABSENT: "Absent",
  EXCUSED: "Excused",
};

export const selectControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep outline-none transition hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted sm:h-10";

export const inputControlClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-deep outline-none transition placeholder:text-muted/80 hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted sm:h-10";

export const textareaControlClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-deep outline-none transition placeholder:text-muted/80 hover:border-line-strong focus:border-forest focus:ring-3 focus:ring-forest/15 disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted";

export const cocurricularQueryKeys = {
  all: ["cocurricular"],
  meta: (schoolId) => ["cocurricular", "meta", schoolId],
  patronDashboard: (schoolId) => ["cocurricular", "patron-dashboard", schoolId],
  activities: (schoolId, filters) => [
    "cocurricular",
    "activities",
    schoolId,
    filters,
  ],
  activity: (schoolId, activityId) => [
    "cocurricular",
    "activity",
    schoolId,
    activityId,
  ],
  sessionAttendance: (schoolId, sessionId) => [
    "cocurricular",
    "session-attendance",
    schoolId,
    sessionId,
  ],
  eventParticipants: (schoolId, eventId) => [
    "cocurricular",
    "event-participants",
    schoolId,
    eventId,
  ],
  studentActivities: (schoolId, studentId) => [
    "cocurricular",
    "student-activities",
    schoolId,
    studentId,
  ],
  parentChildren: (schoolId) => ["cocurricular", "parent-children", schoolId],
  parentChildActivities: (schoolId, studentId) => [
    "cocurricular",
    "parent-child-activities",
    schoolId,
    studentId,
  ],
  reports: (schoolId, filters) => [
    "cocurricular",
    "reports",
    schoolId,
    filters,
  ],
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatShortDate(value) {
  if (!value) return "—";
  const str = String(value).slice(0, 10);
  const parsed = new Date(`${str}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? str : dateFormatter.format(parsed);
}
