import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { userHasModuleAccess, userHasPermission } from "../src/middlewares/roleMiddleware.js";
import {
  buildAttendanceSummaryPayload,
  normalizeAttendanceDate,
} from "../src/modules/attendance/attendance.service.js";

describe("attendance API", () => {
  it("requires authentication for recent attendance summary", async () => {
    const response = await request(createApp()).get("/api/v1/attendance/recent");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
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

  it("enforces ATTENDANCE module permissions across roles", () => {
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
    expect(
      userHasPermission({ role: "TEACHER" }, "attendance:read"),
    ).toBe(true);
    expect(
      userHasPermission({ role: "BURSAR" }, "attendance:read"),
    ).toBe(false);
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
});
