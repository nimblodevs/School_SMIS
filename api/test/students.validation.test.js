import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  createStudentSchema,
  listStudentsSchema,
  setPlacementSchema,
  setStudentSuspensionSchema,
  setStudentStatusSchema,
  updateStudentSchema,
} from "../src/modules/students/students.validation.js";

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
    expect(
      createStudentSchema.safeParse(withoutBirthCertificate).success,
    ).toBe(false);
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
    expect(listStudentsSchema.safeParse({ pageSize: 200 }).success).toBe(false);
  });

  it("requires update payloads to carry at least one field", () => {
    expect(updateStudentSchema.safeParse({}).success).toBe(false);
    expect(updateStudentSchema.safeParse({ lastName: "Otieno" }).success).toBe(
      true,
    );
    expect(
      updateStudentSchema.safeParse({ bloodGroup: null }).success,
    ).toBe(true);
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

  it("requires authentication for every students endpoint", async () => {
    const app = createApp();
    const [list, detail, create, update, placement, status, suspension] = await Promise.all([
      request(app).get("/api/v1/students"),
      request(app).get(`/api/v1/students/${validUuid}`),
      request(app).post("/api/v1/students").send(baseStudent),
      request(app).patch(`/api/v1/students/${validUuid}`).send({ lastName: "X" }),
      request(app).post(`/api/v1/students/${validUuid}/placement`).send({
        streamId: validUuid,
        academicYearId: anotherUuid,
      }),
      request(app).patch(`/api/v1/students/${validUuid}/status`).send({
        isActive: false,
      }),
      request(app)
        .patch(`/api/v1/students/${validUuid}/suspension`)
        .send({ isSuspended: true, reason: "Repeated misconduct" }),
    ]);

    expect(list.status).toBe(401);
    expect(detail.status).toBe(401);
    expect(create.status).toBe(401);
    expect(update.status).toBe(401);
    expect(placement.status).toBe(401);
    expect(status.status).toBe(401);
    expect(suspension.status).toBe(401);
  });
});
