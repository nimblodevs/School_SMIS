import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { userHasModuleAccess, userHasPermission } from "../src/middlewares/roleMiddleware.js";
import {
  buildAttendanceSummaryPayload,
  normalizeAttendanceDate,
} from "../src/modules/attendance/attendance.service.js";
import {
  calculateAttendancePercentage,
  computeConsecutiveAbsences,
  computeSessionLockState,
  evaluateAttendanceAlerts,
  formatAttendanceCsv,
  isSchoolNonInstructionalDay,
  sanitizeNoteForActor,
} from "../src/modules/attendance/attendance.logic.js";
import {
  absenceRequestCreateSchema,
  correctionRequestSchema,
  openSessionSchema,
  staffAttendanceEntrySchema,
} from "../src/modules/attendance/attendance.validation.js";

describe("attendance API & domain logic", () => {
  it("requires authentication for attendance v2 endpoints", async () => {
    const app = createApp();
    const endpoints = [
      "/api/v1/attendance/recent",
      "/api/v1/attendance/sessions",
      "/api/v1/attendance/policy",
      "/api/v1/attendance/staff",
      "/api/v1/attendance/alerts",
      "/api/v1/reports/attendance",
      "/api/v1/parent/children/11111111-1111-4111-8111-111111111111/attendance",
    ];

    for (const endpoint of endpoints) {
      const response = await request(app).get(endpoint);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHORIZED");
    }
  });

  it("validates ISO date parameters for attendance queries", () => {
    expect(normalizeAttendanceDate("2026-11-21")).toBe("2026-11-21");
    expect(() => normalizeAttendanceDate("2026-02-30")).toThrow(
      "date must be a valid calendar date.",
    );
    expect(() => normalizeAttendanceDate("not-a-date")).toThrow(
      "date must be in YYYY-MM-DD format.",
    );
  });

  it("enforces ATTENDANCE module and granular v2 permissions across roles", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "ATTENDANCE")).toBe(true);
    expect(userHasModuleAccess({ role: "BRANCH_ADMIN" }, "ATTENDANCE")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "ATTENDANCE")).toBe(true);
    expect(userHasModuleAccess({ role: "TEACHER" }, "ATTENDANCE")).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["ATTENDANCE"] },
        "ATTENDANCE",
      ),
    ).toBe(true);
    expect(userHasModuleAccess({ role: "BURSAR" }, "ATTENDANCE")).toBe(false);
    expect(userHasModuleAccess({ role: "PARENT" }, "ATTENDANCE")).toBe(false);

    expect(userHasPermission({ role: "TEACHER" }, "attendance:read")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "attendance:create")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "attendance:approve")).toBe(false);
    expect(userHasPermission({ role: "TEACHER" }, "attendance:policy")).toBe(false);

    expect(userHasPermission({ role: "MANAGER" }, "attendance:approve")).toBe(true);
    expect(userHasPermission({ role: "MANAGER" }, "attendance:policy")).toBe(true);
    expect(userHasPermission({ role: "MANAGER" }, "attendance:staff")).toBe(true);
    expect(userHasPermission({ role: "MANAGER" }, "attendance:reports")).toBe(true);

    expect(
      userHasPermission(
        { role: "STAFF", modulePermissions: ["ATTENDANCE"] },
        "attendance:staff",
      ),
    ).toBe(true);
    expect(
      userHasPermission(
        { role: "STAFF", modulePermissions: ["ATTENDANCE"] },
        "attendance:approve",
      ),
    ).toBe(true);

    expect(userHasPermission({ role: "PARENT" }, "attendance:parent_read")).toBe(true);
    expect(userHasPermission({ role: "PARENT" }, "attendance:parent_request")).toBe(true);
    expect(userHasPermission({ role: "PARENT" }, "attendance:read")).toBe(false);
    expect(userHasPermission({ role: "STUDENT" }, "attendance:student_read")).toBe(true);
    expect(userHasPermission({ role: "BURSAR" }, "attendance:read")).toBe(false);
  });

  it("aggregates Present vs Absent counts and rates per stream and overall", () => {
    const result = buildAttendanceSummaryPayload({
      date: "2026-11-21",
      latestRecordedDate: "2026-11-21",
      activeEnrolledCount: 64,
      groups: [
        {
          streamId: "stream-1",
          className: "Grade 6",
          streamName: "East",
          branchId: "branch-1",
          branchName: "Main Campus",
          totalMarked: 32,
          presentCount: 30,
          absentCount: 2,
          lateCount: 0,
          excusedCount: 0,
        },
        {
          streamId: "stream-2",
          className: "Grade 7",
          streamName: "North",
          branchId: "branch-1",
          branchName: "Main Campus",
          totalMarked: 30,
          presentCount: 27,
          absentCount: 2,
          lateCount: 1,
          excusedCount: 0,
        },
      ],
    });

    expect(result.totals).toEqual({
      totalMarked: 62,
      presentCount: 57,
      absentCount: 4,
      lateCount: 1,
      excusedCount: 0,
      presentRate: 91.9,
      absentRate: 6.5,
    });
    expect(result.groups[0]).toMatchObject({
      label: "Grade 6 · East",
      presentCount: 30,
      absentCount: 2,
      presentRate: 93.8,
      absentRate: 6.3,
    });

    const empty = buildAttendanceSummaryPayload({
      date: "2026-11-21",
      groups: [],
      activeEnrolledCount: 18,
    });
    expect(empty.totals.totalMarked).toBe(0);
    expect(empty.totals.presentRate).toBe(0);
    expect(empty.activeEnrolledCount).toBe(18);
  });

  it("calculates attendance percentages cleanly with excused toggle", () => {
    expect(
      calculateAttendancePercentage({
        present: 16,
        late: 1,
        leftEarly: 1,
        excused: 2,
        absent: 2,
        excusedCountsAsPresent: true,
      }),
    ).toBe(90.9);

    expect(
      calculateAttendancePercentage({
        present: 16,
        late: 1,
        leftEarly: 1,
        excused: 2,
        absent: 2,
        excusedCountsAsPresent: false,
      }),
    ).toBe(90);
  });

  it("detects weekends, public holidays, school closures, and out-of-term days", () => {
    const terms = [{ startDate: "2026-09-01", endDate: "2026-11-27" }];
    const closures = [{ date: "2026-10-16", endDate: "2026-10-18", title: "Mid-Term Break", type: "BREAK" }];

    expect(isSchoolNonInstructionalDay({ dateIso: "2026-11-21", terms, closures }).nonInstructional).toBe(true); // Saturday
    expect(isSchoolNonInstructionalDay({ dateIso: "2026-10-10", terms, closures }).nonInstructional).toBe(true); // Mazingira Day / weekend
    expect(isSchoolNonInstructionalDay({ dateIso: "2026-10-16", terms, closures }).nonInstructional).toBe(true); // Mid-term break
    expect(isSchoolNonInstructionalDay({ dateIso: "2026-12-15", terms, closures }).nonInstructional).toBe(true); // Outside term
    expect(isSchoolNonInstructionalDay({ dateIso: "2026-11-23", terms, closures }).nonInstructional).toBe(false); // Monday in term
  });

  it("computes lock state from manual lock and policy lockAfterDays", () => {
    expect(
      computeSessionLockState({
        session: { status: "LOCKED", date: "2026-11-25" },
        policy: { lockAfterDays: 2 },
        referenceDate: "2026-11-25",
      }).isLocked,
    ).toBe(true);

    expect(
      computeSessionLockState({
        session: { status: "SUBMITTED", date: "2026-11-20" },
        policy: { lockAfterDays: 2 },
        referenceDate: "2026-11-25",
      }),
    ).toMatchObject({ isLocked: true, lockReason: "LOCK_WINDOW_EXPIRED" });

    expect(
      computeSessionLockState({
        session: { status: "SUBMITTED", date: "2026-11-24" },
        policy: { lockAfterDays: 2 },
        referenceDate: "2026-11-25",
      }).isLocked,
    ).toBe(false);
  });

  it("protects sensitive absence notes from non-privileged roles", () => {
    expect(
      sanitizeNoteForActor({
        note: "Hospital clinic visit",
        isSensitiveReason: true,
        actor: { role: "TEACHER" },
        isClassTeacher: true,
      }),
    ).toBeNull();

    expect(
      sanitizeNoteForActor({
        note: "Hospital clinic visit",
        isSensitiveReason: true,
        actor: { role: "ADMIN" },
      }),
    ).toBe("Hospital clinic visit");

    expect(
      sanitizeNoteForActor({
        note: "Hospital clinic visit",
        isSensitiveReason: true,
        actor: { role: "PARENT" },
        isOwnerParent: true,
      }),
    ).toBe("Hospital clinic visit");
  });

  it("evaluates unsubmitted sessions, consecutive absences, and chronic absence alerts", () => {
    const streak = computeConsecutiveAbsences([
      { date: "2026-11-18", status: "PRESENT" },
      { date: "2026-11-19", status: "ABSENT" },
      { date: "2026-11-20", status: "ABSENT" },
      { date: "2026-11-21", status: "ABSENT" },
    ]);
    expect(streak.currentStreak).toBe(3);

    const alerts = evaluateAttendanceAlerts({
      streams: [
        { id: "s1", label: "Grade 8 · North" },
        { id: "s2", label: "Grade 7 · East" },
      ],
      submittedOrLockedStreamIds: new Set(["s1"]),
      studentSummaries: [
        {
          studentId: "stu-1",
          studentName: "Kamau Wanjiku",
          streamId: "s1",
          currentAbsenceStreak: 3,
          totalMarked: 10,
          attendancePercent: 70,
        },
      ],
      policy: { consecutiveAbsenceAlert: 3, chronicAbsenceThreshold: 80 },
      dateIso: "2026-11-25",
    });

    expect(alerts.map((a) => a.type)).toEqual([
      "UNSUBMITTED_SESSION",
      "CONSECUTIVE_ABSENCE",
      "CHRONIC_ABSENCE",
    ]);
  });

  it("neutralizes formula injection when exporting CSV reports", () => {
    const csv = formatAttendanceCsv({
      headers: ["Student", "Rate"],
      rows: [["=cmd|' /C calc'!A0", "92%"]],
    });
    expect(csv).toContain("'=cmd|' /C calc'!A0");
  });

  it("validates v2 request schemas strictly", () => {
    expect(
      openSessionSchema.safeParse({
        streamId: "11111111-1111-4111-8111-111111111111",
        type: "LESSON",
      }).success,
    ).toBe(false); // missing timetableSlotId

    expect(
      correctionRequestSchema.safeParse({
        newStatus: "EXCUSED",
        reason: "Medical note provided later",
      }).success,
    ).toBe(true);

    expect(
      absenceRequestCreateSchema.safeParse({
        studentId: "11111111-1111-4111-8111-111111111111",
        fromDate: "2026-11-26",
        toDate: "2026-11-24",
        reasonId: "22222222-2222-4222-8222-222222222222",
      }).success,
    ).toBe(false); // toDate < fromDate

    expect(
      staffAttendanceEntrySchema.safeParse({
        teacherId: "11111111-1111-4111-8111-111111111111",
        staffId: "22222222-2222-4222-8222-222222222222",
        status: "PRESENT",
      }).success,
    ).toBe(false); // both teacherId and staffId set
  });
});
