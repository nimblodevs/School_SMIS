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

const academicYearDetailsSchema = z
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

export const academicYearSchema = academicYearDetailsSchema.refine(
  (value) => {
    const currentYear = new Date().getFullYear();
    const startYear = Number(value.startDate.slice(0, 4));
    return startYear === currentYear || startYear === currentYear + 1;
  },
  {
    message: `Start date must be in the current or next calendar year (${new Date().getFullYear()} or ${new Date().getFullYear() + 1}).`,
    path: ["startDate"],
  },
);

export const academicYearUpdateSchema = academicYearDetailsSchema;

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
  academicYearId: uuid.optional(),
  classLevelId: uuid.optional(),
  streamId: uuid.optional(),
  fromDate: date.optional(),
  toDate: date.optional(),
}).refine(
  ({ fromDate, toDate }) => !fromDate || !toDate || fromDate <= toDate,
  {
    message: "Application start date must be on or before the end date.",
    path: ["toDate"],
  },
);

const guardianSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(255),
  relation,
  nationalIdNumber: z.string().trim().min(5).max(30),
  passportNumber: z.string().trim().max(30).optional(),
});

const resubmitGuardianSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(255).optional(),
  relation,
  nationalIdNumber: z.string().trim().min(5).max(30).optional(),
  passportNumber: z.string().trim().max(30).optional(),
});

const admissionDetailsSchema = z.object({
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
  guardian: guardianSchema,
  notes: z.string().trim().max(4000).optional(),
  transferIn: z
    .object({
      previousSchool: z.string().trim().min(2).max(200),
      previousClass: z.string().trim().min(1).max(100),
      previousAdmissionNo: z.string().trim().max(80).optional(),
      previousResultsSummary: z.string().trim().max(1000).optional(),
      documentsReceived: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    })
    .optional(),
});

export const createAdmissionSchema = admissionDetailsSchema.superRefine(
  (value, context) => {
    const birthDate = value.dateOfBirth;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getUTCFullYear();
    if (
      today.getMonth() + 1 < birthDate.getUTCMonth() + 1 ||
      (today.getMonth() + 1 === birthDate.getUTCMonth() + 1 &&
        today.getDate() < birthDate.getUTCDate())
    ) {
      age -= 1;
    }

    if (age >= 19 && !value.nationalIdNumber) {
      context.addIssue({
        code: "custom",
        message: "National ID number is required for applicants aged 19 or older.",
        path: ["nationalIdNumber"],
      });
    }
  },
);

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

export const resubmitAdmissionSchema = admissionDetailsSchema
  .omit({
    academicYearId: true,
    requestedStreamId: true,
  })
  .extend({
    guardian: resubmitGuardianSchema.nullable().optional(),
  });

export const admissionIdSchema = z.object({ applicationId: uuid });
export const admissionDocumentIdSchema = z.object({ documentId: uuid });
