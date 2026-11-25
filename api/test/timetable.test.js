import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  buildPrintableTimetableHtml,
  evaluatePlacementConflicts,
  formatTimetableCsv,
  rankCoverCandidates,
  sanitizeCsvCell,
  validateTimetableVersion,
} from "../src/modules/timetable/timetable.logic.js";
import {
  assignSubstitutionSchema,
  createAllocationSchema,
  createPeriodSchema,
  createRoomSchema,
  publishVersionSchema,
} from "../src/modules/timetable/timetable.validation.js";

const SAMPLE_PERIODS = [
  { id: "p1", name: "Period 1", startTime: "08:00:00", endTime: "08:40:00", type: "LESSON", sortOrder: 1, isActive: true },
  { id: "p2", name: "Period 2", startTime: "08:40:00", endTime: "09:20:00", type: "LESSON", sortOrder: 2, isActive: true },
  { id: "p3", name: "Period 3", startTime: "09:20:00", endTime: "10:00:00", type: "LESSON", sortOrder: 3, isActive: true },
  { id: "brk", name: "Break", startTime: "10:00:00", endTime: "10:30:00", type: "BREAK", sortOrder: 4, isActive: true },
  { id: "p4", name: "Period 4", startTime: "10:30:00", endTime: "11:10:00", type: "LESSON", sortOrder: 5, isActive: true },
  { id: "p5", name: "Period 5", startTime: "11:10:00", endTime: "11:50:00", type: "LESSON", sortOrder: 6, isActive: true },
];

const SAMPLE_ROOMS = [
  { id: "r1", name: "Room 7A", code: "7A", type: "CLASSROOM", capacity: 40, isActive: true },
  { id: "r2", name: "Chemistry Lab", code: "CHEM-LAB", type: "LAB", capacity: 32, isActive: true },
];

const SAMPLE_SUBJECTS = [
  { id: "sub-math", name: "Mathematics", code: "MATH" },
  { id: "sub-chem", name: "Chemistry", code: "CHEM" },
];

