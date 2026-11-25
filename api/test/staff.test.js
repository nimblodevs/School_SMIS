import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  buildDefaultExitChecklist,
  buildDefaultOnboardingChecklist,
  buildStaffAlerts,
  buildStaffReports,
  calculateLeaveDays,
  canEditStatutory,
  canManageStaffHr,
  canViewStatutory,
  computeRetentionUntil,
  computeRetirementDate,
  datesOverlap,
  decryptSensitiveValue,
  encryptSensitiveValue,
  formatStatutoryForActor,
  isSafeDocumentUrl,
  maskNationalId,
  maskSensitiveValue,
} from "../src/modules/staff/staff.logic.js";
import {
  addEmploymentSchema,
  approveStatusChangeSchema,
  changeStatusSchema,
  createDepartmentSchema,
  createDocumentSchema,
  createLeaveRequestSchema,
  createLeaveTypeSchema,
  createRoleAssignmentSchema,
  createStaffSchema,
  emergencyContactSchema,
  rollForwardRolesSchema,
  updateHrSettingsSchema,
  updateSelfServiceSchema,
  updateStatutorySchema,
} from "../src/modules/staff/staff.validation.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";

describe("teachers & staff management module", () => {
  it("requires authentication across all staff, department, and leave endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/staff/meta"),
      request(app).get("/api/v1/staff"),
      request(app).post("/api/v1/staff").send({}),
      request(app).get("/api/v1/staff/me"),
      request(app).patch("/api/v1/staff/me").send({}),
      request(app).get("/api/v1/staff/directory"),
      request(app).get("/api/v1/staff/settings"),
      request(app).patch("/api/v1/staff/settings").send({}),
      request(app).get("/api/v1/staff/alerts"),
      request(app).get("/api/v1/staff/role-assignments"),
      request(app).post("/api/v1/staff/role-assignments/roll-forward").send({}),
      request(app).get(`/api/v1/staff/${sampleId}`),
      request(app).patch(`/api/v1/staff/${sampleId}`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/employment`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/qualifications`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/specializations`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/role-assignments`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/documents`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/emergency-contacts`).send({}),
      request(app).get(`/api/v1/staff/${sampleId}/statutory`),
      request(app).patch(`/api/v1/staff/${sampleId}/statutory`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/statutory/approve`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/status`).send({}),
      request(app).patch(`/api/v1/staff/${sampleId}/checklist`).send({}),
      request(app).post(`/api/v1/staff/${sampleId}/account`).send({}),
      request(app).get("/api/v1/departments"),
      request(app).post("/api/v1/departments").send({}),
      request(app).get("/api/v1/leave/types"),
      request(app).post("/api/v1/leave/types").send({}),
      request(app).get("/api/v1/leave/balances"),
      request(app).post("/api/v1/leave/balances/adjust").send({}),
      request(app).get("/api/v1/leave/requests"),
      request(app).post("/api/v1/leave/requests").send({}),
      request(app).post(`/api/v1/leave/requests/${sampleId}/approve`).send({}),
      request(app).post(`/api/v1/leave/requests/${sampleId}/reject`).send({}),
      request(app).post(`/api/v1/leave/requests/${sampleId}/cancel`).send({}),
      request(app).get("/api/v1/reports/staff"),
    ];

    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("enforces STAFF_MANAGEMENT module, HR, self-service, and restricted statutory permissions", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "STAFF_MANAGEMENT")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "STAFF_MANAGEMENT")).toBe(true);
    expect(userHasModuleAccess({ role: "BURSAR" }, "STAFF_MANAGEMENT")).toBe(true);
    expect(userHasModuleAccess({ role: "TEACHER" }, "STAFF_MANAGEMENT")).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["STAFF_MANAGEMENT"] },
        "STAFF_MANAGEMENT",
      ),
    ).toBe(true);
    expect(
      userHasModuleAccess(
        { role: "STAFF", modulePermissions: ["LIBRARY"] },
        "STAFF_MANAGEMENT",
      ),
    ).toBe(false);

    // Statutory access restricted to ADMIN, MANAGER, BURSAR or STAFF with explicit canViewStatutoryStaff
    expect(canViewStatutory({ role: "ADMIN" })).toBe(true);
    expect(canViewStatutory({ role: "MANAGER" })).toBe(true);
    expect(canViewStatutory({ role: "BURSAR" })).toBe(true);
    expect(canViewStatutory({ role: "TEACHER" })).toBe(false);
    expect(canViewStatutory({ role: "BRANCH_ADMIN" })).toBe(false);
    expect(
      canViewStatutory({
        role: "STAFF",
        modulePermissions: ["STAFF_MANAGEMENT"],
        canViewStatutoryStaff: false,
      }),
    ).toBe(false);
    expect(
      canViewStatutory({
        role: "STAFF",
        modulePermissions: ["STAFF_MANAGEMENT"],
        canViewStatutoryStaff: true,
      }),
    ).toBe(true);

    // Edit statutory excludes BURSAR (view-only for payroll coordination) unless explicitly permitted
    expect(canEditStatutory({ role: "ADMIN" })).toBe(true);
    expect(canEditStatutory({ role: "MANAGER" })).toBe(true);
    expect(canEditStatutory({ role: "BURSAR" })).toBe(false);

    // HR Management vs Teacher self-service
    expect(canManageStaffHr({ role: "BRANCH_ADMIN" })).toBe(true);
    expect(canManageStaffHr({ role: "TEACHER" })).toBe(false);
    expect(userHasPermission({ role: "TEACHER" }, "staff:self")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "staff:leave_hod_review")).toBe(true);
    expect(userHasPermission({ role: "STAFF", modulePermissions: [] }, "staff:self")).toBe(true);
    expect(userHasPermission({ role: "STUDENT" }, "staff:directory_read")).toBe(true);
    expect(userHasPermission({ role: "STUDENT" }, "staff:read")).toBe(false);
  });

  it("encrypts, masks, and conditionally reveals statutory PII and bank details", () => {
    const secret = "test-staff-pii-secret-32-chars-minimum";
    const kra = encryptSensitiveValue("A012345678Z", { secret });
    const bank = encryptSensitiveValue("01109283746500", { secret });

    expect(kra.encrypted).toMatch(/^v1:/);
    expect(kra.encrypted).not.toContain("A012345678Z");
    expect(kra.last4).toBe("678Z");
    expect(decryptSensitiveValue(kra.encrypted, { secret })).toBe("A012345678Z");
    expect(decryptSensitiveValue(kra.encrypted, { secret: "wrong-secret" })).toBeNull();

    expect(maskSensitiveValue("A012345678Z", 4)).toBe("*******678Z");
    expect(maskNationalId("28910452")).toBe("*****452");

    const row = {
      id: sampleId,
      staffId: sampleId2,
      kraPinEncrypted: kra.encrypted,
      kraPinLast4: kra.last4,
      nssfNoEncrypted: null,
      nssfNoLast4: null,
      shaNoEncrypted: null,
      shaNoLast4: null,
      bankName: "KCB Bank",
      bankBranch: "Karen",
      bankAccountName: "Daniel Karanja",
      bankAccountEncrypted: bank.encrypted,
      bankAccountLast4: bank.last4,
      pendingBankChange: null,
    };

    const maskedForTeacher = formatStatutoryForActor(row, { role: "TEACHER" }, { reveal: true, secret });
    expect(maskedForTeacher.canViewFull).toBe(false);
    expect(maskedForTeacher.kraPin).toBeNull();
    expect(maskedForTeacher.bankAccount).toBeNull();
    expect(maskedForTeacher.kraPinMasked).toBe("****678Z");
    expect(maskedForTeacher.bankAccountMasked).toBe("****6500");

    const maskedByDefaultAdmin = formatStatutoryForActor(row, { role: "ADMIN" }, { reveal: false, secret });
    expect(maskedByDefaultAdmin.canViewFull).toBe(true);
    expect(maskedByDefaultAdmin.kraPin).toBeNull();
    expect(maskedByDefaultAdmin.bankAccountMasked).toBe("****6500");

    const revealedForBursar = formatStatutoryForActor(row, { role: "BURSAR" }, { reveal: true, secret });
    expect(revealedForBursar.kraPin).toBe("A012345678Z");
    expect(revealedForBursar.bankAccount).toBe("01109283746500");
  });

  it("blocks unsafe document URLs and validates HR input schemas", () => {
    expect(isSafeDocumentUrl("https://cdn.example.com/contract.pdf")).toBe(true);
    expect(isSafeDocumentUrl("/uploads/docs/tsc-cert.pdf")).toBe(true);
    expect(isSafeDocumentUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeDocumentUrl("data:text/html,<script>alert(1)</script>")).toBe(false);

    expect(
      createDocumentSchema.safeParse({
        type: "CONTRACT",
        title: "Signed Contract",
        fileUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);

    expect(
      createStaffSchema.safeParse({
        firstName: "Grace",
        lastName: "Mutua",
        category: "TEACHING",
        employment: {
          employerType: "TSC",
          tscNumber: "TSC-550120",
          jobTitle: "Senior Chemistry Teacher",
          contractType: "PERMANENT",
        },
      }).success,
    ).toBe(true);

    expect(
      createRoleAssignmentSchema.safeParse({
        academicYearId: sampleId,
        role: "CLASS_TEACHER",
        streamId: sampleId2,
      }).success,
    ).toBe(true);

    expect(
      changeStatusSchema.safeParse({
        toStatus: "TERMINATED",
        effectiveDate: "2026-11-30",
        reason: "Gross misconduct disciplinary resolution",
        requireTwoPersonApproval: true,
      }).success,
    ).toBe(true);

    expect(
      rollForwardRolesSchema.safeParse({
        fromAcademicYearId: sampleId,
        toAcademicYearId: sampleId2,
      }).success,
    ).toBe(true);

    expect(
      addEmploymentSchema.safeParse({
        employerType: "BOM",
        jobTitle: "Lab Technician",
        contractType: "FIXED_TERM",
        startDate: "2026-01-05",
        endDate: "2026-12-31",
      }).success,
    ).toBe(true);

    expect(createDepartmentSchema.safeParse({ name: "Sciences" }).success).toBe(true);
    expect(
      emergencyContactSchema.safeParse({
        name: "Peter Mutua",
        relationship: "Spouse",
        phone: "+254712345678",
      }).success,
    ).toBe(true);
    expect(
      createLeaveTypeSchema.safeParse({ name: "Annual", annualDays: 21 }).success,
    ).toBe(true);
    expect(
      createLeaveRequestSchema.safeParse({
        leaveTypeId: sampleId,
        startDate: "2026-12-01",
        endDate: "2026-12-05",
        reason: "Family travel",
      }).success,
    ).toBe(true);
    expect(updateStatutorySchema.safeParse({ kraPin: "A001234567B" }).success).toBe(true);
    expect(approveStatusChangeSchema.safeParse({ decision: "APPROVE" }).success).toBe(true);
    expect(updateSelfServiceSchema.safeParse({ phone: "+254711000111" }).success).toBe(true);
    expect(updateHrSettingsSchema.safeParse({ retirementAge: 60 }).success).toBe(true);
  });

  it("computes working leave days, date overlaps, retirement, retention dates, and checklists", () => {
    // Mon Nov 23 to Fri Nov 27, 2026 = 5 working days
    expect(calculateLeaveDays("2026-11-23", "2026-11-27")).toBe(5);
    // Spanning weekend: Fri Nov 27 to Tue Dec 1, 2026 = Fri, Mon, Tue = 3 working days
    expect(calculateLeaveDays("2026-11-27", "2026-12-01")).toBe(3);

    expect(datesOverlap("2026-11-10", "2026-11-14", "2026-11-14", "2026-11-18")).toBe(true);
    expect(datesOverlap("2026-11-10", "2026-11-12", "2026-11-13", "2026-11-15")).toBe(false);

    expect(computeRetirementDate("1967-05-15", 60)).toBe("2027-05-15");
    expect(computeRetentionUntil("2026-11-30", 7)).toBe("2033-11-30");

    const onboard = buildDefaultOnboardingChecklist({ contractSigned: true });
    expect(onboard.contractSigned).toBe(true);
    expect(onboard.idCopy).toBe(false);

    const exit = buildDefaultExitChecklist({ disableLogin: true });
    expect(exit.disableLogin).toBe(true);
    expect(exit.returnKeysEquipment).toBe(false);
  });

  it("generates HR alerts and aggregates headcount, leave, turnover, and teaching load reports", () => {
    const profiles = [
      {
        id: "stf-1",
        staffNo: "STF-001",
        firstName: "Daniel",
        lastName: "Karanja",
        category: "TEACHING",
        status: "ACTIVE",
        dateOfBirth: "1967-03-01",
        dateJoined: "2026-01-10",
        legacyTeacherId: "tch-1",
      },
      {
        id: "stf-2",
        staffNo: "STF-002",
        firstName: "Esther",
        lastName: "Nyambura",
        category: "ADMIN",
        status: "RESIGNED",
        dateJoined: "2024-02-01",
        dateLeft: "2026-10-15",
      },
    ];
    const employments = [
      {
        id: "emp-1",
        staffId: "stf-1",
        employerType: "TSC",
        contractType: "FIXED_TERM",
        jobTitle: "Senior Maths Teacher",
        departmentId: "dept-1",
        startDate: "2026-01-10",
        endDate: "2026-12-10",
        probationEndDate: "2026-12-05",
        isCurrent: true,
      },
    ];
    const documents = [
      {
        id: "doc-1",
        staffId: "stf-1",
        type: "CERTIFICATE",
        title: "First Aid Renewal",
        expiresAt: "2026-12-15",
      },
    ];
    const leaveRequests = [
      {
        id: "lr-1",
        staffProfileId: "stf-1",
        leaveTypeId: "lt-1",
        startDate: "2026-12-02",
        endDate: "2026-12-04",
        daysRequested: "3",
        status: "PENDING",
        approvalStage: "PENDING_ADMIN",
        createdAt: "2026-11-20T08:00:00.000Z",
      },
      {
        id: "lr-2",
        staffProfileId: "stf-1",
        leaveTypeId: "lt-1",
        startDate: "2026-08-10",
        endDate: "2026-08-14",
        daysRequested: "5",
        status: "APPROVED",
      },
    ];

    const alertsResult = buildStaffAlerts({
      profiles,
      employments,
      documents,
      leaveRequests,
      settings: {
        contractAlertDays: 60,
        probationAlertDays: 30,
        documentAlertDays: 60,
        retirementAge: 60,
        overdueLeaveHours: 72,
      },
      todayIso: "2026-11-25",
      nowMs: Date.parse("2026-11-25T10:00:00.000Z"),
    });

    expect(alertsResult.summary.contractsExpiring).toBe(1);
    expect(alertsResult.summary.probationEnding).toBe(1);
    expect(alertsResult.summary.documentsExpiring).toBe(1);
    expect(alertsResult.summary.approachingRetirement).toBe(1);
    expect(alertsResult.summary.overdueLeaveRequests).toBe(1);
    expect(alertsResult.summary.total).toBe(5);

    const reports = buildStaffReports({
      profiles,
      employments,
      departments: [{ id: "dept-1", name: "Mathematics" }],
      leaveTypes: [{ id: "lt-1", name: "Annual Leave" }],
      leaveRequests,
      roleAssignments: [{ staffId: "stf-1", role: "CLASS_TEACHER", isActive: true }],
      allocations: [
        {
          teacherId: "tch-1",
          subjectId: "sub-1",
          classLevelId: "cls-1",
          streamId: "str-1",
          lessonsPerWeek: 6,
        },
      ],
      subjects: [{ id: "sub-1", name: "Mathematics" }],
      classLevels: [{ id: "cls-1", name: "Grade 8" }],
      streams: [{ id: "str-1", name: "North" }],
      settings: { contractAlertDays: 60 },
      todayIso: "2026-11-25",
    });

    expect(reports.headcount.activeCount).toBe(1);
    expect(reports.headcount.exitedCount).toBe(1);
    expect(reports.expiringContracts).toHaveLength(1);
    expect(reports.leaveUtilization[0].daysTaken).toBe(5);
    expect(reports.turnover.joiners).toBe(1);
    expect(reports.turnover.leavers).toBe(1);
    expect(reports.teachingLoads[0].totalLessonsPerWeek).toBe(6);
    expect(reports.teachingLoads[0].roles).toContain("CLASS_TEACHER");
  });
});
