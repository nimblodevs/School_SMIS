import { z } from "zod";

const baseProvisionSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(100)
      .regex(/^[A-Za-z0-9._-]+$/),
    email: z.string().trim().toLowerCase().email(),
    phone: z.string().trim().min(7).max(30).optional(),
    schoolId: z.string().uuid().optional(),
    branchId: z.string().uuid().nullable().optional(),
    firstName: z.string().trim().min(1).max(100),
    middleName: z.string().trim().max(100).optional(),
    lastName: z.string().trim().min(1).max(100),
    nationalIdNumber: z.string().trim().min(5).max(30).optional(),
    passportNumber: z.string().trim().min(5).max(30).optional(),
    hireDate: z.coerce.date(),
    nssfNumber: z.string().trim().max(50).optional(),
    kraPin: z.string().trim().max(50).optional(),
    shaNumber: z.string().trim().max(50).optional(),
    jobGroupId: z.string().uuid().optional(),
  })
  .refine(
    (value) =>
      Boolean(value.nationalIdNumber) !== Boolean(value.passportNumber),
    {
      message: "Provide exactly one national ID number or passport number",
      path: ["nationalIdNumber"],
    },
  );

export const createTeacherSchema = baseProvisionSchema;

export const createStaffSchema = baseProvisionSchema.extend({
  department: z.string().trim().min(1).max(100),
  jobTitle: z.string().trim().min(1).max(100),
});

export const createBranchAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(100)
    .regex(/^[A-Za-z0-9._-]+$/),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().min(7).max(30).optional(),
  fullName: z.string().trim().min(2).max(200),
  schoolId: z.string().uuid().optional(),
  branchId: z.string().uuid(),
  branchAdminTitle: z.enum(["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"]),
});

const accountIdentityFields = {
  nationalIdNumber: z.string().trim().min(5).max(30).optional(),
  passportNumber: z.string().trim().min(5).max(30).optional(),
};

export const createStudentSchema = z
  .object({
    ...accountIdentityFields,
    username: z
      .string()
      .trim()
      .min(3)
      .max(100)
      .regex(/^[A-Za-z0-9._-]+$/),
    email: z.string().trim().toLowerCase().email(),
    phone: z.string().trim().min(7).max(30).optional(),
    schoolId: z.string().uuid().optional(),
    branchId: z.string().uuid().nullable().optional(),
    firstName: z.string().trim().min(1).max(100),
    middleName: z.string().trim().max(100).optional(),
    lastName: z.string().trim().min(1).max(100),
    // Birth certificate numbers are mandatory for every student record.
    birthCertificateNumber: z.string().trim().min(5).max(30),
    dateOfBirth: z.coerce.date().optional(),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
    admissionDate: z.coerce.date().optional(),
    admissionNo: z.string().trim().min(1).max(50).optional(),
  })
  .refine((value) => !(value.nationalIdNumber && value.passportNumber), {
    message: "Provide no more than one identity document",
    path: ["passportNumber"],
  });

export const createParentSchema = z
  .object({
    ...accountIdentityFields,
    username: z
      .string()
      .trim()
      .min(3)
      .max(100)
      .regex(/^[A-Za-z0-9._-]+$/),
    email: z.string().trim().toLowerCase().email(),
    phone: z.string().trim().min(7).max(30).optional(),
    schoolId: z.string().uuid().optional(),
    firstName: z.string().trim().min(1).max(100),
    middleName: z.string().trim().max(100).optional(),
    lastName: z.string().trim().min(1).max(100),
    relation: z.enum(["MOTHER", "FATHER", "GUARDIAN"]),
    studentIds: z.array(z.string().uuid()).max(20).default([]),
  })
  .refine((value) => !(value.nationalIdNumber && value.passportNumber), {
    message: "Provide no more than one identity document",
    path: ["passportNumber"],
  })
  .refine(
    (value) => new Set(value.studentIds).size === value.studentIds.length,
    {
      message: "A student can only be linked once",
      path: ["studentIds"],
    },
  );

export const updateUserSchema = z
  .object({
    role: z
      .enum([
        "ADMIN",
        "BRANCH_ADMIN",
        "TEACHER",
        "STAFF",
        "MANAGER",
        "BURSAR",
        "STUDENT",
        "PARENT",
      ])
      .optional(),
    fullName: z.string().trim().min(2).max(200).optional(),
    firstName: z.string().trim().min(1).max(100).optional(),
    middleName: z.string().trim().max(100).nullable().optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    phone: z.string().trim().min(7).max(30).nullable().optional(),
    branchId: z.string().uuid().nullable().optional(),
    branchAdminTitle: z
      .enum(["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"])
      .nullable()
      .optional(),
    relation: z.enum(["MOTHER", "FATHER", "GUARDIAN"]).optional(),
    studentIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  })
  .refine(
    (value) =>
      (value.firstName === undefined &&
        value.middleName === undefined &&
        value.lastName === undefined) ||
      (value.firstName !== undefined && value.lastName !== undefined),
    {
      message: "First and last names must be updated together",
      path: ["firstName"],
    },
  )
  .refine(
    (value) =>
      value.studentIds === undefined ||
      new Set(value.studentIds).size === value.studentIds.length,
    {
      message: "A student can only be linked once",
      path: ["studentIds"],
    },
  );

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const listParentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().min(1).max(100).optional(),
  relation: z.enum(["MOTHER", "FATHER", "GUARDIAN"]).optional(),
  isActive: z.enum(["all", "true", "false", "none"]).default("all"),
  branchId: z.union([z.string().uuid(), z.literal("unassigned")]).optional(),
});

export const parentIdSchema = z.object({ parentId: z.string().uuid() });

export const updateParentSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    middleName: z.string().trim().max(100).nullable().optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().toLowerCase().email().nullable().optional(),
    phone: z.string().trim().min(7).max(30).nullable().optional(),
    relation: z.enum(["MOTHER", "FATHER", "GUARDIAN"]).optional(),
    branchId: z.string().uuid().nullable().optional(),
    studentIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  })
  .refine(
    (value) =>
      (value.firstName === undefined &&
        value.middleName === undefined &&
        value.lastName === undefined) ||
      (value.firstName !== undefined && value.lastName !== undefined),
    {
      message: "First and last names must be updated together",
      path: ["firstName"],
    },
  )
  .refine(
    (value) =>
      value.studentIds === undefined ||
      new Set(value.studentIds).size === value.studentIds.length,
    {
      message: "A student can only be linked once",
      path: ["studentIds"],
    },
  );
