import { z } from "zod";

const phonePattern = /^[+]?[\d\s()-]{9,20}$/;
const slugSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must contain lowercase letters, numbers, and hyphens only",
  );

export const createSchoolSchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: slugSchema,
  schoolNemisNo: z.string().trim().min(1).max(50),
  schoolKraPin: z.string().trim().max(32).optional(),
  motto: z.string().trim().max(500).optional(),
  vision: z.string().trim().max(2000).optional(),
  mission: z.string().trim().max(2000).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(100).optional(),
  county: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(30).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  website: z.string().trim().url().optional(),
});

export const updateSchoolSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    slug: slugSchema.optional(),
    schoolSlug: slugSchema.optional(),
    schoolNemisNo: z.string().trim().max(50).nullable().optional(),
    schoolKraPin: z.string().trim().max(32).nullable().optional(),
    motto: z.string().trim().max(500).nullable().optional(),
    schoolMotto: z.string().trim().max(500).nullable().optional(),
    vision: z.string().trim().max(2000).nullable().optional(),
    visionStatement: z.string().trim().max(2000).nullable().optional(),
    mission: z.string().trim().max(2000).nullable().optional(),
    missionStatement: z.string().trim().max(2000).nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    headOfficeAddress: z.string().trim().max(300).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    county: z.string().trim().max(100).nullable().optional(),
    postalCode: z.string().trim().max(30).nullable().optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    officialPhone: z.string().trim().max(30).nullable().optional(),
    email: z.string().trim().toLowerCase().email().nullable().optional(),
    schoolEmail: z.string().trim().toLowerCase().email().nullable().optional(),
    website: z.string().trim().url().or(z.literal("")).nullable().optional(),
    isActive: z.boolean().optional(),
    schoolLocation: z
      .object({
        county: z.string().trim().max(100),
        subCounty: z.string().trim().max(100),
        ward: z.string().trim().max(100),
        area: z.string().trim().max(100),
        latitude: z.string().trim().max(30),
        longitude: z.string().trim().max(30),
        nearestLandmark: z.string().trim().max(200),
      })
      .optional(),
    branches: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(100),
          county: z.string().trim().min(1).max(100),
          subCounty: z.string().trim().min(1).max(100),
          ward: z.string().trim().min(1).max(100),
          area: z.string().trim().min(1).max(100),
          latitude: z.string().trim().max(30),
          longitude: z.string().trim().max(30),
          nearestLandmark: z.string().trim().max(200),
          branchAdminName: z.string().trim().max(200).optional().default(""),
          branchAdminTitle: z
            .enum(["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"])
            .nullable()
            .optional(),
          branchAdminEmail: z
            .string()
            .trim()
            .toLowerCase()
            .email()
            .or(z.literal(""))
            .optional()
            .default(""),
          branchAdminMobile: z
            .string()
            .trim()
            .max(30)
            .regex(phonePattern)
            .or(z.literal(""))
            .optional()
            .default(""),
          branchAdminAlternativeMobile: z
            .string()
            .trim()
            .max(30)
            .regex(phonePattern)
            .or(z.literal(""))
            .optional()
            .default(""),
        }),
      )
      .optional(),
    ownerships: z
      .array(
        z
          .object({
            id: z.string().uuid().optional(),
            ownershipType: z.enum(["public", "private"]),
            schoolAdminName: z.string().trim().min(2).max(200),
            schoolAdminEmail: z.string().trim().toLowerCase().email(),
            schoolAdminMobile: z.string().trim().min(9).max(30),
            alternativeMobile: z.string().trim().max(30),
          })
          .strict(),
      )
      .min(1)
      .optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    "At least one field is required",
  );

export const schoolIdSchema = z.object({
  schoolId: z.string().uuid(),
});

export const schoolBranchSchema = z.object({
  name: z.string().trim().min(1).max(100),
  county: z.string().trim().min(1).max(100),
  subCounty: z.string().trim().min(1).max(100),
  ward: z.string().trim().min(1).max(100),
  area: z.string().trim().min(1).max(100),
  latitude: z.string().trim().max(30).optional().default(""),
  longitude: z.string().trim().max(30).optional().default(""),
  nearestLandmark: z.string().trim().max(200).optional().default(""),
  branchAdminName: z.string().trim().min(2).max(200),
  branchAdminTitle: z.enum(["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"]),
  branchAdminEmail: z.string().trim().toLowerCase().email(),
  branchAdminMobile: z.string().trim().min(9).max(30).regex(phonePattern),
  branchAdminAlternativeMobile: z
    .string()
    .trim()
    .max(30)
    .regex(phonePattern)
    .or(z.literal(""))
    .optional()
    .default(""),
});

export const updateSchoolSettingsSchema = z
  .object({
    mpesaShortcode: z.string().trim().min(3).max(30).nullable().optional(),
    mpesaEnabled: z.boolean().optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    "At least one settings field is required",
  );
