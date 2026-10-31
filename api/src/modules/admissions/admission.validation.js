import { z } from "zod";

const uuid = z.string().uuid();
const gender = z.enum(["MALE", "FEMALE", "OTHER"]);
const relation = z.enum(["MOTHER", "FATHER", "GUARDIAN"]);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid calendar date.");

export const academicYearSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    startDate: date,
    endDate: date,
    isCurrent: z.boolean().default(false),
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  });

export const classLevelSchema = z.object({
  name: z.string().trim().min(1).max(100),
  curriculum: z.enum(["KCSE", "CBC", "CAMBRIDGE", "IB"]),
});

export const streamSchema = z.object({
  name: z.string().trim().min(1).max(100),
  classLevelId: uuid,
});

export const academicYearIdSchema = z.object({ academicYearId: uuid });
export const classLevelIdSchema = z.object({ classLevelId: uuid });
export const streamIdSchema = z.object({ streamId: uuid });

export const listAdmissionsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  status: z
    .enum([
      "SUBMITTED",
      "RESUBMITTED",
      "UNDER_REVIEW",
      "RETURNED",
      "ACCEPTED",
      "WAITLISTED",
      "REJECTED",
      "WITHDRAWN",
      "ENROLLED",
    ])
    .optional(),
  search: z.string().trim().max(100).optional(),
});

export const createAdmissionSchema = z.object({
  academicYearId: uuid,
  requestedStreamId: uuid,
  firstName: z.string().trim().min(1).max(100),
  middleName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().min(1).max(100),
  previousSchool: z.string().trim().max(200).optional(),
  meanGrade: z.string().trim().max(50).optional(),
  nationalIdNumber: z.string().trim().min(5).max(30).optional(),
  birthCertificateNumber: z.string().trim().min(5).max(30),
  passportNumber: z.string().trim().min(5).max(30).optional(),
  dateOfBirth: z.coerce.date(),
  gender,
  guardian: z
    .object({
      firstName: z.string().trim().min(1).max(100),
      middleName: z.string().trim().max(100).optional(),
      lastName: z.string().trim().min(1).max(100),
      phone: z.string().trim().min(7).max(30),
      email: z.string().trim().email().max(255).optional(),
      relation,
      nationalIdNumber: z.string().trim().min(5).max(30).optional(),
      passportNumber: z.string().trim().min(5).max(30).optional(),
    })
    .optional(),
  notes: z.string().trim().max(4000).optional(),
});

export const reviewAdmissionSchema = z
  .object({
    status: z.enum([
      "UNDER_REVIEW",
      "RETURNED",
      "ACCEPTED",
      "WAITLISTED",
      "REJECTED",
      "WITHDRAWN",
    ]),
    note: z.string().trim().max(4000).optional(),
  })
  .refine(
    ({ status, note }) =>
      !["RETURNED", "REJECTED", "WITHDRAWN"].includes(status) ||
      Boolean(note),
    {
      message: "A review note is required for returned, rejected, or withdrawn applications.",
      path: ["note"],
    },
  );

export const resubmitAdmissionSchema = createAdmissionSchema
  .omit({
    academicYearId: true,
    requestedStreamId: true,
  })
  .extend({
    guardian: createAdmissionSchema.shape.guardian.nullable().optional(),
  });

export const admissionIdSchema = z.object({ applicationId: uuid });
export const admissionDocumentIdSchema = z.object({ documentId: uuid });
