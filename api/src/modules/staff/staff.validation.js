import { z } from "zod";
import {
  CONTRACT_TYPES,
  DOCUMENT_TYPES,
  EMPLOYER_TYPES,
  QUALIFICATION_TYPES,
  SPECIALIZATION_LEVELS,
  STAFF_CATEGORIES,
  STAFF_ROLE_TYPES,
  STAFF_STATUSES,
  isSafeDocumentUrl,
} from "./staff.logic.js";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const optionalIsoDate = z.string().regex(isoDateRegex, "Use YYYY-MM-DD format").nullish().or(z.literal(""));
const optionalUuid = z.string().uuid().nullish().or(z.literal(""));
const safeDocUrlSchema = z
  .string()
  .trim()
  .min(1, "Document URL is required")
  .refine(isSafeDocumentUrl, "Document URL must be a valid https://, http://, /uploads/, or PDF/image data URL");
const optionalSafeDocUrlSchema = z
  .string()
  .trim()
  .refine((v) => !v || isSafeDocumentUrl(v), "Invalid document URL")
  .nullish()
  .or(z.literal(""));

export const listStaffQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.enum(STAFF_CATEGORIES).optional(),
  status: z.enum(STAFF_STATUSES).optional(),
  departmentId: optionalUuid.optional(),
  employerType: z.enum(EMPLOYER_TYPES).optional(),
  branchId: optionalUuid.optional(),
  includeExited: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const createStaffSchema = z.object({
  staffNo: z.string().trim().min(2).max(40).optional(),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  middleName: z.string().trim().max(80).nullish(),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).nullish(),
  dateOfBirth: optionalIsoDate,
  nationalId: z.string().trim().max(40).nullish(),
  passportNumber: z.string().trim().max(40).nullish(),
  phone: z.string().trim().max(30).nullish(),
  email: z.string().trim().email("Valid email required").nullish().or(z.literal("")),
  address: z.string().trim().max(250).nullish(),
  category: z.enum(STAFF_CATEGORIES).default("TEACHING"),
  branchId: optionalUuid,
  photoUrl: optionalSafeDocUrlSchema,
  dateJoined: z.string().regex(isoDateRegex, "Join date must be YYYY-MM-DD").optional(),
  // Optional initial employment record
  employment: z
    .object({
      employerType: z.enum(EMPLOYER_TYPES).default("BOM"),
      tscNumber: z.string().trim().max(40).nullish(),
      jobTitle: z.string().trim().min(2).max(120),
      departmentId: optionalUuid,
      contractType: z.enum(CONTRACT_TYPES).default("PERMANENT"),
      startDate: z.string().regex(isoDateRegex).optional(),
      endDate: optionalIsoDate,
      probationEndDate: optionalIsoDate,
      reportsToStaffId: optionalUuid,
      notes: z.string().trim().max(500).nullish(),
    })
    .optional(),
  // Optional emergency contact
  emergencyContact: z
    .object({
      name: z.string().trim().min(2).max(100),
      relationship: z.string().trim().min(2).max(60),
      phone: z.string().trim().min(6).max(30),
      altPhone: z.string().trim().max(30).nullish(),
    })
    .optional(),
  // Optional login account creation
  createLoginAccount: z.boolean().optional(),
  accountRole: z.enum(["TEACHER", "STAFF", "MANAGER", "BURSAR", "BRANCH_ADMIN"]).optional(),
  modulePermissions: z.array(z.string().trim()).optional(),
  canViewStatutory: z.boolean().optional(),
});

export const updateStaffSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  middleName: z.string().trim().max(80).nullish(),
  lastName: z.string().trim().min(1).max(80).optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).nullish(),
  dateOfBirth: optionalIsoDate,
  nationalId: z.string().trim().max(40).nullish(),
  passportNumber: z.string().trim().max(40).nullish(),
  phone: z.string().trim().max(30).nullish(),
  email: z.string().trim().email("Valid email required").nullish().or(z.literal("")),
  address: z.string().trim().max(250).nullish(),
  category: z.enum(STAFF_CATEGORIES).optional(),
  branchId: optionalUuid,
  photoUrl: optionalSafeDocUrlSchema,
  dateJoined: optionalIsoDate,
});

