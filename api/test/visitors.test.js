import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  buildVisitorReportsPayload,
  canViewFullIdNumber,
  formatBadgeNumber,
  formatIdNumberForActor,
  isExpiredExpectedVisit,
  isUnclosedPastEodVisit,
  maskIdNumber,
  normalizeIdNumber,
  verifyPickupAuthorization,
} from "../src/modules/visitors/visitors.logic.js";
import {
  addBlacklistSchema,
  createAuthorizedGuardianSchema,
  createPickupSchema,
  createVisitPurposeSchema,
  createVisitorSchema,
  denyVisitSchema,
  preRegisterVisitSchema,
  updateVisitorSettingsSchema,
  walkInVisitSchema,
} from "../src/modules/visitors/visitors.validation.js";
import { sendStudentPickupSms } from "../src/shared/sms.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";

describe("visitor management module", () => {
  it("requires authentication across all visitor endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/visitors/meta"),
      request(app).get("/api/v1/visitors"),
      request(app).post("/api/v1/visitors").send({}),
      request(app).get("/api/v1/visits"),
      request(app).get("/api/v1/visits/on-site"),
      request(app).post("/api/v1/visits/pre-register").send({}),
      request(app).post("/api/v1/visits/walk-in").send({}),
      request(app).post(`/api/v1/visits/${sampleId}/check-in`).send({}),
      request(app).post(`/api/v1/visits/${sampleId}/check-out`).send({}),
      request(app).post(`/api/v1/visits/${sampleId}/deny`).send({}),
      request(app).get("/api/v1/visit-purposes"),
      request(app).post("/api/v1/visit-purposes").send({}),
      request(app).get("/api/v1/blacklist"),
      request(app).post("/api/v1/blacklist").send({}),
      request(app).delete(`/api/v1/blacklist/${sampleId}`),
      request(app).get("/api/v1/pickups"),
      request(app).post("/api/v1/pickups").send({}),
      request(app).get(`/api/v1/students/${sampleId}/authorized-guardians`),
      request(app).get(`/api/v1/parent/children/${sampleId}/guardians`),
      request(app).get("/api/v1/visitors/settings"),
      request(app).get("/api/v1/reports/visitors"),
    ];

    const responses = await Promise.all(requests);
    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("enforces VISITORS module access and permissions (denying STUDENT and BURSAR)", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "VISITORS")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "VISITORS")).toBe(true);
    expect(userHasModuleAccess({ role: "BRANCH_ADMIN" }, "VISITORS")).toBe(
      true,
    );
    expect(userHasModuleAccess({ role: "TEACHER" }, "VISITORS")).toBe(true);
    expect(userHasModuleAccess({ role: "PARENT" }, "VISITORS")).toBe(true);
    expect(userHasModuleAccess({ role: "STUDENT" }, "VISITORS")).toBe(false);
    expect(userHasModuleAccess({ role: "BURSAR" }, "VISITORS")).toBe(false);

    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["VISITORS"] },
        "VISITORS",
      ),
    ).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["FEES"] },
        "VISITORS",
      ),
    ).toBe(false);

    expect(userHasPermission({ role: "MANAGER" }, "visitors:blacklist")).toBe(
      true,
    );
    expect(
      userHasPermission({ role: "MANAGER" }, "visitors:view_full_id"),
    ).toBe(true);
    expect(
      userHasPermission(
        { role: "STAFF", modulePermissions: ["VISITORS"] },
        "visitors:create",
      ),
    ).toBe(true);
    expect(
      userHasPermission(
        { role: "STAFF", modulePermissions: ["VISITORS"] },
        "visitors:blacklist",
      ),
    ).toBe(false);
    expect(
      userHasPermission({ role: "TEACHER" }, "visitors:pre_register"),
    ).toBe(true);
    expect(
      userHasPermission({ role: "TEACHER" }, "visitors:authorize_pickup"),
    ).toBe(true);
    expect(
      userHasPermission({ role: "TEACHER" }, "visitors:blacklist"),
    ).toBe(false);
    expect(
      userHasPermission({ role: "PARENT" }, "visitors:parent_guardians"),
    ).toBe(true);
    expect(userHasPermission({ role: "BURSAR" }, "visitors:read")).toBe(false);
    expect(userHasPermission({ role: "STUDENT" }, "visitors:read")).toBe(false);
  });

  it("masks ID numbers by default and reveals full ID numbers only to Admin and Manager", () => {
    expect(normalizeIdNumber("  id-3344 5566 ")).toBe("ID-3344 5566");
    expect(maskIdNumber("29481034")).toBe("****1034");
    expect(maskIdNumber("1234")).toBe("****");
    expect(canViewFullIdNumber({ role: "ADMIN" })).toBe(true);
    expect(canViewFullIdNumber({ role: "MANAGER" })).toBe(true);
    expect(canViewFullIdNumber({ role: "SUPER_ADMIN" })).toBe(true);
    expect(
      canViewFullIdNumber({ role: "STAFF", modulePermissions: ["VISITORS"] }),
    ).toBe(false);
    expect(canViewFullIdNumber({ role: "TEACHER" })).toBe(false);
    expect(canViewFullIdNumber({ role: "PARENT" })).toBe(false);

    const staffView = formatIdNumberForActor("29481034", {
      role: "STAFF",
      modulePermissions: ["VISITORS"],
    });
    expect(staffView).toEqual({
      idNumber: "****1034",
      maskedIdNumber: "****1034",
      idNumberMasked: true,
    });

    const managerView = formatIdNumberForActor("29481034", { role: "MANAGER" });
    expect(managerView).toEqual({
      idNumber: "29481034",
      maskedIdNumber: "****1034",
      idNumberMasked: false,
    });
  });

  it("formats badges, expires NO_SHOW pre-registrations, and flags unclosed EOD visits", () => {
    expect(formatBadgeNumber("vis", 42)).toBe("VIS-0042");

    const now = new Date("2026-11-24T15:30:00.000Z");
    expect(
      isExpiredExpectedVisit(
        { status: "EXPECTED", expectedAt: "2026-11-24T14:00:00.000Z" },
        now,
        60,
      ),
    ).toBe(true);
    expect(
      isExpiredExpectedVisit(
        { status: "EXPECTED", expectedAt: "2026-11-24T15:00:00.000Z" },
        now,
        60,
      ),
    ).toBe(false);

    expect(
      isUnclosedPastEodVisit(
        { status: "CHECKED_IN", checkInAt: "2026-11-24T08:30:00.000Z" },
        new Date("2026-11-24T18:15:00.000Z"),
        18,
      ),
    ).toBe(true);
    expect(
      isUnclosedPastEodVisit(
        { status: "CHECKED_IN", checkInAt: "2026-11-24T08:30:00.000Z" },
        new Date("2026-11-24T16:45:00.000Z"),
        18,
      ),
    ).toBe(false);
  });

  it("enforces pickup verification against an active AuthorizedGuardian or documented one-time authorization", () => {
    expect(
      verifyPickupAuthorization({
        verifiedAgainst: "AUTHORIZED_GUARDIAN",
        authorizedGuardian: { id: sampleId, isActive: true },
      }),
    ).toEqual({ valid: true });

    expect(
      verifyPickupAuthorization({
        verifiedAgainst: "AUTHORIZED_GUARDIAN",
        authorizedGuardian: { id: sampleId, isActive: false },
      }).valid,
    ).toBe(false);

    expect(
      verifyPickupAuthorization({
        verifiedAgainst: "ONE_TIME_AUTHORIZATION",
        parentContacted: false,
        oneTimeAuthNotes: "Called mother",
      }).valid,
    ).toBe(false);

    expect(
      verifyPickupAuthorization({
        verifiedAgainst: "ONE_TIME_AUTHORIZATION",
        parentContacted: true,
        oneTimeAuthNotes: "Parent confirmed uncle James collecting after clinic",
      }),
    ).toEqual({ valid: true });
  });

  it("validates visitor, pre-registration, walk-in, deny, blacklist, guardian, pickup, purpose, and settings schemas", () => {
    expect(
      createVisitorSchema.safeParse({
        fullName: "Grace Wanjiru",
        idType: "NATIONAL_ID",
        idNumber: "31204599",
        phone: "+254712345678",
        company: "Kenya Power",
      }).success,
    ).toBe(true);

    expect(
      preRegisterVisitSchema.safeParse({
        fullName: "Samuel Otieno",
        idType: "DL",
        idNumber: "DL-883920",
        phone: "+254712300111",
        purposeId: sampleId,
        hostStaffId: sampleId2,
        expectedAt: "2026-11-25T10:00:00.000Z",
      }).success,
    ).toBe(true);

    expect(
      walkInVisitSchema.safeParse({
        visitorId: sampleId,
        purposeId: sampleId2,
        vehiclePlate: "KDA 445B",
        itemsDeclared: "Toolbox",
      }).success,
    ).toBe(true);

    expect(denyVisitSchema.safeParse({ reason: "No" }).success).toBe(false);
    expect(
      denyVisitSchema.safeParse({ reason: "Unconfirmed appointment" }).success,
    ).toBe(true);

    expect(
      addBlacklistSchema.safeParse({
        visitorId: sampleId,
        reason: "Unauthorized campus entry attempt",
      }).success,
    ).toBe(true);

    expect(
      createAuthorizedGuardianSchema.safeParse({
        fullName: "Beatrice Njeri",
        relationship: "Aunt",
        idNumber: "22334455",
        phone: "+254722998877",
      }).success,
    ).toBe(true);

    expect(
      createPickupSchema.safeParse({
        studentId: sampleId,
        reason: "APPOINTMENT",
        verifiedAgainst: "AUTHORIZED_GUARDIAN",
        authorizedGuardianId: sampleId2,
        markAttendanceLeftEarly: true,
      }).success,
    ).toBe(true);

    expect(
      createPickupSchema.safeParse({
        studentId: sampleId,
        reason: "SICK",
        verifiedAgainst: "ONE_TIME_AUTHORIZATION",
        pickedUpByName: "Uncle Peter",
        pickedUpByRelation: "Uncle",
        parentContacted: false,
        oneTimeAuthNotes: "Missing contact confirmation",
      }).success,
    ).toBe(false);

    expect(
      createVisitPurposeSchema.safeParse({
        name: "BOARD_MEETING",
        label: "Board Meeting",
      }).success,
    ).toBe(true);

    expect(
      updateVisitorSettingsSchema.safeParse({
        noShowWindowMinutes: 45,
        retentionDays: 180,
        eodFlagHour: 17,
        badgePrefix: "GATE",
      }).success,
    ).toBe(true);
  });

  it("aggregates visitor reports including purposes, peak hours, and masked frequent visitors", () => {
    const purposes = [
      { id: sampleId, name: "PARENT_VISIT", label: "Parent Visit" },
      { id: sampleId2, name: "CONTRACTOR", label: "Contractor" },
    ];
    const visits = [
      {
        id: "v1",
        visitorId: "vis-1",
        visitorName: "Alice Mwangi",
        visitorIdNumber: "28114455",
        visitorCompany: "Apex Electrics",
        visitorBlacklisted: false,
        purposeId: sampleId2,
        status: "CHECKED_OUT",
        checkInAt: "2026-11-24T09:10:00.000Z",
        checkOutAt: "2026-11-24T10:10:00.000Z",
      },
      {
        id: "v2",
        visitorId: "vis-1",
        visitorName: "Alice Mwangi",
        visitorIdNumber: "28114455",
        visitorCompany: "Apex Electrics",
        visitorBlacklisted: false,
        purposeId: sampleId2,
        status: "CHECKED_IN",
        checkInAt: "2026-11-24T09:40:00.000Z",
        checkOutAt: null,
        flaggedUnclosedAt: "2026-11-24T18:05:00.000Z",
      },
      {
        id: "v3",
        visitorId: "vis-2",
        visitorName: "David Ochieng",
        visitorIdNumber: "30998877",
        visitorCompany: null,
        visitorBlacklisted: false,
        purposeId: sampleId,
        status: "NO_SHOW",
        expectedAt: "2026-11-24T11:00:00.000Z",
      },
    ];

    const report = buildVisitorReportsPayload({
      visits,
      purposes,
      pickups: [{ id: "p1" }],
      actor: { role: "STAFF", modulePermissions: ["VISITORS"] },
      fromDate: "2026-11-01",
      toDate: "2026-11-24",
    });

    expect(report.summary).toMatchObject({
      totalVisits: 3,
      checkedInNow: 1,
      checkedOutCount: 1,
      noShowCount: 1,
      unclosedFlaggedCount: 1,
      uniqueVisitors: 2,
      averageDurationMinutes: 60,
      pickupCount: 1,
    });
    expect(report.peakHour).toEqual({ hour: 9, label: "09:00", count: 2 });
    expect(report.byPurpose[0]).toMatchObject({
      purposeName: "CONTRACTOR",
      count: 2,
    });
    expect(report.frequentVisitors[0]).toMatchObject({
      visitorId: "vis-1",
      visitCount: 2,
      idNumber: "****4455",
      idNumberMasked: true,
    });
  });

  it("dispatches pickup SMS safely via stub in test environment", async () => {
    const res = await sendStudentPickupSms({
      to: "+254712000111",
      parentName: "Mary Wanjiku",
      studentName: "Kamau Wanjiku",
      pickedUpByName: "Peter Kamau",
      pickedUpByRelation: "Father",
      reason: "APPOINTMENT",
      releasedAt: "2026-11-24T11:15:00.000Z",
    });
    expect(res.channel).toBe("SMS_STUB");
    expect(res.skipped).toBe(true);
    expect(res.to).toBe("+254712000111");
  });
});
