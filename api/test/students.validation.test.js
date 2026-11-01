import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  bulkPromotionSchema,
  createStudentSchema,
  listStudentsSchema,
  listTransportAssignmentsSchema,
  transportResourceCreateSchemas,
  transportResourceUpdateSchemas,
  setPlacementSchema,
  setStudentLifecycleSchema,
  setStudentSuspensionSchema,
  setStudentStatusSchema,
  transportAssignmentSchema,
  updateStudentSchema,
} from "../src/modules/students/students.validation.js";
import { StudentService } from "../src/modules/students/students.service.js";

const validUuid = "c6e0288a-1395-5bd4-9dfd-d7c24508f550";
const anotherUuid = "1b7a4f9a-9c2e-4d18-8fa3-2f2f4b4f1e21";

const baseStudent = {
  firstName: "Amina",
  lastName: "Wanjiru",
  gender: "FEMALE",
  dateOfBirth: "2015-04-18",
  birthCertificateNumber: "BC-123456",
};

describe("students module validation", () => {
  it("accepts a minimal student and allows admissionNo to be undefined", () => {
    const parsed = createStudentSchema.safeParse(baseStudent);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.admissionNo).toBeUndefined();
  });

  it("requires a birth certificate number for new students", () => {
    const { birthCertificateNumber, ...withoutBirthCertificate } = baseStudent;
    expect(createStudentSchema.safeParse(withoutBirthCertificate).success).toBe(
      false,
    );
    expect(
      createStudentSchema.safeParse({
        ...baseStudent,
        birthCertificateNumber: "   ",
      }).success,
    ).toBe(false);
  });

  it("rejects students missing required names, gender, or date of birth", () => {
    expect(
      createStudentSchema.safeParse({ ...baseStudent, firstName: "" }).success,
    ).toBe(false);
    expect(
      createStudentSchema.safeParse({
        firstName: "Amina",
        gender: "FEMALE",
        dateOfBirth: "2015-04-18",
      }).success,
    ).toBe(false);
    expect(
      createStudentSchema.safeParse({
        ...baseStudent,
        dateOfBirth: "18-04-2015",
      }).success,
    ).toBe(false);
  });

  it("enforces uuid shape on placement and branchId", () => {
    expect(
      createStudentSchema.safeParse({
        ...baseStudent,
        branchId: "not-a-uuid",
      }).success,
    ).toBe(false);
    expect(
      createStudentSchema.safeParse({
        ...baseStudent,
        placement: { streamId: validUuid },
      }).success,
    ).toBe(false);
    expect(
      setPlacementSchema.safeParse({
        streamId: validUuid,
        academicYearId: anotherUuid,
      }).success,
    ).toBe(true);
  });

  it("rejects duplicate guardian identifiers", () => {
    const result = createStudentSchema.safeParse({
      ...baseStudent,
      guardianIds: [validUuid, validUuid],
    });
    expect(result.success).toBe(false);
  });

  it("treats isActive as an enum and rejects boolean coercion values", () => {
    expect(listStudentsSchema.safeParse({ isActive: "all" }).success).toBe(
      true,
    );
    expect(listStudentsSchema.safeParse({ isActive: "true" }).success).toBe(
      true,
    );
    expect(listStudentsSchema.safeParse({ isActive: "yes" }).success).toBe(
      false,
    );
    expect(
      listStudentsSchema.safeParse({ lifecycleStatus: "GRADUATED" }).success,
    ).toBe(true);
    expect(
      listStudentsSchema.safeParse({ lifecycleStatus: "ALUMNI" }).success,
    ).toBe(false);
    expect(listStudentsSchema.safeParse({ pageSize: 200 }).success).toBe(false);
  });

  it("validates promotion cohorts and requires a reason for student exits", () => {
    const promotion = {
      studentIds: [validUuid, anotherUuid],
      streamId: validUuid,
      academicYearId: anotherUuid,
    };
    expect(bulkPromotionSchema.safeParse(promotion).success).toBe(true);
    expect(
      bulkPromotionSchema.safeParse({
        ...promotion,
        studentIds: [validUuid, validUuid],
      }).success,
    ).toBe(false);
    expect(
      bulkPromotionSchema.safeParse({
        ...promotion,
        studentIds: Array.from({ length: 201 }, () => validUuid),
      }).success,
    ).toBe(false);
    expect(
      setStudentLifecycleSchema.safeParse({
        status: "WITHDRAWN",
        reason: "Family relocation",
      }).success,
    ).toBe(true);
    expect(
      setStudentLifecycleSchema.safeParse({
        status: "GRADUATED",
        reason: "  ",
      }).success,
    ).toBe(false);
    expect(
      setStudentLifecycleSchema.safeParse({
        status: "TRANSFERRED",
        reason: "Moved schools",
      }).success,
    ).toBe(false);
  });

  it("validates transport assignment fields and register filters", () => {
    expect(
      transportAssignmentSchema.safeParse({
        studentId: validUuid,
        routeId: validUuid,
        pickupLocation: "Kibera West",
        dropoffLocation: "School",
      }).success,
    ).toBe(true);
    expect(
      transportAssignmentSchema.safeParse({
        studentId: validUuid,
        routeId: "not-a-uuid",
        pickupLocation: "Kibera West",
        dropoffLocation: "School",
      }).success,
    ).toBe(false);
    expect(
      listTransportAssignmentsSchema.safeParse({
        page: "2",
        pageSize: "10",
        shift: "AFTERNOON",
      }).success,
    ).toBe(true);
    expect(
      listTransportAssignmentsSchema.safeParse({ shift: "x".repeat(81) })
        .success,
    ).toBe(false);
    expect(
      transportResourceCreateSchemas.shifts.safeParse({
        name: "Morning",
        startTime: "07:00",
        endTime: "08:30",
      }).success,
    ).toBe(true);
    expect(
      transportResourceCreateSchemas.shifts.safeParse({
        name: "Invalid",
        startTime: "25:90",
        endTime: "06:00",
      }).success,
    ).toBe(false);
    expect(
      transportResourceCreateSchemas.routes.safeParse({
        name: "Route 1",
        vehicleId: validUuid,
        shiftId: anotherUuid,
      }).success,
    ).toBe(true);
    expect(
      transportResourceUpdateSchemas.vehicles.safeParse({
        capacity: 0,
      }).success,
    ).toBe(false);
  });

  it("requires update payloads to carry at least one field", () => {
    expect(updateStudentSchema.safeParse({}).success).toBe(false);
    expect(updateStudentSchema.safeParse({ lastName: "Otieno" }).success).toBe(
      true,
    );
    expect(updateStudentSchema.safeParse({ bloodGroup: null }).success).toBe(
      true,
    );
    expect(setStudentStatusSchema.safeParse({ isActive: true }).success).toBe(
      true,
    );
    expect(setStudentStatusSchema.safeParse({ isActive: "true" }).success).toBe(
      false,
    );
    expect(
      setStudentSuspensionSchema.safeParse({
        isSuspended: true,
        reason: "Repeated misconduct",
      }).success,
    ).toBe(true);
    expect(
      setStudentSuspensionSchema.safeParse({
        isSuspended: true,
        reason: "  ",
      }).success,
    ).toBe(false);
    expect(
      setStudentSuspensionSchema.safeParse({ isSuspended: false }).success,
    ).toBe(true);
  });

  it("rejects transport shifts whose end time is not after the start", async () => {
    await expect(
      StudentService.validateTransportReferences(null, validUuid, "shifts", {
        startTime: "08:30:00",
        endTime: "08:30:00",
      }),
    ).rejects.toThrow("Shift end time must be after the start time");
  });

  it("requires authentication for every students endpoint", async () => {
    const app = createApp();
    const [
      list,
      detail,
      create,
      update,
      placement,
      promotion,
      lifecycle,
      status,
      suspension,
      transportList,
      transportAssign,
      transportManage,
      transportCreate,
      transportUpdate,
    ] = await Promise.all([
      request(app).get("/api/v1/students"),
      request(app).get(`/api/v1/students/${validUuid}`),
      request(app).post("/api/v1/students").send(baseStudent),
      request(app)
        .patch(`/api/v1/students/${validUuid}`)
        .send({ lastName: "X" }),
      request(app).post(`/api/v1/students/${validUuid}/placement`).send({
        streamId: validUuid,
        academicYearId: anotherUuid,
      }),
      request(app)
        .post("/api/v1/students/promotions")
        .send({
          studentIds: [validUuid],
          streamId: validUuid,
          academicYearId: anotherUuid,
        }),
      request(app).patch(`/api/v1/students/${validUuid}/lifecycle`).send({
        status: "WITHDRAWN",
        reason: "Family relocation",
      }),
      request(app).patch(`/api/v1/students/${validUuid}/status`).send({
        isActive: false,
      }),
      request(app)
        .patch(`/api/v1/students/${validUuid}/suspension`)
        .send({ isSuspended: true, reason: "Repeated misconduct" }),
      request(app).get("/api/v1/students/transport"),
      request(app).post("/api/v1/students/transport").send({
        studentId: validUuid,
        routeId: validUuid,
        pickupLocation: "Kibera West",
        dropoffLocation: "School",
      }),
      request(app).get("/api/v1/students/transport/manage"),
      request(app)
        .post("/api/v1/students/transport/manage/routes")
        .send({ name: "Route 1", vehicleId: validUuid, shiftId: anotherUuid }),
      request(app)
        .patch(`/api/v1/students/transport/manage/vehicles/${validUuid}`)
        .send({ capacity: 20 }),
    ]);

    expect(list.status).toBe(401);
    expect(detail.status).toBe(401);
    expect(create.status).toBe(401);
    expect(update.status).toBe(401);
    expect(placement.status).toBe(401);
    expect(promotion.status).toBe(401);
    expect(lifecycle.status).toBe(401);
    expect(status.status).toBe(401);
    expect(suspension.status).toBe(401);
    expect(transportList.status).toBe(401);
    expect(transportAssign.status).toBe(401);
    expect(transportManage.status).toBe(401);
    expect(transportCreate.status).toBe(401);
    expect(transportUpdate.status).toBe(401);
  });
});