export const addEmploymentSchema = z.object({
  employerType: z.enum(EMPLOYER_TYPES),
  tscNumber: z.string().trim().max(40).nullish(),
  jobTitle: z.string().trim().min(2, "Job title is required").max(120),
  departmentId: optionalUuid,
  contractType: z.enum(CONTRACT_TYPES).default("PERMANENT"),
  startDate: z.string().regex(isoDateRegex, "Start date must be YYYY-MM-DD"),
  endDate: optionalIsoDate,
  probationEndDate: optionalIsoDate,
  reportsToStaffId: optionalUuid,
  documentUrl: optionalSafeDocUrlSchema,
  notes: z.string().trim().max(500).nullish(),
  isCurrent: z.boolean().default(true),
});

export const updateEmploymentSchema = addEmploymentSchema.partial();

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, "Department name is required").max(100),
  code: z.string().trim().max(20).nullish(),
  description: z.string().trim().max(400).nullish(),
  headStaffId: optionalUuid,
  isActive: z.boolean().default(true),
});

export const updateDepartmentSchema = createDepartmentSchema.partial();

export const createQualificationSchema = z.object({
  type: z.enum(QUALIFICATION_TYPES),
  title: z.string().trim().min(2, "Qualification title is required").max(140),
  institution: z.string().trim().min(2, "Institution is required").max(140),
  yearAwarded: z.coerce.number().int().min(1950).max(2100).nullish(),
  gradeOrLevel: z.string().trim().max(80).nullish(),
  registrationNo: z.string().trim().max(80).nullish(),
  documentUrl: optionalSafeDocUrlSchema,
  expiresAt: optionalIsoDate,
});

export const upsertSpecializationSchema = z.object({
  subjectId: z.string().uuid("Select a valid subject"),
  level: z.enum(SPECIALIZATION_LEVELS).default("SECONDARY"),
  isQualified: z.boolean().default(true),
  notes: z.string().trim().max(300).nullish(),
});

export const createRoleAssignmentSchema = z.object({
  academicYearId: z.string().uuid("Academic year is required"),
  role: z.enum(STAFF_ROLE_TYPES),
  classLevelId: optionalUuid,
  streamId: optionalUuid,
  departmentId: optionalUuid,
  activityId: optionalUuid,
  customTitle: z.string().trim().max(120).nullish(),
  isActive: z.boolean().default(true),
});

export const rollForwardRolesSchema = z.object({
  fromAcademicYearId: z.string().uuid("Source academic year is required"),
  toAcademicYearId: z.string().uuid("Target academic year is required"),
  overwriteExisting: z.boolean().default(false),
});

export const createDocumentSchema = z.object({
  type: z.enum(DOCUMENT_TYPES),
  title: z.string().trim().min(2, "Document title is required").max(140),
  fileUrl: safeDocUrlSchema,
  expiresAt: optionalIsoDate,
  notes: z.string().trim().max(400).nullish(),
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2, "Contact name is required").max(120),
  relationship: z.string().trim().min(2, "Relationship is required").max(60),
  phone: z.string().trim().min(6, "Phone number is required").max(30),
  altPhone: z.string().trim().max(30).nullish(),
  isPrimary: z.boolean().default(false),
});

export const updateStatutorySchema = z.object({
  kraPin: z.string().trim().max(30).nullish(),
  nssfNo: z.string().trim().max(30).nullish(),
  shaNo: z.string().trim().max(30).nullish(),
  bankName: z.string().trim().max(100).nullish(),
  bankBranch: z.string().trim().max(100).nullish(),
  bankAccountName: z.string().trim().max(120).nullish(),
  bankAccount: z.string().trim().max(40).nullish(),
  reason: z.string().trim().max(300).optional(),
  requireTwoPersonApproval: z.boolean().default(false),
});

