import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  buildReportCardCocurricularSection,
  checkCapacity,
  detectMembershipClashes,
  detectSessionClashes,
  findStudentsWithoutActivity,
  isActiveEligibleStudent,
  summarizeAttendanceRecords,
} from "../src/modules/cocurricular/cocurricular.logic.js";
import {
  addActivityMemberSchema,
  addEventParticipantSchema,
  assignActivityStaffSchema,
  bulkAddActivityMembersSchema,
  createActivityAchievementSchema,
  createActivitySchema,
  createEventSchema,
  createSessionSchema,
  recordSessionAttendanceSchema,
} from "../src/modules/cocurricular/cocurricular.validation.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";

describe("co-curricular module", () => {
  it("requires authentication across all co-curricular endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/cocurricular/meta"),
      request(app).get("/api/v1/cocurricular/patron-dashboard"),
      request(app).get("/api/v1/activities"),
      request(app)
        .post("/api/v1/activities")
        .send({ name: "Chess Club", type: "CLUB" }),
      request(app).get(`/api/v1/activities/${sampleId}`),
      request(app).post(`/api/v1/activities/${sampleId}/staff`).send({}),
      request(app).post(`/api/v1/activities/${sampleId}/members`).send({}),
      request(app).post(`/api/v1/activities/${sampleId}/sessions`).send({}),
      request(app).get(`/api/v1/sessions/${sampleId}/attendance`),
      request(app).put(`/api/v1/sessions/${sampleId}/attendance`).send({}),
      request(app).post(`/api/v1/activities/${sampleId}/events`).send({}),
      request(app).post(`/api/v1/events/${sampleId}/participants`).send({}),
      request(app).get(`/api/v1/students/${sampleId}/activities`),
      request(app).get(`/api/v1/students/${sampleId}/achievements`),
      request(app).get("/api/v1/parent/children"),
      request(app).get(`/api/v1/parent/children/${sampleId}/activities`),
      request(app).get("/api/v1/reports/cocurricular"),
    ];

    const responses = await Promise.all(requests);
    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("enforces COCURRICULAR module access and role permissions (excluding BURSAR)", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "COCURRICULAR")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "COCURRICULAR")).toBe(true);
    expect(userHasModuleAccess({ role: "BRANCH_ADMIN" }, "COCURRICULAR")).toBe(
      true,
    );
    expect(userHasModuleAccess({ role: "TEACHER" }, "COCURRICULAR")).toBe(true);
    expect(userHasModuleAccess({ role: "STUDENT" }, "COCURRICULAR")).toBe(true);
    expect(userHasModuleAccess({ role: "PARENT" }, "COCURRICULAR")).toBe(true);
    expect(userHasModuleAccess({ role: "BURSAR" }, "COCURRICULAR")).toBe(false);

    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["COCURRICULAR"] },
        "COCURRICULAR",
      ),
    ).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["FEES"] },
        "COCURRICULAR",
      ),
    ).toBe(false);

    expect(userHasPermission({ role: "TEACHER" }, "cocurricular:read")).toBe(
      true,
    );
    expect(
      userHasPermission({ role: "TEACHER" }, "cocurricular:manage_assigned"),
    ).toBe(true);
    expect(
      userHasPermission({ role: "TEACHER" }, "cocurricular:create"),
    ).toBe(false);
    expect(
      userHasPermission({ role: "TEACHER" }, "cocurricular:delete"),
    ).toBe(false);
    expect(
      userHasPermission(
        { role: "STAFF", modulePermissions: ["COCURRICULAR"] },
        "cocurricular:create",
      ),
    ).toBe(true);
    expect(
      userHasPermission({ role: "BURSAR" }, "cocurricular:read"),
    ).toBe(false);
    expect(
      userHasPermission({ role: "PARENT" }, "cocurricular:update"),
    ).toBe(false);
    expect(
      userHasPermission({ role: "STUDENT" }, "cocurricular:update"),
    ).toBe(false);
  });

  it("validates activity, staff, member, session, attendance, event, participant, and achievement payloads", () => {
    expect(
      createActivitySchema.safeParse({
        name: "Robotics & Coding Club",
        type: "CLUB",
        maxMembers: "25",
        termIds: [sampleId],
      }).success,
    ).toBe(true);
    expect(
      createActivitySchema.safeParse({ name: "A", type: "CLUB" }).success,
    ).toBe(false);

    expect(
      assignActivityStaffSchema.safeParse({
        teacherId: sampleId,
        role: "PATRON",
      }).success,
    ).toBe(true);
    expect(
      assignActivityStaffSchema.safeParse({
        teacherId: sampleId,
        staffId: sampleId2,
        role: "COACH",
      }).success,
    ).toBe(false);
    expect(assignActivityStaffSchema.safeParse({ role: "COACH" }).success).toBe(
      false,
    );

    expect(
      addActivityMemberSchema.safeParse({
        studentId: sampleId,
        termId: sampleId2,
        role: "CAPTAIN",
      }).success,
    ).toBe(true);
    expect(
      bulkAddActivityMembersSchema.safeParse({
        termId: sampleId,
        classLevelId: sampleId2,
      }).success,
    ).toBe(true);
    expect(
      bulkAddActivityMembersSchema.safeParse({
        termId: sampleId,
      }).success,
    ).toBe(false);

    const parsedSession = createSessionSchema.parse({
      date: "2026-11-26",
      startTime: "16:00",
      endTime: "17:30",
      venue: "Main Pitch",
    });
    expect(parsedSession.startTime).toBe("16:00:00");
    expect(parsedSession.endTime).toBe("17:30:00");

    expect(
      createSessionSchema.safeParse({
        date: "2026-11-26",
        startTime: "17:30",
        endTime: "16:00",
        venue: "Main Pitch",
      }).success,
    ).toBe(false);

    expect(
      recordSessionAttendanceSchema.safeParse({
        records: [
          { studentId: sampleId, status: "PRESENT" },
          { studentId: sampleId, status: "ABSENT" },
        ],
      }).success,
    ).toBe(false);

    expect(
      createEventSchema.safeParse({
        title: "County Athletics Qualifiers",
        type: "COMPETITION",
        date: "2026-11-29",
        venue: "Nyayo Stadium",
        level: "COUNTY",
        notify: true,
      }).success,
    ).toBe(true);

    expect(
      addEventParticipantSchema.parse({
        studentId: sampleId,
        guardianConsent: true,
      }).guardianConsent,
    ).toBe(true);

    expect(
      createActivityAchievementSchema.safeParse({
        title: "Best Robotics Prototype",
        level: "NATIONAL",
        position: "1st Place",
        date: "2026-11-24",
        studentId: null,
      }).success,
    ).toBe(true);
  });

  it("enforces student eligibility, capacity checks, non-blocking clash warnings, report cards, and students-without-activity", () => {
    expect(
      isActiveEligibleStudent({
        id: "s1",
        isActive: true,
        lifecycleStatus: "ACTIVE",
        isSuspended: false,
      }),
    ).toBe(true);
    expect(
      isActiveEligibleStudent({
        id: "s2",
        isActive: true,
        lifecycleStatus: "WITHDRAWN",
        isSuspended: false,
      }),
    ).toBe(false);
    expect(
      isActiveEligibleStudent({
        id: "s3",
        isActive: true,
        lifecycleStatus: "GRADUATED",
        isSuspended: false,
      }),
    ).toBe(false);
    expect(
      isActiveEligibleStudent({
        id: "s4",
        isActive: true,
        lifecycleStatus: "ACTIVE",
        isSuspended: true,
      }),
    ).toBe(false);

    expect(
      checkCapacity({ maxMembers: 20, activeMemberCount: 19, additionalCount: 1 }),
    ).toMatchObject({ allowed: true, remaining: 1 });
    expect(
      checkCapacity({ maxMembers: 20, activeMemberCount: 19, additionalCount: 2 }),
    ).toMatchObject({ allowed: false, remaining: 1 });

    const sessionClashes = detectSessionClashes({
      targetSession: {
        id: "ses-1",
        activityId: "act-1",
        date: "2026-11-26",
        startTime: "16:00",
        endTime: "17:30",
      },
      candidateSessions: [
        {
          id: "ses-2",
          activityId: "act-2",
          activityName: "School Choir",
          date: "2026-11-26",
          startTime: "16:30",
          endTime: "18:00",
        },
      ],
      memberStudentIds: ["stu-1", "stu-2"],
      studentEnrollmentsByActivity: new Map([["act-2", ["stu-1"]]]),
      studentNamesById: new Map([["stu-1", "Kamau Wanjiku"]]),
    });
    expect(sessionClashes).toHaveLength(1);
    expect(sessionClashes[0].type).toBe("SESSION_CLASH");
    expect(sessionClashes[0].students).toEqual(["Kamau Wanjiku"]);

    const memberClashes = detectMembershipClashes({
      studentId: "stu-1",
      studentName: "Kamau Wanjiku",
      targetSessions: [
        {
          id: "ses-1",
          activityId: "act-1",
          date: "2026-11-26",
          startTime: "16:00",
          endTime: "17:00",
        },
      ],
      otherMemberSessions: [
        {
          id: "ses-2",
          activityId: "act-2",
          activityName: "Basketball",
          date: "2026-11-26",
          startTime: "16:30",
          endTime: "17:30",
        },
      ],
    });
    expect(memberClashes).toHaveLength(1);
    expect(memberClashes[0].message).toContain("Basketball");

    const attendanceSummary = summarizeAttendanceRecords([
      { status: "PRESENT" },
      { status: "PRESENT" },
      { status: "ABSENT" },
      { status: "EXCUSED" },
    ]);
    expect(attendanceSummary).toEqual({
      present: 2,
      absent: 1,
      excused: 1,
      total: 4,
      rate: 66.7,
    });

    const reportCard = buildReportCardCocurricularSection({
      memberships: [
        {
          activityId: "act-1",
          activityName: "Robotics Club",
          activityType: "CLUB",
          termName: "Term 3",
          role: "CAPTAIN",
          status: "ACTIVE",
          joinedAt: "2026-09-10",
        },
        {
          activityId: "act-2",
          activityName: "Drama",
          activityType: "ARTS",
          termName: "Term 2",
          role: "MEMBER",
          status: "WITHDRAWN",
          joinedAt: "2026-05-01",
        },
      ],
      achievements: [
        {
          id: "ach-1",
          title: "Best Programmer",
          level: "COUNTY",
          position: "1st Place",
          date: "2026-10-18",
          activityName: "Robotics Club",
          termName: "Term 3",
        },
      ],
      attendanceSummary,
    });
    expect(reportCard.sectionTitle).toBe(
      "Co-curricular participation & achievements",
    );
    expect(reportCard.participations).toHaveLength(1);
    expect(reportCard.achievements).toHaveLength(1);
    expect(reportCard.attendanceRate).toBe(66.7);

    const withoutActivity = findStudentsWithoutActivity({
      activeStudents: [
        {
          id: "stu-1",
          firstName: "Kamau",
          lastName: "Wanjiku",
          isActive: true,
          lifecycleStatus: "ACTIVE",
          isSuspended: false,
        },
        {
          id: "stu-2",
          firstName: "Amina",
          lastName: "Hassan",
          isActive: true,
          lifecycleStatus: "ACTIVE",
          isSuspended: false,
        },
        {
          id: "stu-3",
          firstName: "Graduated",
          lastName: "Alumni",
          isActive: true,
          lifecycleStatus: "GRADUATED",
          isSuspended: false,
        },
      ],
      activeMembershipStudentIds: new Set(["stu-1"]),
    });
    expect(withoutActivity).toHaveLength(1);
    expect(withoutActivity[0].id).toBe("stu-2");
  });
});
