import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { listAuditLogsSchema } from "../src/modules/audit/audit.validation.js";
import { updateMyProfileSchema } from "../src/modules/auth/auth.validation.js";
import {
  createParentSchema,
  createStudentSchema,
} from "../src/modules/users/user.validation.js";

const studentInput = {
  username: "student.one",
  email: "student@example.test",
  firstName: "Amina",
  lastName: "Learner",
  birthCertificateNumber: "BC-998877",
};

describe("user page API validation", () => {
  it("accepts a student account with generated admission number", () => {
    expect(createStudentSchema.safeParse(studentInput).success).toBe(true);
  });

  it("requires a birth certificate number for student accounts", () => {
    const { birthCertificateNumber, ...withoutBirthCertificate } = studentInput;
    expect(
      createStudentSchema.safeParse(withoutBirthCertificate).success,
    ).toBe(false);
  });

  it("rejects students with multiple identity documents", () => {
    const result = createStudentSchema.safeParse({
      ...studentInput,
      nationalIdNumber: "12345678",
      passportNumber: "A1234567",
    });

    expect(result.success).toBe(false);
  });

  it("requires a parent relationship and validates linked student identifiers", () => {
    const parent = {
      username: "parent.one",
      email: "parent@example.test",
      firstName: "Pat",
      lastName: "Guardian",
      relation: "GUARDIAN",
      studentIds: ["c6e0288a-1395-5bd4-9dfd-d7c24508f550"],
    };

    expect(createParentSchema.safeParse(parent).success).toBe(true);
    expect(
      createParentSchema.safeParse({ ...parent, relation: "FRIEND" }).success,
    ).toBe(false);
  });

  it("rejects reversed audit date filters and oversized pages", () => {
    expect(
      listAuditLogsSchema.safeParse({
        from: "2026-10-25",
        to: "2026-10-24",
      }).success,
    ).toBe(false);
    expect(listAuditLogsSchema.safeParse({ pageSize: 101 }).success).toBe(
      false,
    );
  });

  it("allows profile edits with phone-only or paired name updates", () => {
    expect(updateMyProfileSchema.safeParse({ phone: null }).success).toBe(true);
    expect(
      updateMyProfileSchema.safeParse({
        firstName: "Amina",
        lastName: "Learner",
      }).success,
    ).toBe(true);
    expect(
      updateMyProfileSchema.safeParse({ firstName: "Amina" }).success,
    ).toBe(false);
    expect(
      updateMyProfileSchema.safeParse({ middleName: "Test" }).success,
    ).toBe(false);
  });

  it("requires authentication for all new user and audit endpoints", async () => {
    const app = createApp();
    const [detail, audit, student, parent] = await Promise.all([
      request(app).get("/api/v1/users/c6e0288a-1395-5bd4-9dfd-d7c24508f550"),
      request(app).get("/api/v1/audit-logs"),
      request(app).post("/api/v1/users/students").send({}),
      request(app).post("/api/v1/users/parents").send({}),
    ]);

    expect(detail.status).toBe(401);
    expect(audit.status).toBe(401);
    expect(student.status).toBe(401);
    expect(parent.status).toBe(401);
  });
});
