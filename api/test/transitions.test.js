import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  allocateStreams,
  assertTransitionAllowed,
  assertTwoPersonRule,
  buildTransitionReportSummary,
  canRollbackPromotionRun,
  evaluatePromotionProposal,
  formatCertificateNo,
  formatTransferLetterNo,
} from "../src/modules/transitions/transitions.logic.js";
import {
  allocateStreamsSchema,
  approveTransferInSchema,
  completeTransferOutSchema,
  createPromotionRunSchema,
  createSuspensionSchema,
  createTransferInSchema,
  expelSchema,
  individualGraduateSchema,
  overrideRunItemSchema,
  promotionRuleSchema,
  readmitSchema,
  reinstateSchema,
  reverseStatusSchema,
  rollbackRunSchema,
  startTransferOutSchema,
  transitionSettingsSchema,
  updateClearanceItemSchema,
  waiveClearanceSchema,
  withdrawSchema,
} from "../src/modules/transitions/transitions.validation.js";
import { sendStudentTransitionSms } from "../src/shared/sms.js";
import { sendStudentTransitionNoticeEmail } from "../src/shared/email.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";
const sampleId3 = "33333333-3333-4333-8333-333333333333";

describe("student transitions module", () => {
  it("requires authentication across all student transition endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/transitions/meta"),
      request(app).patch("/api/v1/transitions/settings").send({}),
      request(app).post("/api/v1/transitions/suspensions/sync").send({}),
      request(app).get("/api/v1/promotion-rules"),
      request(app).put("/api/v1/promotion-rules").send({}),
      request(app).delete(`/api/v1/promotion-rules/${sampleId}`),
      request(app).get("/api/v1/promotion-runs"),
      request(app).post("/api/v1/promotion-runs").send({}),
      request(app).get(`/api/v1/promotion-runs/${sampleId}`),
      request(app).get(`/api/v1/promotion-runs/${sampleId}/preview`),
      request(app)
        .patch(`/api/v1/promotion-runs/${sampleId}/items/${sampleId2}`)
        .send({}),
      request(app).post(`/api/v1/promotion-runs/${sampleId}/streams`).send({}),
      request(app).post(`/api/v1/promotion-runs/${sampleId}/approve`).send({}),
      request(app).post(`/api/v1/promotion-runs/${sampleId}/execute`).send({}),
      request(app).post(`/api/v1/promotion-runs/${sampleId}/rollback`).send({}),
      request(app).get(`/api/v1/students/${sampleId}/status-history`),
      request(app).post(`/api/v1/students/${sampleId}/suspensions`).send({}),
      request(app)
        .post(`/api/v1/students/${sampleId}/suspensions/end`)
        .send({}),
      request(app).post(`/api/v1/students/${sampleId}/reinstate`).send({}),
      request(app).post(`/api/v1/students/${sampleId}/withdraw`).send({}),
      request(app).post(`/api/v1/students/${sampleId}/expel`).send({}),
      request(app).post(`/api/v1/students/${sampleId}/transfer-out`).send({}),
      request(app)
        .post(`/api/v1/students/${sampleId}/transfer-out/approve`)
        .send({}),
      request(app)
        .post(`/api/v1/students/${sampleId}/transfer-out/complete`)
        .send({}),
      request(app)
        .patch(`/api/v1/students/${sampleId}/exit-clearance`)
        .send({}),
      request(app)
        .post(`/api/v1/students/${sampleId}/exit-clearance/waive`)
        .send({}),
      request(app).post(`/api/v1/students/${sampleId}/graduate`).send({}),
      request(app).post(`/api/v1/students/${sampleId}/readmit`).send({}),
      request(app).post(`/api/v1/students/${sampleId}/reverse-status`).send({}),
      request(app).get("/api/v1/transfers-out"),
      request(app).get("/api/v1/exit-clearances"),
      request(app).get("/api/v1/graduations"),
      request(app).get("/api/v1/transfers-in"),
      request(app).post("/api/v1/transfers-in").send({}),
      request(app).post(`/api/v1/transfers-in/${sampleId}/approve`).send({}),
      request(app).get("/api/v1/reports/transitions"),
      request(app).get("/api/v1/parent/transitions"),
    ];

    const responses = await Promise.all(requests);
    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("enforces STUDENT_TRANSITIONS RBAC matrix across roles and STAFF module permissions", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "STUDENT_TRANSITIONS")).toBe(
      true,
    );
    expect(userHasModuleAccess({ role: "MANAGER" }, "STUDENT_TRANSITIONS")).toBe(
      true,
    );
    expect(
      userHasModuleAccess({ role: "BRANCH_ADMIN" }, "STUDENT_TRANSITIONS"),
    ).toBe(true);
    expect(userHasModuleAccess({ role: "TEACHER" }, "STUDENT_TRANSITIONS")).toBe(
      true,
    );
    expect(userHasModuleAccess({ role: "BURSAR" }, "STUDENT_TRANSITIONS")).toBe(
      true,
    );
    expect(userHasModuleAccess({ role: "PARENT" }, "STUDENT_TRANSITIONS")).toBe(
      true,
    );
    expect(userHasModuleAccess({ role: "STUDENT" }, "STUDENT_TRANSITIONS")).toBe(
      false,
    );

    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["STUDENT_TRANSITIONS"] },
        "STUDENT_TRANSITIONS",
      ),
    ).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["LIBRARY"] },
        "STUDENT_TRANSITIONS",
      ),
    ).toBe(false);

    // STAFF with STUDENT_TRANSITIONS can prepare & record, but NOT approve, edit rules, clear FEES, or reverse terminal statuses
    const transitionsStaff = {
      role: "STAFF",
      modulePermissions: ["STUDENT_TRANSITIONS"],
    };
    expect(userHasPermission(transitionsStaff, "transitions:read")).toBe(true);
    expect(userHasPermission(transitionsStaff, "transitions:create")).toBe(
      true,
    );
    expect(userHasPermission(transitionsStaff, "transitions:update")).toBe(
      true,
    );
    expect(userHasPermission(transitionsStaff, "transitions:approve_run")).toBe(
      false,
    );
    expect(userHasPermission(transitionsStaff, "transitions:rules")).toBe(
      false,
    );
    expect(
      userHasPermission(transitionsStaff, "transitions:clearance_fees"),
    ).toBe(false);
    expect(userHasPermission(transitionsStaff, "transitions:reverse")).toBe(
      false,
    );

    // BURSAR clears FEES department but cannot approve/execute promotion runs or expel
    expect(
      userHasPermission({ role: "BURSAR" }, "transitions:clearance_fees"),
    ).toBe(true);
    expect(
      userHasPermission({ role: "BURSAR" }, "transitions:approve_run"),
    ).toBe(false);

    // TEACHER can view & propose run overrides only
    expect(userHasPermission({ role: "TEACHER" }, "transitions:read")).toBe(
      true,
    );
    expect(
      userHasPermission({ role: "TEACHER" }, "transitions:override_run"),
    ).toBe(true);
    expect(
      userHasPermission({ role: "TEACHER" }, "transitions:execute_run"),
    ).toBe(false);
    expect(
      userHasPermission({ role: "TEACHER" }, "transitions:expel_approve"),
    ).toBe(false);

    // PARENT is read-only on parent/transitions
    expect(
      userHasPermission({ role: "PARENT" }, "transitions:parent_read"),
    ).toBe(true);
    expect(userHasPermission({ role: "PARENT" }, "transitions:read")).toBe(
      false,
    );

    // STUDENT has zero access
    expect(userHasPermission({ role: "STUDENT" }, "transitions:read")).toBe(
      false,
    );
  });

  it("enforces valid and restricted student lifecycle transitions in the unified engine", () => {
    // Allowed from ACTIVE
    expect(() =>
      assertTransitionAllowed("ACTIVE", "SUSPENDED"),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("ACTIVE", "TRANSFERRED_OUT"),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("ACTIVE", "WITHDRAWN"),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("ACTIVE", "EXPELLED"),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("ACTIVE", "GRADUATED"),
    ).not.toThrow();

    // Allowed from SUSPENDED
    expect(() =>
      assertTransitionAllowed("SUSPENDED", "ACTIVE"),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("SUSPENDED", "EXPELLED"),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("SUSPENDED", "WITHDRAWN"),
    ).not.toThrow();

    // Prohibited direct jumps
    expect(() =>
      assertTransitionAllowed("WITHDRAWN", "GRADUATED"),
    ).toThrow(/not permitted/i);
    expect(() =>
      assertTransitionAllowed("GRADUATED", "TRANSFERRED_OUT"),
    ).toThrow(/not permitted/i);

    // WITHDRAWN / TRANSFERRED_OUT -> ACTIVE requires re-admission
    expect(() =>
      assertTransitionAllowed("WITHDRAWN", "ACTIVE"),
    ).toThrow(/re-admission/i);
    expect(() =>
      assertTransitionAllowed("TRANSFERRED_OUT", "ACTIVE"),
    ).toThrow(/re-admission/i);
    expect(() =>
      assertTransitionAllowed("WITHDRAWN", "ACTIVE", { isReadmission: true }),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed("TRANSFERRED_OUT", "ACTIVE", {
        isReadmission: true,
      }),
    ).not.toThrow();

    // GRADUATED / EXPELLED -> ACTIVE requires Admin reversal with documented reason
    expect(() =>
      assertTransitionAllowed("GRADUATED", "ACTIVE"),
    ).toThrow(/terminal status/i);
    expect(() =>
      assertTransitionAllowed("EXPELLED", "ACTIVE", {
        isAdminReversal: true,
        reason: "   ",
      }),
    ).toThrow(/reason is required/i);
    expect(() =>
      assertTransitionAllowed("EXPELLED", "ACTIVE", {
        isAdminReversal: true,
        reason: "Board upheld appeal on 2026-11-24",
      }),
    ).not.toThrow();
  });

  it("enforces two-person approval rule on batch runs and expulsions", () => {
    expect(() =>
      assertTwoPersonRule("user-1", "user-1", "promotion run"),
    ).toThrow(/Two-person approval enforced/i);
    expect(() =>
      assertTwoPersonRule("user-1", "user-2", "expulsion"),
    ).not.toThrow();
  });

  it("evaluates promotion proposals from criteria, required subjects, fee flags, and final class", () => {
    const class7 = { id: "cls-7", name: "Grade 7", isFinal: false };
    const class8 = { id: "cls-8", name: "Grade 8", isFinal: false };
    const class9 = { id: "cls-9", name: "Grade 9", isFinal: true };

    expect(
      evaluatePromotionProposal({
        averageScore: 72,
        subjectAverages: { MATH: 65, ENG: 70 },
        feeArrears: 1500,
        classLevel: class7,
        nextClassLevel: class8,
        rule: {
          minAverage: 50,
          requiredSubjects: [{ subjectCode: "MATH", minScore: 45 }],
          requireFeeClearance: false,
          isActive: true,
        },
      }),
    ).toMatchObject({
      proposedDecision: "PROMOTE",
      toClassLevelId: "cls-8",
      feeClearanceFlag: true,
    });

    expect(
      evaluatePromotionProposal({
        averageScore: 44,
        subjectAverages: { MATH: 35 },
        feeArrears: 0,
        classLevel: class7,
        nextClassLevel: class8,
        rule: {
          minAverage: 50,
          requiredSubjects: [{ subjectCode: "MATH", minScore: 45, name: "Mathematics" }],
          requireFeeClearance: false,
          isActive: true,
        },
      }),
    ).toMatchObject({
      proposedDecision: "REPEAT",
      toClassLevelId: "cls-7",
      feeClearanceFlag: false,
    });

    expect(
      evaluatePromotionProposal({
        averageScore: 78,
        subjectAverages: {},
        feeArrears: 5000,
        classLevel: class7,
        nextClassLevel: class8,
        rule: {
          minAverage: 50,
          requireFeeClearance: true,
          isActive: true,
        },
      }),
    ).toMatchObject({
      proposedDecision: "REPEAT",
      feeClearanceFlag: true,
    });

    expect(
      evaluatePromotionProposal({
        averageScore: 61,
        subjectAverages: {},
        feeArrears: 0,
        classLevel: class9,
        nextClassLevel: null,
        rule: { autoGraduateFinalClass: true },
      }),
    ).toMatchObject({
      proposedDecision: "GRADUATE",
      toClassLevelId: null,
    });

    expect(
      evaluatePromotionProposal({
        averageScore: 68,
        subjectAverages: {},
        feeArrears: 0,
        classLevel: class8,
        nextClassLevel: null,
      }),
    ).toMatchObject({
      proposedDecision: "HOLD",
      toClassLevelId: null,
    });
  });

  it("allocates streams in KEEP, REBALANCE, and MANUAL modes", () => {
    const streamsByClassLevel = new Map([
      [
        "cls-8",
        [
          { id: "str-8e", name: "East" },
          { id: "str-8w", name: "West" },
        ],
      ],
    ]);
    const items = [
      {
        id: "i1",
        studentId: "s1",
        studentName: "Alice",
        decision: "PROMOTE",
        fromClassLevelId: "cls-7",
        toClassLevelId: "cls-8",
        fromStreamId: "str-7w",
        fromStreamName: "West",
      },
      {
        id: "i2",
        studentId: "s2",
        studentName: "Brian",
        decision: "PROMOTE",
        fromClassLevelId: "cls-7",
        toClassLevelId: "cls-8",
        fromStreamId: "str-7w",
        fromStreamName: "West",
      },
      {
        id: "i3",
        studentId: "s3",
        studentName: "Carol",
        decision: "GRADUATE",
        fromClassLevelId: "cls-9",
        toClassLevelId: null,
        fromStreamId: "str-9n",
        fromStreamName: "North",
      },
    ];

    const kept = allocateStreams({
      items,
      streamsByClassLevel,
      mode: "KEEP",
    });
    expect(kept.find((i) => i.id === "i1")?.toStreamId).toBe("str-8w");
    expect(kept.find((i) => i.id === "i2")?.toStreamId).toBe("str-8w");
    expect(kept.find((i) => i.id === "i3")?.toStreamId).toBeNull();

    const rebalanced = allocateStreams({
      items,
      streamsByClassLevel,
      mode: "REBALANCE",
    });
    expect(rebalanced.find((i) => i.id === "i1")?.toStreamId).toBe("str-8e");
    expect(rebalanced.find((i) => i.id === "i2")?.toStreamId).toBe("str-8w");

    const manual = allocateStreams({
      items,
      streamsByClassLevel,
      mode: "MANUAL",
      manualMap: { i1: "str-8e", i2: "str-8w" },
    });
    expect(manual.find((i) => i.id === "i1")?.toStreamId).toBe("str-8e");
    expect(manual.find((i) => i.id === "i2")?.toStreamId).toBe("str-8w");
  });

  it("blocks promotion run rollback after expiry window or once invoices/attendance exist", () => {
    const recentRun = {
      status: "EXECUTED",
      executedAt: new Date("2026-11-24T10:00:00.000Z"),
    };
    const nowWithin = new Date("2026-11-24T18:00:00.000Z");
    const nowExpired = new Date("2026-11-28T12:00:00.000Z");

    expect(
      canRollbackPromotionRun({
        run: recentRun,
        rollbackWindowHours: 72,
        now: nowWithin,
      }),
    ).toEqual({ allowed: true, reason: null });

    expect(
      canRollbackPromotionRun({
        run: recentRun,
        rollbackWindowHours: 72,
        now: nowExpired,
      }).allowed,
    ).toBe(false);

    expect(
      canRollbackPromotionRun({
        run: recentRun,
        rollbackWindowHours: 72,
        now: nowWithin,
        hasDownstreamInvoices: true,
      }).allowed,
    ).toBe(false);

    expect(
      canRollbackPromotionRun({
        run: recentRun,
        rollbackWindowHours: 72,
        now: nowWithin,
        hasDownstreamAttendance: true,
      }).allowed,
    ).toBe(false);
  });

  it("validates request schemas and rejects incomplete overrides, expulsions, or reversals", () => {
    expect(
      promotionRuleSchema.safeParse({
        classLevelId: sampleId,
        minAverage: 55,
        requireFeeClearance: true,
      }).success,
    ).toBe(true);

    expect(
      transitionSettingsSchema.safeParse({
        transitionFeePolicy: "WARN",
        promotionRollbackWindowHours: 48,
      }).success,
    ).toBe(true);

    expect(
      createPromotionRunSchema.safeParse({
        fromAcademicYearId: sampleId,
        toAcademicYearId: sampleId,
      }).success,
    ).toBe(false);
    expect(
      createPromotionRunSchema.safeParse({
        fromAcademicYearId: sampleId,
        toAcademicYearId: sampleId2,
        streamMode: "REBALANCE",
      }).success,
    ).toBe(true);

    expect(
      overrideRunItemSchema.safeParse({
        decision: "PROMOTE",
        reason: "No",
      }).success,
    ).toBe(false);
    expect(
      overrideRunItemSchema.safeParse({
        decision: "PROMOTE",
        toClassLevelId: sampleId2,
        reason: "Promoted on trial per parent consultation",
      }).success,
    ).toBe(true);

    expect(
      allocateStreamsSchema.safeParse({
        mode: "MANUAL",
        assignments: [{ itemId: sampleId, toStreamId: sampleId2 }],
      }).success,
    ).toBe(true);

    expect(
      createSuspensionSchema.safeParse({
        startDate: "2026-11-24",
        endDate: "2026-11-20",
        reason: "Disciplinary suspension",
      }).success,
    ).toBe(false);
    expect(
      createSuspensionSchema.safeParse({
        startDate: "2026-11-24",
        endDate: "2026-11-28",
        reason: "Three-day suspension following disciplinary inquiry",
        autoReinstate: true,
      }).success,
    ).toBe(true);

    expect(
      reinstateSchema.safeParse({
        reason: "Parent conference completed",
      }).success,
    ).toBe(true);
    expect(
      withdrawSchema.safeParse({
        effectiveDate: "2026-11-24",
        reason: "Family relocated abroad",
      }).success,
    ).toBe(true);

    expect(
      expelSchema.safeParse({
        effectiveDate: "2026-11-24",
        reason: "Gross misconduct",
        referenceNo: "",
      }).success,
    ).toBe(false);
    expect(
      expelSchema.safeParse({
        effectiveDate: "2026-11-24",
        reason: "Disciplinary board ruling DC-2026-14",
        referenceNo: "EXP-2026-014",
        approvedBy: sampleId3,
      }).success,
    ).toBe(true);

    expect(
      startTransferOutSchema.safeParse({
        destinationSchool: "Nakuru High School",
        reason: "Family relocation",
        effectiveDate: "2026-12-01",
      }).success,
    ).toBe(true);
    expect(
      completeTransferOutSchema.safeParse({ documentsReleased: true }).success,
    ).toBe(true);
    expect(
      updateClearanceItemSchema.safeParse({
        department: "FEES",
        isCleared: true,
      }).success,
    ).toBe(true);
    expect(waiveClearanceSchema.safeParse({ reason: "No" }).success).toBe(false);
    expect(
      createTransferInSchema.safeParse({
        previousSchool: "Mombasa Academy",
        previousClass: "Grade 6",
        previousAdmissionNo: "MBA-2024-88",
        documentsReceived: ["Report Form", "Transfer Letter"],
        placementClassLevelId: sampleId,
        placementStreamId: sampleId2,
      }).success,
    ).toBe(true);
    expect(
      approveTransferInSchema.safeParse({ placementStreamId: sampleId2 })
        .success,
    ).toBe(true);
    expect(
      individualGraduateSchema.safeParse({ academicYearId: sampleId }).success,
    ).toBe(true);
    expect(
      readmitSchema.safeParse({
        academicYearId: sampleId,
        streamId: sampleId2,
        reason: "Returned after one term relocation",
      }).success,
    ).toBe(true);
    expect(
      reverseStatusSchema.safeParse({
        reason: "Board upheld disciplinary appeal and reinstated student",
      }).success,
    ).toBe(true);
    expect(
      rollbackRunSchema.safeParse({
        reason: "Incorrect term results were used",
      }).success,
    ).toBe(true);
  });

  it("formats certificate/transfer numbers, aggregates report metrics, and dispatches stubs", async () => {
    expect(formatCertificateNo("Acacia Grove Academy", 2026, 7)).toBe(
      "CERT-AGA-2026-00007",
    );
    expect(formatTransferLetterNo("Acacia Grove Academy", 2026, 12)).toBe(
      "TR-AGA-2026-00012",
    );

    const summary = buildTransitionReportSummary({
      changes: [
        { type: "PROMOTION" },
        { type: "PROMOTION" },
        { type: "REPETITION" },
        { type: "GRADUATION" },
        { type: "TRANSFER_OUT" },
        { type: "SUSPENSION" },
      ],
      transfersIn: [{ id: "ti-1" }, { id: "ti-2" }],
      pendingClearancesCount: 3,
    });

    expect(summary).toMatchObject({
      promoted: 2,
      repeated: 1,
      graduated: 1,
      transferredOut: 1,
      transferredIn: 2,
      suspended: 1,
      pendingClearances: 3,
      totalEvents: 6,
    });

    const smsRes = await sendStudentTransitionSms({
      to: "+254711223344",
      parentName: "Jane Wanjiku",
      studentName: "Kamau Wanjiku",
      eventType: "GRADUATION",
      effectiveDate: "2026-11-24",
      referenceNo: "CERT-AGA-2026-00001",
      summary: "Graduated",
    });
    expect(smsRes.channel).toBe("SMS_STUB");
    expect(smsRes.skipped).toBe(true);

    const emailRes = await sendStudentTransitionNoticeEmail({
      to: "jane.wanjiku@gmail.com",
      parentName: "Jane Wanjiku",
      studentName: "Kamau Wanjiku",
      eventType: "GRADUATION",
      effectiveDate: "2026-11-24",
      referenceNo: "CERT-AGA-2026-00001",
      summary: "Graduated",
    });
    expect(emailRes.delivered).toBe(false);
    expect(emailRes.skipped).toBe(true);
  });
});