export const approveStatutorySchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]).default("APPROVE"),
  note: z.string().trim().max(300).optional(),
});

export const changeStatusSchema = z.object({
  toStatus: z.enum(STAFF_STATUSES),
  effectiveDate: z.string().regex(isoDateRegex, "Effective date must be YYYY-MM-DD"),
  reason: z.string().trim().min(3, "Status change reason is required").max(400),
  notes: z.string().trim().max(500).nullish(),
  requireTwoPersonApproval: z.boolean().default(false),
  exitChecklist: z.record(z.string(), z.boolean()).optional(),
});

export const approveStatusChangeSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]).default("APPROVE"),
  note: z.string().trim().max(300).optional(),
});

export const updateChecklistSchema = z.object({
  checklistType: z.enum(["ONBOARDING", "EXIT"]),
  items: z.record(z.string(), z.boolean()),
});

export const manageStaffAccountSchema = z.object({
  action: z.enum(["CREATE", "LINK", "UPDATE_ACCESS", "DISABLE"]),
  userId: z.string().uuid().optional(),
  email: z.string().trim().email().optional(),
  role: z.enum(["TEACHER", "STAFF", "MANAGER", "BURSAR", "BRANCH_ADMIN"]).optional(),
  modulePermissions: z.array(z.string().trim()).optional(),
  canViewStatutory: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const createLeaveTypeSchema = z.object({
  code: z.string().trim().min(2).max(24).optional(),
  name: z.string().trim().min(2, "Leave type name is required").max(80),
  annualDays: z.coerce.number().positive("Days per year must be greater than 0").max(365),
  requiresApproval: z.boolean().default(true),
  isPaid: z.boolean().default(true),
  allowCarryOver: z.boolean().default(false),
  maxCarryOverDays: z.coerce.number().min(0).max(180).default(0),
  description: z.string().trim().max(300).nullish(),
  isActive: z.boolean().default(true),
});

export const updateLeaveTypeSchema = createLeaveTypeSchema.partial();

export const adjustLeaveBalanceSchema = z.object({
  staffId: z.string().uuid("Staff ID is required"),
  leaveTypeId: z.string().uuid("Leave type is required"),
  year: z.coerce.number().int().min(2020).max(2100),
  entitledDays: z.coerce.number().min(0).max(365),
  carriedForwardDays: z.coerce.number().min(0).max(180).default(0),
});

export const createLeaveRequestSchema = z.object({
  staffId: z.string().uuid().optional(),
  leaveTypeId: z.string().uuid("Leave type is required"),
  startDate: z.string().regex(isoDateRegex, "Start date must be YYYY-MM-DD"),
  endDate: z.string().regex(isoDateRegex, "End date must be YYYY-MM-DD"),
  daysRequested: z.coerce.number().positive().max(365).optional(),
  reason: z.string().trim().min(3, "Reason is required").max(500),
  coverStaffId: optionalUuid,
});

export const reviewLeaveRequestSchema = z.object({
  note: z.string().trim().max(400).optional(),
  coverStaffId: optionalUuid,
});

export const updateSelfServiceSchema = z.object({
  phone: z.string().trim().max(30).nullish(),
  address: z.string().trim().max(250).nullish(),
  emergencyContacts: z.array(emergencyContactSchema).max(5).optional(),
});

export const updateHrSettingsSchema = z.object({
  retirementAge: z.coerce.number().int().min(45).max(80).optional(),
  twoLevelLeaveApproval: z.boolean().optional(),
  publicDirectoryEnabled: z.boolean().optional(),
  contractAlertDays: z.coerce.number().int().min(7).max(365).optional(),
  probationAlertDays: z.coerce.number().int().min(7).max(180).optional(),
  documentAlertDays: z.coerce.number().int().min(7).max(365).optional(),
  overdueLeaveHours: z.coerce.number().int().min(12).max(336).optional(),
  statutoryRetentionYears: z.coerce.number().int().min(1).max(30).optional(),
  staffNoPrefix: z.string().trim().min(2).max(10).optional(),
});
