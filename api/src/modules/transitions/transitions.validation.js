import { z } from "zod";
import {
  EXIT_CLEARANCE_DEPARTMENTS,
  PROMOTION_DECISIONS,
  VERIFIABLE_DOCUMENT_TYPES,
} from "./transitions.logic.js";

const uuid = z.string().uuid();
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid calendar date.");

export const promotionRuleSchema = z.object({
  classLevelId: uuid,
  minAverage: z.coerce.number().min(0).max(100).default(50),
  requiredSubjects: z
    .array(
      z.object({
        subjectId: uuid.optional(),
        subjectCode: z.string().trim().max(30).optional(),
        name: z.string().trim().max(80).optional(),
        minScore: z.coerce.number().min(0).max(100).default(40),
      }),
    )
    .max(20)
    .default([]),
  requireFeeClearance: z.boolean().default(false),
  autoGraduateFinalClass: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const transitionSettingsSchema = z
  .object({
    finalClassLevelId: uuid.nullable().optional(),
    transitionFeePolicy: z.enum(["ALLOW", "WARN", "BLOCK"]).optional(),
    promotionRollbackWindowHours: z.coerce
      .number()
      .int()
      .min(0)
      .max(720)
      .optional(),
  })
  .refine(
    (v) => Object.values(v).some((val) => val !== undefined),
    "Provide at least one setting to update",
  );

export const createPromotionRunSchema = z
  .object({
    fromAcademicYearId: uuid,
    toAcademicYearId: uuid,
    toTermId: uuid.nullable().optional(),
    streamMode: z.enum(["KEEP", "REBALANCE", "MANUAL"]).default("KEEP"),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (v) => v.fromAcademicYearId !== v.toAcademicYearId,
    "Target academic year must differ from the closing academic year.",
  );

export const listPromotionRunsSchema = z.object({
  status: z
    .enum(["DRAFT", "APPROVED", "EXECUTED", "ROLLED_BACK", "all"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const overrideRunItemSchema = z.object({
  decision: z.enum(PROMOTION_DECISIONS),
  toClassLevelId: uuid.nullable().optional(),
  toStreamId: uuid.nullable().optional(),
  reason: z.string().trim().min(3, "Provide a reason for overriding this item.").max(500),
});

export const allocateStreamsSchema = z.object({
  mode: z.enum(["KEEP", "REBALANCE", "MANUAL"]).default("KEEP"),
  assignments: z
    .array(
      z.object({
        itemId: uuid,
        toStreamId: uuid.nullable(),
      }),
    )
    .max(500)
    .optional(),
});

export const approveRunSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export const rollbackRunSchema = z.object({
  reason: z.string().trim().min(3, "Provide a reason for rolling back this run.").max(500),
});

export const createSuspensionSchema = z
  .object({
    startDate: dateString,
    endDate: dateString,
    reason: z.string().trim().min(3).max(500),
    conditions: z.string().trim().max(500).nullable().optional(),
    autoReinstate: z.boolean().default(true),
    referenceNo: z.string().trim().max(80).nullable().optional(),
    documentUrl: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    ({ startDate, endDate }) => endDate >= startDate,
    "Suspension end date must be on or after the start date.",
  );

export const reinstateSchema = z.object({
  reason: z.string().trim().min(3).max(500),
  effectiveDate: dateString.optional(),
  referenceNo: z.string().trim().max(80).nullable().optional(),
});

export const withdrawSchema = z.object({
  effectiveDate: dateString,
  reason: z.string().trim().min(3).max(500),
  referenceNo: z.string().trim().max(80).nullable().optional(),
  documentUrl: z.string().trim().max(500).nullable().optional(),
  createClearance: z.boolean().default(true),
});

export const expelSchema = z.object({
  effectiveDate: dateString,
  reason: z.string().trim().min(5, "Expulsion requires a documented reason.").max(1000),
  referenceNo: z.string().trim().min(2, "Expulsion requires a disciplinary reference number.").max(80),
  approvedBy: uuid.optional(),
  documentUrl: z.string().trim().max(500).nullable().optional(),
  createClearance: z.boolean().default(true),
});

export const startTransferOutSchema = z.object({
  destinationSchool: z.string().trim().min(2).max(200),
  reason: z.string().trim().min(3).max(500),
  effectiveDate: dateString,
});

export const completeTransferOutSchema = z.object({
  transferOutId: uuid.optional(),
  documentsReleased: z.boolean().default(true),
  transferLetterNo: z.string().trim().max(80).optional(),
  effectiveDate: dateString.optional(),
  documentUrl: z.string().trim().max(500).nullable().optional(),
});

export const updateClearanceItemSchema = z.object({
  department: z.enum(EXIT_CLEARANCE_DEPARTMENTS),
  isCleared: z.boolean(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const waiveClearanceSchema = z.object({
  reason: z.string().trim().min(3, "Provide a reason for waiving exit clearance.").max(500),
});

export const createTransferInSchema = z.object({
  studentId: uuid.nullable().optional(),
  admissionApplicationId: uuid.nullable().optional(),
  previousSchool: z.string().trim().min(2).max(200),
  previousClass: z.string().trim().min(1).max(100),
  previousAdmissionNo: z.string().trim().max(80).nullable().optional(),
  previousResultsSummary: z.string().trim().max(1000).nullable().optional(),
  documentsReceived: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  placementClassLevelId: uuid,
  placementStreamId: uuid.nullable().optional(),
  academicYearId: uuid.nullable().optional(),
  termId: uuid.nullable().optional(),
});

export const approveTransferInSchema = z.object({
  placementClassLevelId: uuid.optional(),
  placementStreamId: uuid.nullable().optional(),
  academicYearId: uuid.nullable().optional(),
  termId: uuid.nullable().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const individualGraduateSchema = z.object({
  academicYearId: uuid,
  ceremonyDate: dateString.optional(),
  finalResultsRef: z.string().trim().max(120).nullable().optional(),
  reason: z.string().trim().max(500).optional(),
  skipClearanceCheck: z.boolean().default(false),
});

export const readmitSchema = z.object({
  academicYearId: uuid,
  streamId: uuid,
  termId: uuid.nullable().optional(),
  effectiveDate: dateString.optional(),
  reason: z.string().trim().min(3).max(500),
  referenceNo: z.string().trim().max(80).nullable().optional(),
});

export const reverseStatusSchema = z.object({
  reason: z.string().trim().min(5, "A detailed reason is required to reverse a terminal status.").max(1000),
  academicYearId: uuid.optional(),
  streamId: uuid.optional(),
  termId: uuid.nullable().optional(),
  effectiveDate: dateString.optional(),
});

export const listClearancesSchema = z.object({
  status: z.enum(["PENDING", "CLEARED", "WAIVED", "all"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const listGraduationsSchema = z.object({
  academicYearId: uuid.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const listTransfersInSchema = z.object({
  status: z.enum(["PENDING_APPROVAL", "APPROVED", "REJECTED", "all"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const listTransfersOutSchema = z.object({
  status: z.enum(["REQUESTED", "APPROVED", "COMPLETED", "CANCELLED", "all"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const transitionsReportQuerySchema = z.object({
  academicYearId: uuid.optional(),
  termId: uuid.optional(),
  fromDate: dateString.optional(),
  toDate: dateString.optional(),
});

export const verifyDocumentQuerySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Provide a valid document reference or verification code.")
    .max(120, "Verification reference is too long."),
  type: z.enum(VERIFIABLE_DOCUMENT_TYPES).optional(),
  school: z.string().trim().min(1).max(60).optional(),
  sig: z.string().trim().min(8).max(128).optional(),
});
