import { z } from "zod";

const uuid = z.string().uuid();
const gender = z.enum(["MALE", "FEMALE", "OTHER"]);
const bloodGroup = z.enum([
  "A_POSITIVE",
  "A_NEGATIVE",
  "B_POSITIVE",
  "B_NEGATIVE",
  "AB_POSITIVE",
  "AB_NEGATIVE",
  "O_POSITIVE",
  "O_NEGATIVE",
]);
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

const identityFields = {
  nationalIdNumber: z.string().trim().min(5).max(30).optional(),
  passportNumber: z.string().trim().min(5).max(30).optional(),
  birthCertificateNumber: z.string().trim().min(5).max(30).optional(),
};

const placementSchema = z.object({
  streamId: uuid,
  academicYearId: uuid,
});

export const studentIdSchema = z.object({ studentId: uuid });

export const listStudentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  isActive: z.enum(["true", "false", "all"]).optional(),
  lifecycleStatus: z
    .enum([
      "ACTIVE",
      "SUSPENDED",
      "GRADUATED",
      "TRANSFERRED_OUT",
      "WITHDRAWN",
      "EXPELLED",
      "all",
    ])
    .optional(),
  search: z.string().trim().max(100).optional(),
  streamId: uuid.optional(),
  classLevelId: uuid.optional(),
  branchId: uuid.optional(),
});

export const createStudentSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().min(1).max(100),
  gender,
  dateOfBirth: date,
  ...identityFields,
  // A birth certificate number is mandatory for every student record.
  birthCertificateNumber: z
    .string()
    .trim()
    .min(5, "Birth certificate number is required.")
    .max(30),
  bloodGroup: bloodGroup.optional(),
  admissionNo: z.string().trim().min(1).max(30).optional(),
  admissionDate: date.optional(),
  branchId: uuid.nullish(),
  placement: placementSchema.optional(),
  guardianIds: z
    .array(uuid)
    .max(10)
    .optional()
    .refine(
      (ids) => !ids || new Set(ids).size === ids.length,
      "A guardian can only be linked once",
    ),
});

export const updateStudentSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    middleName: z.string().trim().max(100).nullable().optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    gender: gender.optional(),
    dateOfBirth: date.optional(),
    ...identityFields,
    bloodGroup: bloodGroup.nullable().optional(),
    branchId: uuid.nullish(),
  })
  .refine(
    (values) => Object.values(values).some((value) => value !== undefined),
    "Provide at least one field to update",
  );

export const setPlacementSchema = z.object(placementSchema.shape);

export const bulkPromotionSchema = z
  .object({
    studentIds: z.array(uuid).min(1).max(200),
    ...placementSchema.shape,
  })
  .refine(
    ({ studentIds }) => new Set(studentIds).size === studentIds.length,
    "A student can only be promoted once per request.",
  );

export const setStudentLifecycleSchema = z.object({
  status: z.enum(["WITHDRAWN", "GRADUATED"]),
  reason: z.string().trim().min(3).max(500),
});

export const setStudentStatusSchema = z.object({ isActive: z.boolean() });

export const setStudentSuspensionSchema = z
  .object({
    isSuspended: z.boolean(),
    reason: z.string().trim().min(3).max(500).optional(),
  })
  .refine(
    ({ isSuspended, reason }) => !isSuspended || Boolean(reason),
    "A reason is required to suspend a student.",
  );

export const listTransportAssignmentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  routeName: z.string().trim().max(100).optional(),
  shift: z.string().trim().min(1).max(80).optional(),
});

export const transportAssignmentSchema = z.object({
  studentId: uuid,
  routeId: uuid,
  pickupLocation: z.string().trim().min(1).max(150),
  dropoffLocation: z.string().trim().min(1).max(150),
});

export const transportResourceSchema = z.enum([
  "drivers",
  "vehicles",
  "shifts",
  "routes",
]);

const transportResourceFields = {
  drivers: {
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(5).max(30),
    licenseNumber: z.string().trim().max(50).nullable().optional(),
    isActive: z.boolean().optional(),
  },
  vehicles: {
    registration: z.string().trim().min(2).max(30),
    make: z.string().trim().max(80).nullable().optional(),
    model: z.string().trim().max(80).nullable().optional(),
    capacity: z.coerce.number().int().min(1).max(100),
    driverId: uuid.nullable().optional(),
    isActive: z.boolean().optional(),
  },
  shifts: {
    name: z.string().trim().min(2).max(80),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid HH:MM time."),
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid HH:MM time."),
    isActive: z.boolean().optional(),
  },
  routes: {
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(250).nullable().optional(),
    vehicleId: uuid,
    shiftId: uuid,
    isActive: z.boolean().optional(),
  },
};

export const transportResourceCreateSchemas = Object.fromEntries(
  Object.entries(transportResourceFields).map(([resource, fields]) => [
    resource,
    resource === "shifts"
      ? z
          .object(fields)
          .refine(({ startTime, endTime }) => startTime < endTime, {
            message: "Shift end time must be after the start time.",
            path: ["endTime"],
          })
      : z.object(fields),
  ]),
);

export const transportResourceUpdateSchemas = Object.fromEntries(
  Object.entries(transportResourceFields).map(([resource, fields]) => [
    resource,
    resource === "shifts"
      ? z
          .object(fields)
          .partial()
          .refine(
            (value) => Object.keys(value).length > 0,
            "Provide at least one field to update.",
          )
          .refine(
            ({ startTime, endTime }) =>
              !startTime || !endTime || startTime < endTime,
            {
              message: "Shift end time must be after the start time.",
              path: ["endTime"],
            },
          )
      : z
          .object(fields)
          .partial()
          .refine(
            (value) => Object.keys(value).length > 0,
            "Provide at least one field to update.",
          ),
  ]),
);
