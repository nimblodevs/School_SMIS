import { describe, expect, it } from "vitest";
import {
  academicYearSchema,
  classLevelSchema,
  createAdmissionSchema,
  listAdmissionsSchema,
  resubmitAdmissionSchema,
  reviewAdmissionSchema,
  streamSchema,
} from "../src/modules/admissions/admission.validation.js";

const validApplication = {
  academicYearId: "fbead63a-12f0-4c6e-89f5-9e4622b76df9",
  requestedStreamId: "a8f4e2d1-1a23-4c9b-bc54-1e8d90a1b2c3",
  firstName: "Amina",
  lastName: "Otieno",
  birthCertificateNumber: "BC-123456",
  dateOfBirth: "2015-05-12",
  gender: "FEMALE",
};

describe("admission validation", () => {
  it("accepts a valid school application", () => {
    const result = createAdmissionSchema.safeParse(validApplication);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.dateOfBirth).toBeInstanceOf(Date);
  });

  it("accepts optional previous school and Grade 9 mean grade details", () => {
    const result = createAdmissionSchema.safeParse({
      ...validApplication,
      previousSchool: "Nairobi View Academy",
      meanGrade: "A-",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.previousSchool).toBe("Nairobi View Academy");
      expect(result.data.meanGrade).toBe("A-");
    }
  });

  it("limits the length of previous school and mean grade details", () => {
    expect(
      createAdmissionSchema.safeParse({
        ...validApplication,
        previousSchool: "S".repeat(201),
      }).success,
    ).toBe(false);
    expect(
      createAdmissionSchema.safeParse({
        ...validApplication,
        meanGrade: "A".repeat(51),
      }).success,
    ).toBe(false);
  });

  it("requires valid academic and stream identifiers", () => {
    const result = createAdmissionSchema.safeParse({
      ...validApplication,
      requestedStreamId: "not-a-uuid",
    });
    expect(result.success).toBe(false);
  });

  it("limits list pagination and validates status filters", () => {
    expect(
      listAdmissionsSchema.safeParse({ page: "2", pageSize: "5" }).success,
    ).toBe(true);
    expect(listAdmissionsSchema.safeParse({ pageSize: "101" }).success).toBe(
      false,
    );
    expect(
      listAdmissionsSchema.safeParse({ status: "NOT_A_STATUS" }).success,
    ).toBe(false);
  });

  it("does not allow terminal statuses to be set through review", () => {
    expect(
      reviewAdmissionSchema.safeParse({ status: "ACCEPTED" }).success,
    ).toBe(true);
    expect(
      reviewAdmissionSchema.safeParse({ status: "ENROLLED" }).success,
    ).toBe(false);
  });

  it("requires a review note for returned, rejected, and withdrawn applications", () => {
    for (const status of ["RETURNED", "REJECTED", "WITHDRAWN"]) {
      expect(reviewAdmissionSchema.safeParse({ status }).success).toBe(false);
      expect(
        reviewAdmissionSchema.safeParse({ status, note: "   " }).success,
      ).toBe(false);
      expect(
        reviewAdmissionSchema.safeParse({ status, note: "Review completed." })
          .success,
      ).toBe(true);
    }
    expect(reviewAdmissionSchema.safeParse({ status: "ACCEPTED" }).success).toBe(
      true,
    );
  });

  it("accepts corrections that remove a previously recorded guardian", () => {
    const result = resubmitAdmissionSchema.safeParse({
      firstName: "Amina",
      lastName: "Otieno",
      birthCertificateNumber: "BC-123456",
      dateOfBirth: "2015-05-12",
      gender: "FEMALE",
      guardian: null,
    });
    expect(result.success).toBe(true);
  });

  it("requires valid academic year dates and date ranges", () => {
    expect(
      academicYearSchema.safeParse({
        name: "2027",
        startDate: "2027-01-01",
        endDate: "2027-12-31",
        isCurrent: true,
      }).success,
    ).toBe(true);
    expect(
      academicYearSchema.safeParse({
        name: "2027",
        startDate: "2027-12-31",
        endDate: "2027-01-01",
        isCurrent: false,
      }).success,
    ).toBe(false);
    expect(
      academicYearSchema.safeParse({
        name: "2027",
        startDate: "2027-02-29",
        endDate: "2027-12-31",
        isCurrent: false,
      }).success,
    ).toBe(false);
  });

  it("validates class curriculum and stream class identifiers", () => {
    expect(
      classLevelSchema.safeParse({ name: "Grade 1", curriculum: "CBC" })
        .success,
    ).toBe(true);
    expect(
      classLevelSchema.safeParse({ name: "Grade 1", curriculum: "OTHER" })
        .success,
    ).toBe(false);
    expect(
      streamSchema.safeParse({
        name: "East",
        classLevelId: validApplication.academicYearId,
      }).success,
    ).toBe(true);
  });
});