describe("timetable API & scheduling engine", () => {
  it("requires authentication on all timetable endpoints", async () => {
    const app = createApp();
    const getEndpoints = [
      "/api/v1/timetable/meta",
      "/api/v1/timetable/settings",
      "/api/v1/timetable/periods",
      "/api/v1/timetable/rooms",
      "/api/v1/timetable/allocations",
      "/api/v1/timetable/availability",
      "/api/v1/timetable/versions",
      "/api/v1/timetable/my-timetable",
      "/api/v1/timetable/substitutions",
      "/api/v1/reports/timetable",
      "/api/v1/parent/children/11111111-1111-4111-8111-111111111111/timetable",
    ];

    for (const endpoint of getEndpoints) {
      const response = await request(app).get(endpoint);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHORIZED");
    }
  });

  it("enforces TIMETABLE RBAC matrix across all roles and blocks BURSAR", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "TIMETABLE")).toBe(true);
    expect(userHasModuleAccess({ role: "BRANCH_ADMIN" }, "TIMETABLE")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "TIMETABLE")).toBe(true);
    expect(userHasModuleAccess({ role: "TEACHER" }, "TIMETABLE")).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["TIMETABLE"] },
        "TIMETABLE",
      ),
    ).toBe(true);

    expect(userHasModuleAccess({ role: "BURSAR" }, "TIMETABLE")).toBe(false);
    expect(userHasModuleAccess({ role: "PARENT" }, "TIMETABLE")).toBe(false);
    expect(userHasModuleAccess({ role: "STUDENT" }, "TIMETABLE")).toBe(false);

    expect(userHasPermission({ role: "TEACHER" }, "timetable:read")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "timetable:availability_self")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "timetable:publish")).toBe(false);
    expect(userHasPermission({ role: "STAFF", modulePermissions: ["TIMETABLE"] }, "timetable:publish")).toBe(true);
    expect(userHasPermission({ role: "STAFF", modulePermissions: ["TIMETABLE"] }, "timetable:substitutions")).toBe(true);
    expect(userHasPermission({ role: "STUDENT" }, "timetable:student_read")).toBe(true);
    expect(userHasPermission({ role: "PARENT" }, "timetable:parent_read")).toBe(true);
    expect(userHasPermission({ role: "BURSAR" }, "timetable:read")).toBe(false);
  });

  it("blocks hard conflicts: teacher double-booked, stream double-booked, room double-booked, co-curricular room conflict, unavailable teacher, and non-lesson period", () => {
    const existingEntries = [
      {
        id: "e1",
        dayOfWeek: "MONDAY",
        periodId: "p1",
        streamId: "stream-1",
        subjectId: "sub-math",
        teacherId: "teacher-1",
        roomId: "r1",
      },
    ];

    const doubleBooked = evaluatePlacementConflicts({
      candidate: {
        dayOfWeek: "MONDAY",
        periodId: "p1",
        streamId: "stream-2",
        subjectId: "sub-math",
        teacherId: "teacher-1",
        roomId: "r1",
      },
      entries: existingEntries,
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
    });
    expect(doubleBooked.hasHardConflicts).toBe(true);
    expect(doubleBooked.hardConflicts.map((c) => c.code)).toEqual(
      expect.arrayContaining(["TEACHER_DOUBLE_BOOKED", "ROOM_DOUBLE_BOOKED"]),
    );

    const streamConflict = evaluatePlacementConflicts({
      candidate: {
        dayOfWeek: "MONDAY",
        periodId: "p1",
        streamId: "stream-1",
        subjectId: "sub-chem",
        teacherId: "teacher-2",
        roomId: "r2",
      },
      entries: existingEntries,
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
    });
    expect(streamConflict.hardConflicts.map((c) => c.code)).toContain("STREAM_DOUBLE_BOOKED");

    const breakSlot = evaluatePlacementConflicts({
      candidate: {
        dayOfWeek: "MONDAY",
        periodId: "brk",
        streamId: "stream-1",
        subjectId: "sub-math",
        teacherId: "teacher-2",
      },
      entries: [],
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
    });
    expect(breakSlot.hardConflicts.map((c) => c.code)).toContain("NON_LESSON_PERIOD");

    const crossBreakDouble = evaluatePlacementConflicts({
      candidate: {
        dayOfWeek: "MONDAY",
        periodId: "p3",
        streamId: "stream-1",
        subjectId: "sub-chem",
        teacherId: "teacher-2",
        isDouble: true,
      },
      entries: [],
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
      settings: { allowDoublePeriods: true },
    });
    expect(crossBreakDouble.hardConflicts.map((c) => c.code)).toContain("DOUBLE_PERIOD_NO_CONSECUTIVE");

    const unavailableAndCocurricular = evaluatePlacementConflicts({
      candidate: {
        dayOfWeek: "TUESDAY",
        periodId: "p2",
        streamId: "stream-1",
        subjectId: "sub-chem",
        teacherId: "teacher-2",
        roomId: "r2",
      },
      entries: [],
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
      availabilities: [
        {
          teacherId: "teacher-2",
          dayOfWeek: "TUESDAY",
          periodId: "p2",
          availability: "UNAVAILABLE",
          approvalStatus: "APPROVED",
          reason: "Department meeting",
        },
      ],
      coCurricularSessions: [
        {
          id: "cs-1",
          date: "2026-11-24", // Tuesday
          startTime: "08:30:00",
          endTime: "09:30:00",
          venue: "Chemistry Lab",
          activityName: "Science Club",
        },
      ],
    });
    expect(unavailableAndCocurricular.hardConflicts.map((c) => c.code)).toEqual(
      expect.arrayContaining(["TEACHER_UNAVAILABLE", "COCURRICULAR_ROOM_CONFLICT"]),
    );
  });

  it("raises soft warnings without blocking for max consecutive lessons, preferred-off, practical room mismatch, and repeated subject", () => {
    const existingEntries = [
      { id: "e1", dayOfWeek: "WEDNESDAY", periodId: "p1", streamId: "s1", subjectId: "sub-math", teacherId: "t1", roomId: "r1" },
      { id: "e2", dayOfWeek: "WEDNESDAY", periodId: "p2", streamId: "s2", subjectId: "sub-math", teacherId: "t1", roomId: "r1" },
    ];

    const check = evaluatePlacementConflicts({
      candidate: {
        dayOfWeek: "WEDNESDAY",
        periodId: "p3",
        streamId: "s1",
        subjectId: "sub-math",
        teacherId: "t1",
        roomId: "r1",
      },
      entries: existingEntries,
      settings: { maxConsecutiveLessonsPerTeacher: 2, maxLessonsPerTeacherPerDay: 5 },
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
      allocations: [
        {
          id: "a1",
          streamId: "s1",
          subjectId: "sub-math",
          teacherId: "t1",
          lessonsPerWeek: 2,
          preferredRoomType: "LAB",
        },
      ],
      availabilities: [
        {
          teacherId: "t1",
          dayOfWeek: "WEDNESDAY",
          periodId: "p3",
          availability: "PREFERRED_OFF",
          approvalStatus: "APPROVED",
        },
      ],
    });

    expect(check.hasHardConflicts).toBe(false);
    expect(check.softWarnings.map((w) => w.code)).toEqual(
      expect.arrayContaining([
        "MAX_CONSECUTIVE_EXCEEDED",
        "SUBJECT_REPEATED_SAME_DAY",
        "PREFERRED_ROOM_TYPE_MISMATCH",
        "TEACHER_PREFERRED_OFF",
      ]),
    );
  });

  it("validates timetable completeness against term subject allocations", () => {
    const report = validateTimetableVersion({
      entries: [
        { id: "e1", dayOfWeek: "MONDAY", periodId: "p1", streamId: "s1", subjectId: "sub-math", teacherId: "t1", roomId: "r1", isDouble: false },
      ],
      periods: SAMPLE_PERIODS,
      rooms: SAMPLE_ROOMS,
      subjects: SAMPLE_SUBJECTS,
      allocations: [
        { id: "a1", streamId: "s1", streamLabel: "Grade 7 · East", subjectId: "sub-math", subjectName: "Mathematics", teacherId: "t1", lessonsPerWeek: 2 },
      ],
    });

    expect(report.readyToPublish).toBe(false);
    expect(report.canPublishWithOverride).toBe(true);
    expect(report.unplacedAllocationCount).toBe(1);
    expect(report.unplacedAllocations[0]).toMatchObject({
      requiredLessons: 2,
      placedLessons: 1,
      remainingLessons: 1,
    });
  });

  it("ranks free cover teachers by subject qualification and fewest covers to date", () => {
    const candidates = rankCoverCandidates({
      entry: {
        id: "e1",
        dayOfWeek: "MONDAY",
        periodId: "p1",
        subjectId: "sub-chem",
        teacherId: "t-absent",
      },
      date: "2026-11-23",
      dayOfWeek: "MONDAY",
      entries: [
        { dayOfWeek: "MONDAY", periodId: "p1", teacherId: "t-busy" },
      ],
      substitutions: [
        { coverTeacherId: "t-qual-2", status: "ASSIGNED", date: "2026-11-18", periodId: "p2" },
        { coverTeacherId: "t-qual-2", status: "ASSIGNED", date: "2026-11-19", periodId: "p2" },
      ],
      teachers: [
        { id: "t-absent", fullName: "Absent Teacher" },
        { id: "t-busy", fullName: "Busy Teacher" },
        { id: "t-qual-2", fullName: "Senior Chem Teacher" },
        { id: "t-qual-1", fullName: "Fresh Chem Teacher" },
        { id: "t-other", fullName: "Other Subject Teacher" },
      ],
      teacherSubjects: [
        { teacherId: "t-qual-2", subjectId: "sub-chem" },
        { teacherId: "t-qual-1", subjectId: "sub-chem" },
      ],
      absentTeacherIds: ["t-absent"],
    });

    expect(candidates.map((c) => c.teacherId)).toEqual([
      "t-qual-1",
      "t-qual-2",
      "t-other",
    ]);
  });

  it("sanitizes CSV formula cells and HTML export entities", () => {
    expect(sanitizeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(sanitizeCsvCell("+SUM(A1)")).toBe("'+SUM(A1)");

    const csv = formatTimetableCsv([
      {
        dayOfWeek: "MONDAY",
        periodName: "Period 1",
        startTime: "08:00:00",
        endTime: "08:40:00",
        streamLabel: "Grade 7 · East",
        subjectName: "=InjectedSubject",
        teacherName: "Jane Doe",
        roomName: "Room 7E",
        isDouble: false,
        lockedByAdmin: true,
      },
    ]);
    expect(csv).toContain("'=InjectedSubject");

    const html = buildPrintableTimetableHtml({
      schoolName: "Greenfields <script>alert(1)</script>",
      title: "Term 1",
      periods: SAMPLE_PERIODS,
      entries: [],
    });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("validates timetable Zod schemas", () => {
    expect(() =>
      createPeriodSchema.parse({
        name: "Period 1",
        startTime: "09:00",
        endTime: "08:00",
        type: "LESSON",
        sortOrder: 1,
      }),
    ).toThrow();

    const validRoom = createRoomSchema.parse({
      name: "Lab 1",
      type: "LAB",
      capacity: 35,
    });
    expect(validRoom.name).toBe("Lab 1");

    const validAlloc = createAllocationSchema.parse({
      termId: "11111111-1111-4111-8111-111111111111",
      streamId: "22222222-2222-4222-8222-222222222222",
      subjectId: "33333333-3333-4333-8333-333333333333",
      teacherId: "44444444-4444-4444-8444-444444444444",
      lessonsPerWeek: 5,
      requiresDouble: true,
    });
    expect(validAlloc.lessonsPerWeek).toBe(5);

    expect(() =>
      assignSubstitutionSchema.parse({
        date: "not-a-date",
        timetableEntryId: "11111111-1111-4111-8111-111111111111",
      }),
    ).toThrow();

    expect(publishVersionSchema.parse({ notifyTeachers: false }).notifyTeachers).toBe(false);
  });
});
