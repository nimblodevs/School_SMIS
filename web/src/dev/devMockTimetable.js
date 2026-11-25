// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Stateful Timetable & Scheduling v1 mock store and conflict engine.

import {
  isoDaysFromToday,
  isoMinutesAgo,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";
import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";

const WEEKDAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const WEEKDAY_LABELS = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
};

const PRACTICAL_SUBJECT_PATTERNS = [
  /\bchem/i,
  /\bphys/i,
  /\bbio/i,
  /\blab/i,
  /\bsci/i,
  /\bict\b/i,
  /\bcomp/i,
];

function getWeekdayFromIsoDate(isoDate) {
  if (!isoDate) return null;
  const parsed = new Date(`${String(isoDate).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  const map = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  return map[parsed.getUTCDay()] || null;
}

function normalizeTime(value) {
  if (!value) return null;
  const match = String(value).trim().match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  return `${match[1]}:${match[2]}:${match[3] || "00"}`;
}

function sanitizeCsvCell(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildInitialTimetableState(store) {
  const today = isoDaysFromToday(0);
  const todayWeekday = getWeekdayFromIsoDate(today);
  const activeWeekday =
    todayWeekday && todayWeekday !== "SUNDAY" && todayWeekday !== "SATURDAY"
      ? todayWeekday
      : "MONDAY";

  const settings = {
    id: "dev-tt-settings-1",
    schoolId: DEV_MOCK_SCHOOL_ID,
    daysOfWeek: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
    defaultPeriodsPerDay: 8,
    allowDoublePeriods: true,
    maxConsecutiveLessonsPerTeacher: 3,
    maxLessonsPerTeacherPerDay: 6,
    requireLabForPractical: true,
    updatedAt: isoDaysFromToday(-15),
  };

  const periods = [
    { id: "dev-ttp-1", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 1", startTime: "08:00:00", endTime: "08:40:00", type: "LESSON", sortOrder: 1, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-2", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 2", startTime: "08:40:00", endTime: "09:20:00", type: "LESSON", sortOrder: 2, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-3", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 3", startTime: "09:20:00", endTime: "10:00:00", type: "LESSON", sortOrder: 3, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-brk", schoolId: DEV_MOCK_SCHOOL_ID, name: "Morning Break", startTime: "10:00:00", endTime: "10:30:00", type: "BREAK", sortOrder: 4, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-4", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 4", startTime: "10:30:00", endTime: "11:10:00", type: "LESSON", sortOrder: 5, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-5", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 5", startTime: "11:10:00", endTime: "11:50:00", type: "LESSON", sortOrder: 6, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-6", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 6", startTime: "11:50:00", endTime: "12:30:00", type: "LESSON", sortOrder: 7, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-lun", schoolId: DEV_MOCK_SCHOOL_ID, name: "Lunch Break", startTime: "12:30:00", endTime: "13:30:00", type: "LUNCH", sortOrder: 8, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-7", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 7", startTime: "13:30:00", endTime: "14:10:00", type: "LESSON", sortOrder: 9, dayOfWeek: null, isActive: true },
    { id: "dev-ttp-8", schoolId: DEV_MOCK_SCHOOL_ID, name: "Period 8", startTime: "14:10:00", endTime: "14:50:00", type: "LESSON", sortOrder: 10, dayOfWeek: null, isActive: true },
  ];

  const rooms = [
    { id: "dev-room-8n", schoolId: DEV_MOCK_SCHOOL_ID, name: "Room 8N", code: "8N", type: "CLASSROOM", capacity: 42, branchId: store.branches?.[0]?.id || null, notes: "Senior Wing Ground Floor", isActive: true },
    { id: "dev-room-7e", schoolId: DEV_MOCK_SCHOOL_ID, name: "Room 7E", code: "7E", type: "CLASSROOM", capacity: 40, branchId: store.branches?.[0]?.id || null, notes: "Junior Block", isActive: true },
    { id: "dev-room-lab1", schoolId: DEV_MOCK_SCHOOL_ID, name: "Integrated Science Lab 1", code: "LAB-1", type: "LAB", capacity: 32, branchId: store.branches?.[0]?.id || null, notes: "Equipped for Chemistry & Biology practicals", isActive: true },
    { id: "dev-room-ict", schoolId: DEV_MOCK_SCHOOL_ID, name: "STEM Innovation Lab", code: "ICT-1", type: "ICT", capacity: 28, branchId: store.branches?.[0]?.id || null, notes: "Coding & Robotics workstations", isActive: true },
    { id: "dev-room-hall", schoolId: DEV_MOCK_SCHOOL_ID, name: "Auditorium Hall", code: "HALL-1", type: "HALL", capacity: 180, branchId: store.branches?.[0]?.id || null, notes: "Assemblies and Drama", isActive: true },
    { id: "dev-room-field", schoolId: DEV_MOCK_SCHOOL_ID, name: "Main Sports Pitch", code: "FLD-1", type: "FIELD", capacity: 120, branchId: store.branches?.[0]?.id || null, notes: "PE & Athletics", isActive: true },
  ];

  const subjects = [
    { id: "dev-sub-math", name: "Mathematics", code: "MATH", curriculum: "CBC" },
    { id: "dev-sub-sci", name: "Integrated Science", code: "SCI", curriculum: "CBC" },
    { id: "dev-sub-eng", name: "English", code: "ENG", curriculum: "CBC" },
    { id: "dev-sub-kis", name: "Kiswahili", code: "KIS", curriculum: "CBC" },
    { id: "dev-sub-dig", name: "Digital Literacy", code: "DIG", curriculum: "CBC" },
  ];

  const teacherSubjects = [
    { teacherId: "dev-tch-1", subjectId: "dev-sub-math" },
    { teacherId: "dev-tch-1", subjectId: "dev-sub-dig" },
    { teacherId: "dev-tch-2", subjectId: "dev-sub-sci" },
    { teacherId: "dev-tch-2", subjectId: "dev-sub-math" },
    { teacherId: "dev-tch-3", subjectId: "dev-sub-eng" },
    { teacherId: "dev-tch-3", subjectId: "dev-sub-kis" },
  ];

  const allocations = [
    {
      id: "dev-alloc-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g8",
      streamId: "dev-stream-8n",
      subjectId: "dev-sub-math",
      teacherId: "dev-tch-1",
      lessonsPerWeek: 4,
      requiresDouble: false,
      preferredRoomType: "CLASSROOM",
      notes: "Core CBC Grade 8 numeracy",
    },
    {
      id: "dev-alloc-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g8",
      streamId: "dev-stream-8n",
      subjectId: "dev-sub-sci",
      teacherId: "dev-tch-2",
      lessonsPerWeek: 3,
      requiresDouble: true,
      preferredRoomType: "LAB",
      notes: "Requires one double lab practical",
    },
    {
      id: "dev-alloc-3",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g8",
      streamId: "dev-stream-8n",
      subjectId: "dev-sub-eng",
      teacherId: "dev-tch-3",
      lessonsPerWeek: 3,
      requiresDouble: false,
      preferredRoomType: "CLASSROOM",
      notes: "",
    },
    {
      id: "dev-alloc-4",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g7",
      streamId: "dev-stream-7e",
      subjectId: "dev-sub-math",
      teacherId: "dev-tch-1",
      lessonsPerWeek: 3,
      requiresDouble: false,
      preferredRoomType: "CLASSROOM",
      notes: "",
    },
    {
      id: "dev-alloc-5",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g7",
      streamId: "dev-stream-7e",
      subjectId: "dev-sub-sci",
      teacherId: "dev-tch-2",
      lessonsPerWeek: 3,
      requiresDouble: true,
      preferredRoomType: "LAB",
      notes: "",
    },
    {
      id: "dev-alloc-6",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g7",
      streamId: "dev-stream-7e",
      subjectId: "dev-sub-kis",
      teacherId: "dev-tch-3",
      lessonsPerWeek: 3,
      requiresDouble: false,
      preferredRoomType: "CLASSROOM",
      notes: "",
    },
    // Previous term seed for Copy from Term testing
    {
      id: "dev-alloc-t2-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-2",
      classLevelId: "dev-cls-g8",
      streamId: "dev-stream-8n",
      subjectId: "dev-sub-dig",
      teacherId: "dev-tch-1",
      lessonsPerWeek: 2,
      requiresDouble: false,
      preferredRoomType: "ICT",
      notes: "Coding strand from Term 2",
    },
  ];

  const availabilities = [
    {
      id: "dev-tavail-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: "dev-tch-2",
      termId: "dev-term-2026-3",
      dayOfWeek: "TUESDAY",
      periodId: "dev-ttp-4",
      availability: "UNAVAILABLE",
      reason: "Lab reagent preparation & safety inspection",
      approvalStatus: "APPROVED",
      reviewNote: "Approved for Term 3 lab prep",
      requestedById: "dev-tch-2",
      reviewedById: "dev-user-admin-001",
      reviewedAt: isoDaysFromToday(-14),
    },
    {
      id: "dev-tavail-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: "dev-tch-3",
      termId: "dev-term-2026-3",
      dayOfWeek: "FRIDAY",
      periodId: "dev-ttp-8",
      availability: "PREFERRED_OFF",
      reason: "Drama club rehearsal prep",
      approvalStatus: "PENDING",
      reviewNote: null,
      requestedById: "dev-tch-3",
      reviewedById: null,
      reviewedAt: null,
    },
  ];

  const versions = [
    {
      id: "dev-ttv-term3-pub",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      name: "Term 3 Master Schedule",
      versionNumber: 1,
      status: "PUBLISHED",
      notes: "Approved Term 3 timetable across all Junior & Upper Primary streams.",
      publishedAt: isoDaysFromToday(-14),
      publishedById: "dev-user-admin-001",
      publishedByName: "Grace Wanjiru",
      overrideReason: null,
      createdAt: isoDaysFromToday(-16),
      updatedAt: isoDaysFromToday(-14),
    },
    {
      id: "dev-ttv-term3-draft",
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: "dev-ay-2026",
      termId: "dev-term-2026-3",
      name: "Term 3 Revision Draft v2",
      versionNumber: 2,
      status: "DRAFT",
      clonedFromId: "dev-ttv-term3-pub",
      notes: "Working draft accommodating robotics lab expansion.",
      publishedAt: null,
      publishedById: null,
      publishedByName: null,
      overrideReason: null,
      createdAt: isoDaysFromToday(-2),
      updatedAt: isoDaysFromToday(-1),
    },
  ];

  const pubEntries = [
    // Grade 8 North
    { id: "dev-tte-1", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-1", dayOfWeek: "MONDAY", periodId: "dev-ttp-1", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: true, notes: null },
    { id: "dev-tte-2", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-2", dayOfWeek: "MONDAY", periodId: "dev-ttp-2", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-sci", teacherId: "dev-tch-2", roomId: "dev-room-lab1", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-3", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-3", dayOfWeek: "MONDAY", periodId: "dev-ttp-3", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-eng", teacherId: "dev-tch-3", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-4", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-1", dayOfWeek: "TUESDAY", periodId: "dev-ttp-1", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-5", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-3", dayOfWeek: "WEDNESDAY", periodId: "dev-ttp-2", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-eng", teacherId: "dev-tch-3", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-6", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-1", dayOfWeek: "THURSDAY", periodId: "dev-ttp-1", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    // Double Science Lab Thursday P4-P5
    { id: "dev-tte-7a", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-2", dayOfWeek: "THURSDAY", periodId: "dev-ttp-4", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-sci", teacherId: "dev-tch-2", roomId: "dev-room-lab1", isDouble: true, doubleGroupId: "dev-dbl-1", lockedByAdmin: true, notes: "Double Lab Practical" },
    { id: "dev-tte-7b", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-2", dayOfWeek: "THURSDAY", periodId: "dev-ttp-5", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-sci", teacherId: "dev-tch-2", roomId: "dev-room-lab1", isDouble: true, doubleGroupId: "dev-dbl-1", lockedByAdmin: true, notes: "Double Lab Practical" },
    { id: "dev-tte-8", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-1", dayOfWeek: "FRIDAY", periodId: "dev-ttp-2", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-9", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-3", dayOfWeek: "FRIDAY", periodId: "dev-ttp-4", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", subjectId: "dev-sub-eng", teacherId: "dev-tch-3", roomId: "dev-room-8n", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },

    // Grade 7 East
    { id: "dev-tte-10", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-5", dayOfWeek: "MONDAY", periodId: "dev-ttp-1", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-sci", teacherId: "dev-tch-2", roomId: "dev-room-lab1", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-11", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-4", dayOfWeek: "MONDAY", periodId: "dev-ttp-2", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-7e", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-12", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-6", dayOfWeek: "MONDAY", periodId: "dev-ttp-4", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-kis", teacherId: "dev-tch-3", roomId: "dev-room-7e", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-13", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-6", dayOfWeek: "TUESDAY", periodId: "dev-ttp-2", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-kis", teacherId: "dev-tch-3", roomId: "dev-room-7e", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-14", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-4", dayOfWeek: "WEDNESDAY", periodId: "dev-ttp-1", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-7e", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-15", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-5", dayOfWeek: "WEDNESDAY", periodId: "dev-ttp-4", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-sci", teacherId: "dev-tch-2", roomId: "dev-room-lab1", isDouble: true, doubleGroupId: "dev-dbl-2", lockedByAdmin: false, notes: null },
    { id: "dev-tte-16", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-5", dayOfWeek: "WEDNESDAY", periodId: "dev-ttp-5", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-sci", teacherId: "dev-tch-2", roomId: "dev-room-lab1", isDouble: true, doubleGroupId: "dev-dbl-2", lockedByAdmin: false, notes: null },
    { id: "dev-tte-17", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-4", dayOfWeek: "FRIDAY", periodId: "dev-ttp-1", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-math", teacherId: "dev-tch-1", roomId: "dev-room-7e", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
    { id: "dev-tte-18", versionId: "dev-ttv-term3-pub", allocationId: "dev-alloc-6", dayOfWeek: activeWeekday, periodId: "dev-ttp-6", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", subjectId: "dev-sub-kis", teacherId: "dev-tch-3", roomId: "dev-room-7e", isDouble: false, doubleGroupId: null, lockedByAdmin: false, notes: null },
  ];

  // Ensure no duplicate activeWeekday slot collision on pubEntries
  const seenKeys = new Set();
  const dedupedPubEntries = [];
  for (const e of pubEntries) {
    const k = `${e.dayOfWeek}:${e.periodId}:${e.streamId}`;
    if (!seenKeys.has(k)) {
      seenKeys.add(k);
      dedupedPubEntries.push({ ...e, schoolId: DEV_MOCK_SCHOOL_ID });
    }
  }

  // Clone into draft minus last 2 entries so draft has unplaced slots ready to practice
  const draftEntries = dedupedPubEntries
    .slice(0, Math.max(0, dedupedPubEntries.length - 2))
    .map((e, idx) => ({
      ...e,
      id: `dev-tte-draft-${idx + 1}`,
      versionId: "dev-ttv-term3-draft",
      doubleGroupId: e.doubleGroupId ? `${e.doubleGroupId}-draft` : null,
    }));

  const substitutions = [];

  const changeLogs = [
    {
      id: "dev-ttlog-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId: "dev-ttv-term3-pub",
      versionName: "Term 3 Master Schedule",
      entryId: null,
      action: "PUBLISHED",
      reason: "Initial Term 3 rollout approved by Principal.",
      oldValue: null,
      newValue: { status: "PUBLISHED" },
      changedById: "dev-user-admin-001",
      changedByName: "Grace Wanjiru",
      changedAt: isoDaysFromToday(-14),
    },
    {
      id: "dev-ttlog-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId: "dev-ttv-term3-pub",
      versionName: "Term 3 Master Schedule",
      entryId: "dev-tte-7a",
      action: "LOCKED",
      reason: "Science Lab 1 double practical anchored before breaks.",
      oldValue: { lockedByAdmin: false },
      newValue: { lockedByAdmin: true },
      changedById: "dev-user-admin-001",
      changedByName: "Grace Wanjiru",
      changedAt: isoMinutesAgo(260),
    },
  ];

  return {
    settings,
    periods,
    rooms,
    subjects,
    teacherSubjects,
    allocations,
    availabilities,
    versions,
    entries: [...dedupedPubEntries, ...draftEntries],
    substitutions,
    changeLogs,
  };
}

function getTimetableStore() {
  const store = readStore();
  if (!store.timetable) {
    store.timetable = buildInitialTimetableState(store);
    saveStore(store);
  }
  return { store, tt: store.timetable };
}

function getStreamsFromStore(store) {
  const result = [];
  for (const cls of store.classes || []) {
    for (const s of cls.streams || []) {
      result.push({
        id: s.id,
        name: s.name,
        classLevelId: cls.id,
        className: cls.name,
        label: `${cls.name} · ${s.name}`,
      });
    }
  }
  return result;
}

function getTeachersFromStore(store) {
  return (store.users || [])
    .filter((u) => u.role === "TEACHER" && u.schoolId === DEV_MOCK_SCHOOL_ID)
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      employeeNumber: u.profile?.employeeNo || "TSC",
      email: u.email,
      phone: u.phone,
    }));
}

function enrichEntry(entry, { store, tt }) {
  const period = tt.periods.find((p) => p.id === entry.periodId);
  const stream = getStreamsFromStore(store).find((s) => s.id === entry.streamId);
  const subject = tt.subjects.find((s) => s.id === entry.subjectId);
  const teacher = getTeachersFromStore(store).find((t) => t.id === entry.teacherId);
  const room = tt.rooms.find((r) => r.id === entry.roomId);

  return {
    ...entry,
    periodName: period?.name || "Period",
    startTime: period?.startTime || "08:00:00",
    endTime: period?.endTime || "08:40:00",
    periodType: period?.type || "LESSON",
    sortOrder: period?.sortOrder ?? 0,
    className: stream?.className || "",
    streamName: stream?.name || "",
    streamLabel: stream?.label || "Class",
    subjectName: subject?.name || "Subject",
    subjectCode: subject?.code || "SUB",
    teacherName: teacher?.fullName || "Teacher",
    teacherEmail: teacher?.email || null,
    teacherPhone: teacher?.phone || null,
    roomName: room?.name || null,
    roomCode: room?.code || null,
    roomType: room?.type || null,
  };
}

function getDayLessonPeriods(periods, dayOfWeek) {
  const active = periods
    .filter((p) => p.isActive !== false)
    .sort((a, b) => (a.sortOrder - b.sortOrder) || a.startTime.localeCompare(b.startTime));
  const specific = active.filter((p) => p.dayOfWeek === dayOfWeek);
  return specific.length > 0 ? specific : active.filter((p) => !p.dayOfWeek);
}

function findNextConsecutiveLessonPeriod(periods, dayOfWeek, periodId) {
  const ordered = getDayLessonPeriods(periods, dayOfWeek);
  const idx = ordered.findIndex((p) => p.id === periodId);
  if (idx < 0 || idx + 1 >= ordered.length) return null;
  const next = ordered[idx + 1];
  return next.type === "LESSON" ? next : null;
}

function isPracticalSubject(name = "") {
  return PRACTICAL_SUBJECT_PATTERNS.some((p) => p.test(name));
}

function evaluateConflicts({
  candidate,
  versionId,
  termId,
  store,
  tt,
  ignoreEntryIds = [],
}) {
  const ignoreSet = new Set(ignoreEntryIds.filter(Boolean));
  const entries = tt.entries.filter(
    (e) => e.versionId === versionId && !ignoreSet.has(e.id),
  );
  const hardConflicts = [];
  const softWarnings = [];

  const period = tt.periods.find((p) => p.id === candidate.periodId);
  if (!period || period.isActive === false) {
    hardConflicts.push({
      code: "INVALID_PERIOD",
      message: "Selected period does not exist or is inactive.",
    });
    return {
      hasHardConflicts: true,
      hardConflicts,
      softWarnings,
      secondPeriod: null,
    };
  }
  if (period.type !== "LESSON") {
    hardConflicts.push({
      code: "NON_LESSON_PERIOD",
      message: `${period.name} is a ${period.type.toLowerCase()} slot and cannot hold a lesson.`,
    });
  }

  let secondPeriod = null;
  if (candidate.isDouble) {
    if (!tt.settings.allowDoublePeriods) {
      hardConflicts.push({
        code: "DOUBLE_PERIOD_DISABLED",
        message: "Double periods are disabled in school timetable settings.",
      });
    } else {
      secondPeriod = findNextConsecutiveLessonPeriod(
        tt.periods,
        candidate.dayOfWeek,
        candidate.periodId,
      );
      if (!secondPeriod) {
        hardConflicts.push({
          code: "DOUBLE_PERIOD_NO_CONSECUTIVE",
          message: `Cannot place a double lesson starting at ${period.name} because the next slot is missing or a break/lunch.`,
        });
      }
    }
  }

  const slotIds = [period.id, ...(secondPeriod ? [secondPeriod.id] : [])];
  const roomsById = new Map(tt.rooms.map((r) => [r.id, r]));

  for (const pid of slotIds) {
    const slotPeriod = tt.periods.find((p) => p.id === pid) || period;
    const streamClash = entries.find(
      (e) =>
        e.dayOfWeek === candidate.dayOfWeek &&
        e.periodId === pid &&
        e.streamId === candidate.streamId,
    );
    if (streamClash) {
      const enriched = enrichEntry(streamClash, { store, tt });
      hardConflicts.push({
        code: "STREAM_DOUBLE_BOOKED",
        message: `Class stream already has ${enriched.subjectName} during ${slotPeriod.name} on ${WEEKDAY_LABELS[candidate.dayOfWeek]}.`,
      });
    }

    const teacherClash = entries.find(
      (e) =>
        e.dayOfWeek === candidate.dayOfWeek &&
        e.periodId === pid &&
        e.teacherId === candidate.teacherId,
    );
    if (teacherClash) {
      const enriched = enrichEntry(teacherClash, { store, tt });
      hardConflicts.push({
        code: "TEACHER_DOUBLE_BOOKED",
        message: `Teacher is already teaching ${enriched.streamLabel} (${enriched.subjectName}) during ${slotPeriod.name} on ${WEEKDAY_LABELS[candidate.dayOfWeek]}.`,
      });
    }

    if (candidate.roomId) {
      const room = roomsById.get(candidate.roomId);
      if (!room || room.isActive === false) {
        hardConflicts.push({
          code: "ROOM_INACTIVE",
          message: "Selected room does not exist or is inactive.",
        });
      } else {
        const roomClash = entries.find(
          (e) =>
            e.dayOfWeek === candidate.dayOfWeek &&
            e.periodId === pid &&
            e.roomId === candidate.roomId,
        );
        if (roomClash) {
          const enriched = enrichEntry(roomClash, { store, tt });
          hardConflicts.push({
            code: "ROOM_DOUBLE_BOOKED",
            message: `${room.name} is already booked by ${enriched.streamLabel} during ${slotPeriod.name} on ${WEEKDAY_LABELS[candidate.dayOfWeek]}.`,
          });
        }

        // Co-curricular room clash
        const rName = room.name.toLowerCase();
        const rCode = (room.code || "").toLowerCase();
        const cocurrClash = (store.activitySessions || []).find((ses) => {
          const sesDay = getWeekdayFromIsoDate(ses.date);
          if (sesDay !== candidate.dayOfWeek) return false;
          const venue = (ses.venue || "").trim().toLowerCase();
          if (!venue || (venue !== rName && venue !== rCode)) return false;
          const sStart = normalizeTime(ses.startTime);
          const sEnd = normalizeTime(ses.endTime);
          return (
            sStart &&
            sEnd &&
            slotPeriod.startTime < sEnd &&
            slotPeriod.endTime > sStart
          );
        });
        if (cocurrClash) {
          const act = (store.activities || []).find(
            (a) => a.id === cocurrClash.activityId,
          );
          hardConflicts.push({
            code: "COCURRICULAR_ROOM_CONFLICT",
            message: `${room.name} is booked for ${act?.name || "Co-curricular session"} on ${WEEKDAY_LABELS[candidate.dayOfWeek]} (${String(cocurrClash.startTime).slice(0, 5)}–${String(cocurrClash.endTime).slice(0, 5)}).`,
          });
        }
      }
    }

    const avail = tt.availabilities.find(
      (a) =>
        a.teacherId === candidate.teacherId &&
        (!termId || a.termId === termId) &&
        a.dayOfWeek === candidate.dayOfWeek &&
        a.periodId === pid &&
        a.approvalStatus === "APPROVED",
    );
    if (avail?.availability === "UNAVAILABLE") {
      hardConflicts.push({
        code: "TEACHER_UNAVAILABLE",
        message: `Teacher is marked unavailable during ${slotPeriod.name} on ${WEEKDAY_LABELS[candidate.dayOfWeek]}${avail.reason ? ` (${avail.reason})` : ""}.`,
      });
    } else if (avail?.availability === "PREFERRED_OFF") {
      softWarnings.push({
        code: "TEACHER_PREFERRED_OFF",
        message: `Teacher prefers not to teach ${slotPeriod.name} on ${WEEKDAY_LABELS[candidate.dayOfWeek]}.`,
      });
    }
  }

  // Soft checks
  const dayPeriods = getDayLessonPeriods(tt.periods, candidate.dayOfWeek).filter(
    (p) => p.type === "LESSON",
  );
  const teacherDayPeriods = new Set(
    entries
      .filter(
        (e) =>
          e.teacherId === candidate.teacherId &&
          e.dayOfWeek === candidate.dayOfWeek,
      )
      .map((e) => e.periodId),
  );
  slotIds.forEach((id) => teacherDayPeriods.add(id));

  const maxDaily = Number(tt.settings.maxLessonsPerTeacherPerDay ?? 6);
  if (teacherDayPeriods.size > maxDaily) {
    softWarnings.push({
      code: "MAX_DAILY_LESSONS_EXCEEDED",
      message: `Teacher will have ${teacherDayPeriods.size} lessons on ${WEEKDAY_LABELS[candidate.dayOfWeek]} (limit ${maxDaily}).`,
    });
  }

  const maxConsec = Number(tt.settings.maxConsecutiveLessonsPerTeacher ?? 3);
  let streak = 0;
  let longest = 0;
  for (const p of dayPeriods) {
    if (teacherDayPeriods.has(p.id)) {
      streak += 1;
      longest = Math.max(longest, streak);
    } else {
      streak = 0;
    }
  }
  if (longest > maxConsec) {
    softWarnings.push({
      code: "MAX_CONSECUTIVE_EXCEEDED",
      message: `Teacher reaches ${longest} consecutive lessons on ${WEEKDAY_LABELS[candidate.dayOfWeek]} (guideline ${maxConsec}).`,
    });
  }

  const subject = tt.subjects.find((s) => s.id === candidate.subjectId);
  const alloc = tt.allocations.find(
    (a) =>
      (!termId || a.termId === termId) &&
      a.streamId === candidate.streamId &&
      a.subjectId === candidate.subjectId,
  );
  const room = candidate.roomId ? roomsById.get(candidate.roomId) : null;
  if (room && alloc?.preferredRoomType && room.type !== alloc.preferredRoomType) {
    softWarnings.push({
      code: "PREFERRED_ROOM_TYPE_MISMATCH",
      message: `Allocation prefers a ${alloc.preferredRoomType} room, but ${room.name} is ${room.type}.`,
    });
  } else if (
    room &&
    tt.settings.requireLabForPractical &&
    isPracticalSubject(subject?.name) &&
    room.type !== "LAB" &&
    room.type !== "ICT"
  ) {
    softWarnings.push({
      code: "PRACTICAL_IN_NON_LAB",
      message: `${subject?.name} is practical-oriented; consider scheduling in a Lab or ICT room.`,
    });
  }

  const sameSubjectCount = entries.filter(
    (e) =>
      e.dayOfWeek === candidate.dayOfWeek &&
      e.streamId === candidate.streamId &&
      e.subjectId === candidate.subjectId,
  ).length;
  if (!candidate.isDouble && sameSubjectCount >= 1) {
    softWarnings.push({
      code: "SUBJECT_REPEATED_SAME_DAY",
      message: `${subject?.name || "Subject"} already appears on ${WEEKDAY_LABELS[candidate.dayOfWeek]} for this stream.`,
    });
  }

  return {
    hasHardConflicts: hardConflicts.length > 0,
    hardConflicts,
    softWarnings,
    secondPeriod,
  };
}

function validateVersionObject(version, store, tt) {
  const entries = tt.entries.filter((e) => e.versionId === version.id);
  const allocations = tt.allocations.filter((a) => a.termId === version.termId);
  const streamsMap = new Map(getStreamsFromStore(store).map((s) => [s.id, s]));
  const subjectsMap = new Map(tt.subjects.map((s) => [s.id, s]));
  const teachersMap = new Map(getTeachersFromStore(store).map((t) => [t.id, t]));

  const placedCounts = new Map();
  for (const e of entries) {
    const k = `${e.streamId}:${e.subjectId}`;
    placedCounts.set(k, (placedCounts.get(k) || 0) + 1);
  }

  const unplacedAllocations = [];
  for (const alloc of allocations) {
    const k = `${alloc.streamId}:${alloc.subjectId}`;
    const placedLessons = placedCounts.get(k) || 0;
    const requiredLessons = Number(alloc.lessonsPerWeek || 0);
    if (placedLessons < requiredLessons) {
      const stream = streamsMap.get(alloc.streamId);
      const subject = subjectsMap.get(alloc.subjectId);
      const teacher = teachersMap.get(alloc.teacherId);
      unplacedAllocations.push({
        allocationId: alloc.id,
        streamId: alloc.streamId,
        streamLabel: stream?.label || "Class",
        subjectId: alloc.subjectId,
        subjectName: subject?.name || "Subject",
        teacherId: alloc.teacherId,
        teacherName: teacher?.fullName || "Teacher",
        requiredLessons,
        placedLessons,
        remainingLessons: requiredLessons - placedLessons,
      });
    }
  }

  const hardConflicts = [];
  const softWarnings = [];
  const seenSoft = new Set();

  for (const e of entries) {
    const check = evaluateConflicts({
      candidate: { ...e, isDouble: false },
      versionId: version.id,
      termId: version.termId,
      store,
      tt,
      ignoreEntryIds: [e.id],
    });
    for (const c of check.hardConflicts) {
      hardConflicts.push({ entryId: e.id, ...c });
    }
    for (const w of check.softWarnings) {
      const key = `${w.code}:${e.dayOfWeek}:${e.teacherId}:${e.streamId}`;
      if (!seenSoft.has(key)) {
        seenSoft.add(key);
        softWarnings.push({ entryId: e.id, ...w });
      }
    }
  }

  return {
    totalEntries: entries.length,
    hardConflictCount: hardConflicts.length,
    softWarningCount: softWarnings.length,
    unplacedAllocationCount: unplacedAllocations.length,
    hardConflicts,
    softWarnings,
    unplacedAllocations,
    readyToPublish:
      hardConflicts.length === 0 && unplacedAllocations.length === 0,
    canPublishWithOverride: hardConflicts.length === 0,
  };
}

function resolveDefaultVersion(tt, termId = null, versionId = null) {
  if (versionId) {
    return tt.versions.find((v) => v.id === versionId) || null;
  }
  const matching = tt.versions.filter((v) => !termId || v.termId === termId);
  return (
    matching.find((v) => v.status === "PUBLISHED") ||
    matching.find((v) => v.status === "DRAFT") ||
    matching[0] ||
    null
  );
}

function createConflictError(message, details) {
  const error = new Error(message);
  error.status = 409;
  error.code = "TIMETABLE_CONFLICT";
  error.details = details;
  return error;
}

export const devMockTimetableApi = {
  getMeta({ actor } = {}) {
    const { store, tt } = getTimetableStore();
    const teachers = getTeachersFromStore(store);
    const teacherProfile =
      actor?.role === "TEACHER"
        ? teachers.find((t) => t.id === actor.id) || teachers[0] || null
        : null;

    return {
      settings: { ...tt.settings },
      periods: [...tt.periods].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime),
      ),
      rooms: [...tt.rooms],
      terms: [...(store.terms || [])],
      academicYears: [...(store.academicYears || [])],
      streams: getStreamsFromStore(store),
      subjects: [...tt.subjects],
      teachers,
      teacherSubjects: [...tt.teacherSubjects],
      teacherProfile,
    };
  },

  getSettings() {
    const { tt } = getTimetableStore();
    return { ...tt.settings };
  },

  updateSettings(payload) {
    const { store, tt } = getTimetableStore();
    tt.settings = {
      ...tt.settings,
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    return { ...tt.settings };
  },

  listPeriods() {
    const { tt } = getTimetableStore();
    return [...tt.periods].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime),
    );
  },

  createPeriod(payload) {
    const { store, tt } = getTimetableStore();
    const startTime = normalizeTime(payload.startTime);
    const endTime = normalizeTime(payload.endTime);
    if (!startTime || !endTime || endTime <= startTime) {
      throw new Error("End time must be strictly after start time.");
    }
    const created = {
      id: `dev-ttp-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      name: payload.name.trim(),
      startTime,
      endTime,
      type: payload.type || "LESSON",
      sortOrder: Number(payload.sortOrder || tt.periods.length + 1),
      dayOfWeek: payload.dayOfWeek || null,
      isActive: payload.isActive ?? true,
    };
    tt.periods.push(created);
    saveStore(store);
    return created;
  },

  updatePeriod(id, payload) {
    const { store, tt } = getTimetableStore();
    const idx = tt.periods.findIndex((p) => p.id === id);
    if (idx < 0) throw new Error("Period not found.");
    const next = {
      ...tt.periods[idx],
      ...payload,
      startTime: payload.startTime
        ? normalizeTime(payload.startTime)
        : tt.periods[idx].startTime,
      endTime: payload.endTime
        ? normalizeTime(payload.endTime)
        : tt.periods[idx].endTime,
    };
    if (next.endTime <= next.startTime) {
      throw new Error("End time must be strictly after start time.");
    }
    tt.periods[idx] = next;
    saveStore(store);
    return next;
  },

  deletePeriod(id) {
    const { store, tt } = getTimetableStore();
    if (tt.entries.some((e) => e.periodId === id)) {
      throw new Error("Cannot delete a period that is already used in scheduled lessons.");
    }
    tt.periods = tt.periods.filter((p) => p.id !== id);
    saveStore(store);
    return { deletedId: id };
  },

  listRooms() {
    const { tt } = getTimetableStore();
    return [...tt.rooms];
  },

  createRoom(payload) {
    const { store, tt } = getTimetableStore();
    const created = {
      id: `dev-room-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      name: payload.name.trim(),
      code: payload.code || null,
      type: payload.type || "CLASSROOM",
      capacity: payload.capacity ? Number(payload.capacity) : null,
      notes: payload.notes || null,
      isActive: payload.isActive ?? true,
    };
    tt.rooms.push(created);
    saveStore(store);
    return created;
  },

  updateRoom(id, payload) {
    const { store, tt } = getTimetableStore();
    const idx = tt.rooms.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error("Room not found.");
    tt.rooms[idx] = { ...tt.rooms[idx], ...payload };
    saveStore(store);
    return tt.rooms[idx];
  },

  deleteRoom(id) {
    const { store, tt } = getTimetableStore();
    tt.rooms = tt.rooms.filter((r) => r.id !== id);
    saveStore(store);
    return { deletedId: id };
  },

  listAllocations({ termId = null, streamId = null, teacherId = null, versionId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const streamsMap = new Map(getStreamsFromStore(store).map((s) => [s.id, s]));
    const subjectsMap = new Map(tt.subjects.map((s) => [s.id, s]));
    const teachersMap = new Map(getTeachersFromStore(store).map((t) => [t.id, t]));
    const termsMap = new Map((store.terms || []).map((t) => [t.id, t]));
    const targetVersion = resolveDefaultVersion(tt, termId, versionId);

    const counts = new Map();
    if (targetVersion) {
      for (const e of tt.entries.filter((item) => item.versionId === targetVersion.id)) {
        const key = `${e.streamId}:${e.subjectId}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }

    return tt.allocations
      .filter((a) => {
        if (termId && a.termId !== termId) return false;
        if (streamId && a.streamId !== streamId) return false;
        if (teacherId && a.teacherId !== teacherId) return false;
        return true;
      })
      .map((a) => {
        const stream = streamsMap.get(a.streamId);
        const subject = subjectsMap.get(a.subjectId);
        const teacher = teachersMap.get(a.teacherId);
        const term = termsMap.get(a.termId);
        const placedLessons = counts.get(`${a.streamId}:${a.subjectId}`) || 0;
        const requiredLessons = Number(a.lessonsPerWeek || 0);
        return {
          ...a,
          className: stream?.className || "",
          streamName: stream?.name || "",
          streamLabel: stream?.label || "Class",
          subjectName: subject?.name || "Subject",
          subjectCode: subject?.code || "SUB",
          teacherName: teacher?.fullName || "Teacher",
          termName: term?.name || "",
          placedLessons,
          remainingLessons: Math.max(0, requiredLessons - placedLessons),
          versionId: targetVersion?.id || null,
        };
      });
  },

  createAllocation(payload) {
    const { store, tt } = getTimetableStore();
    const stream = getStreamsFromStore(store).find((s) => s.id === payload.streamId);
    const existing = tt.allocations.find(
      (a) =>
        a.termId === payload.termId &&
        a.streamId === payload.streamId &&
        a.subjectId === payload.subjectId,
    );
    if (existing) {
      Object.assign(existing, {
        teacherId: payload.teacherId,
        lessonsPerWeek: Number(payload.lessonsPerWeek),
        requiresDouble: Boolean(payload.requiresDouble),
        preferredRoomType: payload.preferredRoomType || null,
        notes: payload.notes || null,
      });
      saveStore(store);
      return existing;
    }

    const created = {
      id: `dev-alloc-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: payload.academicYearId || "dev-ay-2026",
      termId: payload.termId,
      classLevelId: stream?.classLevelId || "dev-cls-g7",
      streamId: payload.streamId,
      subjectId: payload.subjectId,
      teacherId: payload.teacherId,
      lessonsPerWeek: Number(payload.lessonsPerWeek),
      requiresDouble: Boolean(payload.requiresDouble),
      preferredRoomType: payload.preferredRoomType || null,
      notes: payload.notes || null,
    };
    tt.allocations.push(created);
    saveStore(store);
    return created;
  },

  updateAllocation(id, payload) {
    const { store, tt } = getTimetableStore();
    const idx = tt.allocations.findIndex((a) => a.id === id);
    if (idx < 0) throw new Error("Allocation not found.");
    tt.allocations[idx] = { ...tt.allocations[idx], ...payload };
    saveStore(store);
    return tt.allocations[idx];
  },

  deleteAllocation(id) {
    const { store, tt } = getTimetableStore();
    tt.allocations = tt.allocations.filter((a) => a.id !== id);
    saveStore(store);
    return { deletedId: id };
  },

  copyAllocations({ sourceTermId, targetTermId, overwriteExisting = false }) {
    const { store, tt } = getTimetableStore();
    if (sourceTermId === targetTermId) {
      throw new Error("Source term and target term must be different.");
    }
    const source = tt.allocations.filter((a) => a.termId === sourceTermId);
    if (source.length === 0) {
      throw new Error("No allocations found in the source term.");
    }
    let createdCount = 0;
    let skippedCount = 0;
    for (const row of source) {
      const existing = tt.allocations.find(
        (a) =>
          a.termId === targetTermId &&
          a.streamId === row.streamId &&
          a.subjectId === row.subjectId,
      );
      if (existing && !overwriteExisting) {
        skippedCount += 1;
        continue;
      }
      if (existing && overwriteExisting) {
        Object.assign(existing, {
          teacherId: row.teacherId,
          lessonsPerWeek: row.lessonsPerWeek,
          requiresDouble: row.requiresDouble,
          preferredRoomType: row.preferredRoomType,
        });
        createdCount += 1;
      } else {
        tt.allocations.push({
          ...row,
          id: `dev-alloc-copy-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          termId: targetTermId,
        });
        createdCount += 1;
      }
    }
    saveStore(store);
    return { createdCount, skippedCount };
  },

  listAvailabilities({ actor, termId = null, teacherId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const teachersMap = new Map(getTeachersFromStore(store).map((t) => [t.id, t]));
    const periodsMap = new Map(tt.periods.map((p) => [p.id, p]));
    const isTeacher = actor?.role === "TEACHER";
    const scopedTeacherId = isTeacher ? actor.id : teacherId;

    const availabilities = tt.availabilities
      .filter((a) => {
        if (termId && a.termId !== termId) return false;
        if (scopedTeacherId && a.teacherId !== scopedTeacherId) return false;
        return true;
      })
      .map((a) => {
        const period = periodsMap.get(a.periodId);
        const teacher = teachersMap.get(a.teacherId);
        return {
          ...a,
          teacherName: teacher?.fullName || "Teacher",
          periodName: period?.name || "Period",
          startTime: period?.startTime || null,
          endTime: period?.endTime || null,
        };
      });

    const leaves = (store.attendanceV2?.staffLeaves || [])
      .filter((l) => l.status === "APPROVED" && (!scopedTeacherId || l.teacherId === scopedTeacherId))
      .map((l) => ({
        ...l,
        teacherName: teachersMap.get(l.teacherId)?.fullName || "Teacher",
      }));

    return { availabilities, approvedLeaves: leaves };
  },

  upsertAvailability(payload, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const isTeacherOnly = actor?.role === "TEACHER";
    const targetTeacherId = isTeacherOnly ? actor.id : payload.teacherId;
    const approvalStatus = isTeacherOnly ? "PENDING" : "APPROVED";

    const existing = tt.availabilities.find(
      (a) =>
        a.teacherId === targetTeacherId &&
        a.termId === payload.termId &&
        a.dayOfWeek === payload.dayOfWeek &&
        a.periodId === payload.periodId,
    );

    if (existing) {
      Object.assign(existing, {
        availability: payload.availability,
        reason: payload.reason ?? existing.reason,
        approvalStatus,
        reviewedAt: isTeacherOnly ? null : new Date().toISOString(),
      });
      saveStore(store);
      return existing;
    }

    const created = {
      id: `dev-tavail-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: targetTeacherId,
      termId: payload.termId,
      dayOfWeek: payload.dayOfWeek,
      periodId: payload.periodId,
      availability: payload.availability,
      reason: payload.reason || null,
      approvalStatus,
      reviewNote: null,
      requestedById: actor?.id || null,
      reviewedById: isTeacherOnly ? null : actor?.id || null,
      reviewedAt: isTeacherOnly ? null : new Date().toISOString(),
    };
    tt.availabilities.push(created);
    saveStore(store);
    return created;
  },

  reviewAvailability(id, payload, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const idx = tt.availabilities.findIndex((a) => a.id === id);
    if (idx < 0) throw new Error("Availability request not found.");
    tt.availabilities[idx] = {
      ...tt.availabilities[idx],
      approvalStatus: payload.approvalStatus,
      reviewNote: payload.reviewNote || null,
      reviewedById: actor?.id || "dev-user-admin-001",
      reviewedAt: new Date().toISOString(),
    };
    saveStore(store);
    return tt.availabilities[idx];
  },

  listVersions({ termId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const termsMap = new Map((store.terms || []).map((t) => [t.id, t.name]));
    return tt.versions
      .filter((v) => !termId || v.termId === termId)
      .map((v) => ({
        ...v,
        termName: termsMap.get(v.termId) || "",
        entryCount: tt.entries.filter((e) => e.versionId === v.id).length,
      }));
  },

  createVersion(payload, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const nextNum =
      tt.versions
        .filter((v) => v.termId === payload.termId)
        .reduce((max, v) => Math.max(max, Number(v.versionNumber || 0)), 0) + 1;
    const created = {
      id: `dev-ttv-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: payload.academicYearId || "dev-ay-2026",
      termId: payload.termId,
      name: payload.name.trim(),
      versionNumber: nextNum,
      status: "DRAFT",
      notes: payload.notes || null,
      publishedAt: null,
      publishedById: null,
      publishedByName: null,
      createdById: actor?.id || "dev-user-admin-001",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    tt.versions.unshift(created);
    saveStore(store);
    return created;
  },

  cloneVersion(versionId, payload = {}) {
    const { store, tt } = getTimetableStore();
    const source = tt.versions.find((v) => v.id === versionId);
    if (!source) throw new Error("Source timetable version not found.");
    const targetTermId = payload.targetTermId || source.termId;
    const nextNum =
      tt.versions
        .filter((v) => v.termId === targetTermId)
        .reduce((max, v) => Math.max(max, Number(v.versionNumber || 0)), 0) + 1;

    const cloned = {
      id: `dev-ttv-clone-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      academicYearId: source.academicYearId,
      termId: targetTermId,
      name: payload.name?.trim() || `${source.name} (Draft v${nextNum})`,
      versionNumber: nextNum,
      status: "DRAFT",
      clonedFromId: source.id,
      notes: payload.notes || source.notes || null,
      publishedAt: null,
      publishedById: null,
      publishedByName: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    tt.versions.unshift(cloned);

    const sourceEntries = tt.entries.filter((e) => e.versionId === source.id);
    const clonedEntries = sourceEntries.map((e, i) => ({
      ...e,
      id: `dev-tte-c-${Date.now()}-${i}`,
      versionId: cloned.id,
    }));
    tt.entries.push(...clonedEntries);
    saveStore(store);
    return { ...cloned, entryCount: clonedEntries.length };
  },

  archiveVersion(versionId, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    if (!version) throw new Error("Timetable version not found.");
    version.status = "ARCHIVED";
    version.updatedAt = new Date().toISOString();
    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      versionName: version.name,
      entryId: null,
      action: "ARCHIVED",
      reason: null,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: new Date().toISOString(),
    });
    saveStore(store);
    return version;
  },

  validateVersion(versionId) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    if (!version) throw new Error("Timetable version not found.");
    return {
      version,
      ...validateVersionObject(version, store, tt),
    };
  },

  publishVersion(versionId, payload = {}, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    if (!version) throw new Error("Timetable version not found.");
    const validation = validateVersionObject(version, store, tt);
    if (validation.hardConflictCount > 0) {
      throw createConflictError(
        `Cannot publish timetable while ${validation.hardConflictCount} hard conflict(s) remain.`,
        { hardConflicts: validation.hardConflicts },
      );
    }
    if (validation.unplacedAllocationCount > 0 && !payload.overrideReason?.trim()) {
      throw new Error(
        `${validation.unplacedAllocationCount} allocation(s) still have unplaced lessons. Provide an Admin override reason.`,
      );
    }

    const now = new Date().toISOString();
    for (const v of tt.versions) {
      if (v.termId === version.termId && v.status === "PUBLISHED") {
        v.status = "ARCHIVED";
        v.updatedAt = now;
      }
    }
    version.status = "PUBLISHED";
    version.publishedAt = now;
    version.publishedById = actor?.id || "dev-user-admin-001";
    version.publishedByName = actor?.fullName || "Grace Wanjiru";
    version.overrideReason = payload.overrideReason?.trim() || null;
    version.updatedAt = now;

    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId: version.id,
      versionName: version.name,
      entryId: null,
      action: "PUBLISHED",
      reason: payload.overrideReason?.trim() || null,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: now,
    });
    prependAuditActivity(store, {
      action: "TIMETABLE_PUBLISHED",
      entityType: "timetable_versions",
      entityId: version.id,
      activity: {
        category: "academics",
        categoryLabel: "Timetable",
        title: "Timetable published",
        description: `${version.name} published for Term`,
        href: "/timetable",
      },
    });
    saveStore(store);

    const uniqueTeachers = new Set(
      tt.entries.filter((e) => e.versionId === version.id).map((e) => e.teacherId),
    );
    return {
      version,
      validation,
      notificationsSent: payload.notifyTeachers === false ? 0 : uniqueTeachers.size,
    };
  },

  listEntries(versionId, { streamId = null, teacherId = null, roomId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    if (!version) throw new Error("Timetable version not found.");
    const entries = tt.entries
      .filter((e) => {
        if (e.versionId !== versionId) return false;
        if (streamId && e.streamId !== streamId) return false;
        if (teacherId && e.teacherId !== teacherId) return false;
        if (roomId && e.roomId !== roomId) return false;
        return true;
      })
      .map((e) => enrichEntry(e, { store, tt }));

    return {
      version,
      entries,
      validation: validateVersionObject(version, store, tt),
    };
  },

  checkPlacement(versionId, candidate) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    if (!version) throw new Error("Timetable version not found.");
    return evaluateConflicts({
      candidate,
      versionId,
      termId: version.termId,
      store,
      tt,
      ignoreEntryIds: candidate.ignoreEntryIds || [],
    });
  },

  createEntry(versionId, payload, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    if (!version) throw new Error("Timetable version not found.");
    if (version.status === "ARCHIVED") {
      throw new Error("Archived timetable versions are read-only.");
    }
    if (version.status === "PUBLISHED" && !payload.reason?.trim()) {
      throw new Error("A revision reason is required when modifying a published timetable.");
    }

    const check = evaluateConflicts({
      candidate: payload,
      versionId,
      termId: version.termId,
      store,
      tt,
    });
    if (check.hasHardConflicts) {
      throw createConflictError(
        check.hardConflicts.map((c) => c.message).join(" "),
        { hardConflicts: check.hardConflicts, softWarnings: check.softWarnings },
      );
    }

    const stream = getStreamsFromStore(store).find((s) => s.id === payload.streamId);
    const isDouble = Boolean(payload.isDouble && check.secondPeriod);
    const doubleGroupId = isDouble ? `dev-dbl-${Date.now()}` : null;
    const periodIds = isDouble
      ? [payload.periodId, check.secondPeriod.id]
      : [payload.periodId];

    const created = periodIds.map((periodId, i) => ({
      id: `dev-tte-${Date.now()}-${i}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      allocationId: payload.allocationId || null,
      dayOfWeek: payload.dayOfWeek,
      periodId,
      classLevelId: stream?.classLevelId || "dev-cls-g7",
      streamId: payload.streamId,
      subjectId: payload.subjectId,
      teacherId: payload.teacherId,
      roomId: payload.roomId || null,
      isDouble,
      doubleGroupId,
      lockedByAdmin: Boolean(payload.lockedByAdmin),
      notes: payload.notes || null,
    }));
    tt.entries.push(...created);

    const enriched = enrichEntry(created[0], { store, tt });
    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      versionName: version.name,
      entryId: created[0].id,
      action: "CREATED",
      reason: payload.reason || null,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: new Date().toISOString(),
    });
    saveStore(store);

    return {
      created: [enriched],
      softWarnings: check.softWarnings,
    };
  },

  updateEntry(versionId, entryId, payload, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    const entry = tt.entries.find(
      (e) => e.versionId === versionId && e.id === entryId,
    );
    if (!version || !entry) throw new Error("Timetable entry not found.");
    if (version.status === "ARCHIVED") {
      throw new Error("Archived timetable versions are read-only.");
    }
    if (entry.lockedByAdmin) {
      throw new Error("This lesson slot is locked by an Admin. Unlock it before editing.");
    }
    if (version.status === "PUBLISHED" && !payload.reason?.trim()) {
      throw new Error("A revision reason is required when modifying a published timetable.");
    }

    const nextCandidate = {
      dayOfWeek: payload.dayOfWeek ?? entry.dayOfWeek,
      periodId: payload.periodId ?? entry.periodId,
      streamId: entry.streamId,
      subjectId: payload.subjectId ?? entry.subjectId,
      teacherId: payload.teacherId ?? entry.teacherId,
      roomId: payload.roomId === undefined ? entry.roomId : payload.roomId,
      isDouble: false,
    };

    const check = evaluateConflicts({
      candidate: nextCandidate,
      versionId,
      termId: version.termId,
      store,
      tt,
      ignoreEntryIds: [entryId],
    });
    if (check.hasHardConflicts) {
      throw createConflictError(
        check.hardConflicts.map((c) => c.message).join(" "),
        { hardConflicts: check.hardConflicts, softWarnings: check.softWarnings },
      );
    }

    Object.assign(entry, {
      dayOfWeek: nextCandidate.dayOfWeek,
      periodId: nextCandidate.periodId,
      subjectId: nextCandidate.subjectId,
      teacherId: nextCandidate.teacherId,
      roomId: nextCandidate.roomId,
      notes: payload.notes === undefined ? entry.notes : payload.notes,
    });
    const moved =
      payload.dayOfWeek !== undefined || payload.periodId !== undefined;
    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      versionName: version.name,
      entryId,
      action: moved ? "MOVED" : "UPDATED",
      reason: payload.reason || null,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: new Date().toISOString(),
    });
    saveStore(store);

    return {
      entry: enrichEntry(entry, { store, tt }),
      softWarnings: check.softWarnings,
    };
  },

  swapEntries(versionId, { sourceEntryId, targetEntryId, reason = null }, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    const source = tt.entries.find((e) => e.versionId === versionId && e.id === sourceEntryId);
    const target = tt.entries.find((e) => e.versionId === versionId && e.id === targetEntryId);
    if (!version || !source || !target) {
      throw new Error("Source or target entry not found.");
    }
    if (source.lockedByAdmin || target.lockedByAdmin) {
      throw new Error("Locked slots cannot be swapped until unlocked by Admin.");
    }
    if (version.status === "PUBLISHED" && !reason?.trim()) {
      throw new Error("A revision reason is required when swapping lessons in a published timetable.");
    }

    const checkA = evaluateConflicts({
      candidate: { ...source, dayOfWeek: target.dayOfWeek, periodId: target.periodId, isDouble: false },
      versionId,
      termId: version.termId,
      store,
      tt,
      ignoreEntryIds: [source.id, target.id],
    });
    const checkB = evaluateConflicts({
      candidate: { ...target, dayOfWeek: source.dayOfWeek, periodId: source.periodId, isDouble: false },
      versionId,
      termId: version.termId,
      store,
      tt,
      ignoreEntryIds: [source.id, target.id],
    });
    const conflicts = [...checkA.hardConflicts, ...checkB.hardConflicts];
    if (conflicts.length > 0) {
      throw createConflictError(conflicts.map((c) => c.message).join(" "), {
        hardConflicts: conflicts,
      });
    }

    const tmpDay = source.dayOfWeek;
    const tmpPeriod = source.periodId;
    source.dayOfWeek = target.dayOfWeek;
    source.periodId = target.periodId;
    target.dayOfWeek = tmpDay;
    target.periodId = tmpPeriod;

    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      versionName: version.name,
      entryId: source.id,
      action: "SWAPPED",
      reason: reason || null,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: new Date().toISOString(),
    });
    saveStore(store);

    return {
      swapped: [source.id, target.id],
      softWarnings: [...checkA.softWarnings, ...checkB.softWarnings],
    };
  },

  lockEntry(versionId, entryId, { locked, reason = null }, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    const entry = tt.entries.find((e) => e.versionId === versionId && e.id === entryId);
    if (!version || !entry) throw new Error("Timetable entry not found.");
    entry.lockedByAdmin = Boolean(locked);
    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      versionName: version.name,
      entryId,
      action: locked ? "LOCKED" : "UNLOCKED",
      reason,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: new Date().toISOString(),
    });
    saveStore(store);
    return entry;
  },

  deleteEntry(versionId, entryId, { reason = null } = {}, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const version = tt.versions.find((v) => v.id === versionId);
    const entry = tt.entries.find((e) => e.versionId === versionId && e.id === entryId);
    if (!version || !entry) throw new Error("Timetable entry not found.");
    if (entry.lockedByAdmin) {
      throw new Error("This lesson slot is locked by an Admin. Unlock it before deleting.");
    }
    if (version.status === "PUBLISHED" && !reason?.trim()) {
      throw new Error("A revision reason is required when removing a lesson from a published timetable.");
    }
    if (entry.doubleGroupId) {
      tt.entries = tt.entries.filter(
        (e) =>
          !(
            e.versionId === versionId &&
            e.doubleGroupId === entry.doubleGroupId
          ),
      );
    } else {
      tt.entries = tt.entries.filter(
        (e) => !(e.versionId === versionId && e.id === entryId),
      );
    }
    tt.changeLogs.unshift({
      id: `dev-ttlog-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      versionId,
      versionName: version.name,
      entryId,
      action: "DELETED",
      reason: reason || null,
      changedByName: actor?.fullName || "Grace Wanjiru",
      changedAt: new Date().toISOString(),
    });
    saveStore(store);
    return { deletedId: entryId };
  },

  getEntityView(viewType, targetId, { termId = null, versionId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const version = resolveDefaultVersion(tt, termId, versionId);
    const periods = [...tt.periods].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime),
    );
    if (!version) {
      return {
        version: null,
        settings: { ...tt.settings },
        periods,
        entries: [],
        substitutions: [],
      };
    }

    const entries = tt.entries
      .filter((e) => {
        if (e.versionId !== version.id) return false;
        if (viewType === "class") return e.streamId === targetId;
        if (viewType === "teacher") return e.teacherId === targetId;
        if (viewType === "room") return e.roomId === targetId;
        return false;
      })
      .map((e) => enrichEntry(e, { store, tt }));

    const substitutions =
      viewType === "teacher"
        ? tt.substitutions
            .filter((s) => s.coverTeacherId === targetId && s.status === "ASSIGNED")
            .map((s) => {
              const entry = tt.entries.find((e) => e.id === s.timetableEntryId);
              const enriched = entry ? enrichEntry(entry, { store, tt }) : null;
              return {
                ...s,
                periodName: enriched?.periodName || "Period",
                startTime: enriched?.startTime || null,
                endTime: enriched?.endTime || null,
                subjectName: enriched?.subjectName || "Lesson",
                streamLabel: enriched?.streamLabel || "Class",
                roomName: enriched?.roomName || null,
              };
            })
        : [];

    return {
      version,
      settings: { ...tt.settings },
      periods,
      entries,
      substitutions,
    };
  },

  getMyTimetable({ actor, termId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const role = String(actor?.role || "ADMIN").toUpperCase();
    const teachers = getTeachersFromStore(store);
    const periods = [...tt.periods].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime),
    );

    if (role === "TEACHER") {
      const teacher = teachers.find((t) => t.id === actor.id) || teachers[0] || null;
      if (!teacher) {
        return {
          role: "TEACHER",
          teacher: null,
          version: null,
          settings: { ...tt.settings },
          periods,
          entries: [],
          substitutions: [],
        };
      }
      return {
        role: "TEACHER",
        teacher,
        ...this.getEntityView("teacher", teacher.id, { termId }),
      };
    }

    if (role === "STUDENT") {
      const student =
        (store.students || []).find((s) => s.userId === actor?.id) ||
        (store.students || [])[0];
      const streamId = student?.placement?.streamId || "dev-stream-8n";
      const streamLabel = student?.placement
        ? `${student.placement.className} · ${student.placement.streamName}`
        : "Grade 8 · North";
      const view = this.getEntityView("class", streamId, { termId });
      // Students only view PUBLISHED versions
      if (view.version && view.version.status !== "PUBLISHED") {
        view.entries = [];
        view.version = null;
      }
      return {
        role: "STUDENT",
        student: student ? { id: student.id, fullName: student.fullName } : null,
        stream: { id: streamId, label: streamLabel },
        ...view,
      };
    }

    const version = resolveDefaultVersion(tt, termId, null);
    return {
      role,
      version,
      settings: { ...tt.settings },
      periods,
      entries: version
        ? tt.entries
            .filter((e) => e.versionId === version.id)
            .map((e) => enrichEntry(e, { store, tt }))
        : [],
    };
  },

  getParentChildTimetable(studentId, { actor, termId = null } = {}) {
    const { store, tt } = getTimetableStore();
    if (actor?.role === "PARENT") {
      const parent = (store.parents || []).find((p) => p.userId === actor.id);
      if (parent && !parent.studentIds.includes(studentId)) {
        throw new Error("You can only view timetables for children linked to your account.");
      }
    }
    const student = (store.students || []).find((s) => s.id === studentId);
    if (!student) throw new Error("Student not found.");
    const streamId = student.placement?.streamId;
    if (!streamId) {
      return {
        student: { id: student.id, fullName: student.fullName },
        stream: null,
        version: null,
        settings: { ...tt.settings },
        periods: [...tt.periods],
        entries: [],
      };
    }

    const pubVersion = tt.versions.find(
      (v) => v.status === "PUBLISHED" && (!termId || v.termId === termId),
    );
    const entries = pubVersion
      ? tt.entries
          .filter((e) => e.versionId === pubVersion.id && e.streamId === streamId)
          .map((e) => enrichEntry(e, { store, tt }))
      : [];

    return {
      student: { id: student.id, fullName: student.fullName },
      stream: {
        id: streamId,
        label: `${student.placement.className} · ${student.placement.streamName}`,
      },
      version: pubVersion || null,
      settings: { ...tt.settings },
      periods: [...tt.periods].sort((a, b) => a.sortOrder - b.sortOrder),
      entries,
    };
  },

  listSubstitutions({ date = null, versionId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const targetDate = date || isoDaysFromToday(0);
    const weekday = getWeekdayFromIsoDate(targetDate);
    const version = resolveDefaultVersion(tt, null, versionId);
    const teachers = getTeachersFromStore(store);
    const teachersMap = new Map(teachers.map((t) => [t.id, t]));

    const absentTeacherMap = new Map();
    const staffRecords = store.attendanceV2?.staffAttendance || [];
    for (const r of staffRecords) {
      if (
        r.date === targetDate &&
        r.teacherId &&
        ["ABSENT", "ON_LEAVE"].includes(r.status)
      ) {
        absentTeacherMap.set(r.teacherId, r.note || r.status);
      }
    }
    const leaves = store.attendanceV2?.staffLeaves || [];
    for (const l of leaves) {
      if (
        l.status === "APPROVED" &&
        l.teacherId &&
        l.startDate <= targetDate &&
        l.endDate >= targetDate &&
        !absentTeacherMap.has(l.teacherId)
      ) {
        absentTeacherMap.set(l.teacherId, l.leaveType || "Approved Leave");
      }
    }

    if (!version || !weekday || weekday === "SUNDAY") {
      return {
        date: targetDate,
        dayOfWeek: weekday,
        versionId: version?.id || null,
        absentTeachers: [...absentTeacherMap.entries()].map(([id, reason]) => ({
          teacherId: id,
          teacherName: teachersMap.get(id)?.fullName || "Teacher",
          reason,
        })),
        affectedLessons: [],
      };
    }

    const versionEntries = tt.entries
      .filter((e) => e.versionId === version.id)
      .map((e) => enrichEntry(e, { store, tt }));

    const absentIds = [...absentTeacherMap.keys()];
    const existingForDate = tt.substitutions.filter((s) => s.date === targetDate);
    const subByEntry = new Map(existingForDate.map((s) => [s.timetableEntryId, s]));

    const affectedLessons = versionEntries
      .filter(
        (e) =>
          e.dayOfWeek === weekday &&
          (absentIds.includes(e.teacherId) || subByEntry.has(e.id)),
      )
      .map((entry) => {
        const sub = subByEntry.get(entry.id) || null;
        const candidates = teachers
          .filter((t) => {
            if (t.id === entry.teacherId || absentIds.includes(t.id)) return false;
            const busy = versionEntries.some(
              (other) =>
                other.dayOfWeek === weekday &&
                other.periodId === entry.periodId &&
                other.teacherId === t.id,
            );
            if (busy) return false;
            const unavail = tt.availabilities.some(
              (a) =>
                a.teacherId === t.id &&
                a.dayOfWeek === weekday &&
                a.periodId === entry.periodId &&
                a.approvalStatus === "APPROVED" &&
                a.availability === "UNAVAILABLE",
            );
            return !unavail;
          })
          .map((t) => {
            const qualified = tt.teacherSubjects.some(
              (ts) => ts.teacherId === t.id && ts.subjectId === entry.subjectId,
            );
            const coverCount = tt.substitutions.filter(
              (s) => s.coverTeacherId === t.id && s.status === "ASSIGNED",
            ).length;
            const dailyLessons = versionEntries.filter(
              (other) => other.dayOfWeek === weekday && other.teacherId === t.id,
            ).length;
            return {
              teacherId: t.id,
              teacherName: t.fullName,
              qualified,
              coverCount,
              dailyLessons,
            };
          })
          .sort(
            (a, b) =>
              Number(b.qualified) - Number(a.qualified) ||
              a.coverCount - b.coverCount ||
              a.dailyLessons - b.dailyLessons,
          );

        return {
          timetableEntryId: entry.id,
          dayOfWeek: entry.dayOfWeek,
          periodId: entry.periodId,
          periodName: entry.periodName,
          startTime: entry.startTime,
          endTime: entry.endTime,
          streamId: entry.streamId,
          streamLabel: entry.streamLabel,
          subjectId: entry.subjectId,
          subjectName: entry.subjectName,
          absentTeacherId: entry.teacherId,
          absentTeacherName: entry.teacherName,
          absenceReason: absentTeacherMap.get(entry.teacherId) || null,
          roomId: sub?.roomId || entry.roomId || null,
          roomName: entry.roomName || null,
          substitution: sub
            ? {
                ...sub,
                coverTeacherName: sub.coverTeacherId
                  ? teachersMap.get(sub.coverTeacherId)?.fullName || null
                  : null,
              }
            : null,
          suggestedCovers: candidates,
        };
      });

    return {
      date: targetDate,
      dayOfWeek: weekday,
      versionId: version.id,
      absentTeachers: absentIds.map((id) => ({
        teacherId: id,
        teacherName: teachersMap.get(id)?.fullName || "Teacher",
        reason: absentTeacherMap.get(id),
      })),
      affectedLessons,
    };
  },

  assignSubstitution(payload, { actor } = {}) {
    const { store, tt } = getTimetableStore();
    const entry = tt.entries.find((e) => e.id === payload.timetableEntryId);
    if (!entry) throw new Error("Timetable entry not found.");
    if (payload.status === "ASSIGNED" && !payload.coverTeacherId) {
      throw new Error("Select a cover teacher when assigning cover.");
    }
    if (payload.coverTeacherId) {
      const busy = tt.entries.find(
        (e) =>
          e.versionId === entry.versionId &&
          e.dayOfWeek === entry.dayOfWeek &&
          e.periodId === entry.periodId &&
          e.teacherId === payload.coverTeacherId,
      );
      if (busy) {
        throw createConflictError(
          "Selected cover teacher already has a scheduled lesson during this period.",
          {},
        );
      }
    }

    const existing = tt.substitutions.find(
      (s) =>
        s.date === payload.date &&
        s.timetableEntryId === payload.timetableEntryId,
    );
    const now = new Date().toISOString();
    if (existing) {
      Object.assign(existing, {
        coverTeacherId:
          payload.status === "NO_COVER_NEEDED"
            ? null
            : payload.coverTeacherId || null,
        status: payload.status,
        reason: payload.reason ?? existing.reason,
        assignedById: actor?.id || "dev-user-admin-001",
        notifiedAt: payload.status === "ASSIGNED" ? now : null,
        updatedAt: now,
      });
      saveStore(store);
      return existing;
    }

    const created = {
      id: `dev-ttsub-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      date: payload.date,
      timetableEntryId: payload.timetableEntryId,
      absentTeacherId: payload.absentTeacherId || entry.teacherId,
      coverTeacherId:
        payload.status === "NO_COVER_NEEDED"
          ? null
          : payload.coverTeacherId || null,
      roomId: payload.roomId ?? entry.roomId ?? null,
      status: payload.status,
      reason: payload.reason || null,
      assignedById: actor?.id || "dev-user-admin-001",
      notifiedAt: payload.status === "ASSIGNED" ? now : null,
      createdAt: now,
    };
    tt.substitutions.push(created);
    saveStore(store);
    return created;
  },

  listChangeLogs({ versionId = null } = {}) {
    const { tt } = getTimetableStore();
    return tt.changeLogs.filter((l) => !versionId || l.versionId === versionId);
  },

  getReports({ termId = null, versionId = null } = {}) {
    const { store, tt } = getTimetableStore();
    const version = resolveDefaultVersion(tt, termId, versionId);
    const teachers = getTeachersFromStore(store);
    const versionEntries = version
      ? tt.entries
          .filter((e) => e.versionId === version.id)
          .map((e) => enrichEntry(e, { store, tt }))
      : [];
    const validation = version
      ? validateVersionObject(version, store, tt)
      : null;

    const days = tt.settings.daysOfWeek || WEEKDAYS.slice(0, 5);
    const activeLessonPeriodsCount =
      tt.periods.filter((p) => !p.dayOfWeek && p.type === "LESSON" && p.isActive)
        .length * days.length;

    const teacherLoads = teachers.map((t) => {
      const mine = versionEntries.filter((e) => e.teacherId === t.id);
      const byDay = {};
      for (const day of days) {
        byDay[day] = mine.filter((e) => e.dayOfWeek === day).length;
      }
      return {
        teacherId: t.id,
        teacherName: t.fullName,
        employeeNumber: t.employeeNumber,
        weeklyLessons: mine.length,
        byDay,
        assignedCovers: tt.substitutions.filter(
          (s) => s.coverTeacherId === t.id && s.status === "ASSIGNED",
        ).length,
        absentLessonsRecorded: tt.substitutions.filter(
          (s) => s.absentTeacherId === t.id,
        ).length,
        exceedsMaxDaily: Object.values(byDay).some(
          (count) => count > Number(tt.settings.maxLessonsPerTeacherPerDay ?? 6),
        ),
      };
    });

    const roomUtilization = tt.rooms.map((r) => {
      const bookedSlots = versionEntries.filter((e) => e.roomId === r.id).length;
      return {
        roomId: r.id,
        name: r.name,
        type: r.type,
        capacity: r.capacity,
        bookedSlots,
        totalAvailableSlots: activeLessonPeriodsCount,
        utilizationPercent:
          activeLessonPeriodsCount > 0
            ? Math.round((bookedSlots / activeLessonPeriodsCount) * 1000) / 10
            : 0,
      };
    });

    return {
      version: version || null,
      summary: {
        totalScheduledLessons: versionEntries.length,
        hardConflictCount: validation?.hardConflictCount ?? 0,
        softWarningCount: validation?.softWarningCount ?? 0,
        unplacedAllocationCount: validation?.unplacedAllocationCount ?? 0,
        totalSubstitutions: tt.substitutions.length,
        assignedSubstitutions: tt.substitutions.filter(
          (s) => s.status === "ASSIGNED",
        ).length,
        pendingSubstitutions: tt.substitutions.filter(
          (s) => s.status === "PENDING",
        ).length,
      },
      teacherLoads,
      roomUtilization,
      unplacedAllocations: validation?.unplacedAllocations || [],
    };
  },

  exportVersionCsv(versionId, filters = {}) {
    const data = this.listEntries(versionId, filters);
    const header = [
      "Day",
      "Period",
      "Start Time",
      "End Time",
      "Class / Stream",
      "Subject",
      "Teacher",
      "Room",
      "Double Period",
      "Locked",
    ];
    const rows = data.entries.map((e) =>
      [
        WEEKDAY_LABELS[e.dayOfWeek] || e.dayOfWeek,
        e.periodName,
        String(e.startTime || "").slice(0, 5),
        String(e.endTime || "").slice(0, 5),
        e.streamLabel,
        e.subjectName,
        e.teacherName,
        e.roomName || "Unassigned",
        e.isDouble ? "Yes" : "No",
        e.lockedByAdmin ? "Locked" : "Unlocked",
      ]
        .map(sanitizeCsvCell)
        .join(","),
    );
    return [header.map(sanitizeCsvCell).join(","), ...rows].join("\n");
  },

  exportVersionHtml(versionId, filters = {}) {
    const { store, tt } = getTimetableStore();
    const data = this.listEntries(versionId, filters);
    const days = tt.settings.daysOfWeek || WEEKDAYS.slice(0, 5);
    const periods = [...tt.periods]
      .filter((p) => !p.dayOfWeek && p.isActive !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const rowsHtml = periods
      .map((p) => {
        if (p.type !== "LESSON") {
          return `<tr class="band"><td colspan="${days.length + 1}">${escapeHtml(p.name)} (${escapeHtml(p.startTime.slice(0, 5))}–${escapeHtml(p.endTime.slice(0, 5))})</td></tr>`;
        }
        const cells = days
          .map((d) => {
            const cellEntries = data.entries.filter(
              (e) => e.dayOfWeek === d && e.periodId === p.id,
            );
            const html = cellEntries
              .map(
                (e) =>
                  `<div class="slot"><strong>${escapeHtml(e.subjectName)}</strong><span>${escapeHtml(e.streamLabel)} · ${escapeHtml(e.teacherName)}${e.roomName ? ` · ${escapeHtml(e.roomName)}` : ""}</span></div>`,
              )
              .join("");
            return `<td>${html || '<span class="empty">—</span>'}</td>`;
          })
          .join("");
        return `<tr><th>${escapeHtml(p.name)}<br/><small>${escapeHtml(p.startTime.slice(0, 5))}–${escapeHtml(p.endTime.slice(0, 5))}</small></th>${cells}</tr>`;
      })
      .join("");

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(data.version.name)}</title>
<style>
  body { font-family: system-ui, sans-serif; color: #111827; padding: 24px; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  p { margin: 0 0 16px; color: #4b5563; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #d1d5db; padding: 8px; vertical-align: top; text-align: left; }
  thead th { background: #f3f4f6; font-weight: 600; }
  tr.band td { background: #f9fafb; text-align: center; font-weight: 600; color: #4b5563; }
  .slot { margin-bottom: 6px; }
  .slot strong { display: block; font-size: 12px; }
  .slot span { font-size: 11px; color: #4b5563; }
  .empty { color: #9ca3af; }
</style>
</head>
<body>
  <h1>${escapeHtml(store.school?.schoolName || "School SMIS")} — ${escapeHtml(data.version.name)}</h1>
  <p>Status: ${escapeHtml(data.version.status)}</p>
  <table>
    <thead><tr><th>Period</th>${days.map((d) => `<th>${escapeHtml(WEEKDAY_LABELS[d] || d)}</th>`).join("")}</tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
  },
};
