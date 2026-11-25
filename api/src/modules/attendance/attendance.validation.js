import { z } from "zod";

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

const timeString = z
  .string()
  .trim()
  .regex(
    /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/,
    "Time must be in HH:MM or HH:MM:SS format.",
  );

export const attendanceRecordStatusSchema = z.enum([
  "UNMARKED",
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "LEFT_EARLY",
  "SUSPENDED",
  "NOT_ENROLLED",
]);

export const attendanceCorrectionStatusEnum = z.enum([
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "LEFT_EARLY",
  "SUSPENDED",
  "NOT_ENROLLED",
]);

export const openSessionSchema = z
  .object({
    classLevelId: z.string().uuid().optional(),
    streamId: z.string().uuid(),
    date: isoDate.optional(),
    type: z.enum(["DAILY", "LESSON"]).default("DAILY"),
    timetableSlotId: z.string().uuid().nullable().optional(),
    timetableEntryId: z.string().uuid().nullable().optional(),
    termId: z.string().uuid().nullable().optional(),
    allowNonInstructionalOverride: z.boolean().optional().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.type === "LESSON" && !val.timetableSlotId && !val.timetableEntryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["timetableSlotId"],
        message: "timetableSlotId or timetableEntryId is required when type is LESSON.",
      });
    }
    if (val.type === "DAILY" && (val.timetableSlotId || val.timetableEntryId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["timetableSlotId"],
        message: "timetableSlotId/timetableEntryId must not be set for DAILY sessions.",
      });
    }
  });

export const bulkRecordsSchema = z.object({
  bulkAction: z.enum(["MARK_ALL_PRESENT", "MARK_REMAINING_ABSENT"]).optional(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: attendanceRecordStatusSchema,
        arrivalTime: timeString.nullable().optional(),
        departureTime: timeString.nullable().optional(),
        reasonId: z.string().uuid().nullable().optional(),
        note: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .max(500)
    .optional()
    .default([]),
});

export const correctionRequestSchema = z.object({
  newStatus: attendanceCorrectionStatusEnum,
  reason: z.string().trim().min(3, "Correction reason must be at least 3 characters.").max(500),
});

export const correctionReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reviewNote: z.string().trim().max(500).nullable().optional(),
});

export const absenceReasonCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_]+$/, "Code must contain uppercase letters, numbers, or underscores."),
  name: z.string().trim().min(2).max(80),
  isExcusing: z.boolean().optional().default(true),
  isSensitive: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const absenceReasonUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  isExcusing: z.boolean().optional(),
  isSensitive: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const absenceRequestCreateSchema = z
  .object({
    studentId: z.string().uuid(),
    fromDate: isoDate,
    toDate: isoDate,
    reasonId: z.string().uuid(),
    details: z.string().trim().max(1000).nullable().optional(),
    attachmentUrl: z.string().trim().url().max(500).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.toDate < val.fromDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toDate"],
        message: "toDate must be on or after fromDate.",
      });
    }
  });

export const parentAbsenceRequestCreateSchema = z
  .object({
    fromDate: isoDate,
    toDate: isoDate,
    reasonId: z.string().uuid(),
    details: z.string().trim().max(1000).nullable().optional(),
    attachmentUrl: z.string().trim().url().max(500).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.toDate < val.fromDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toDate"],
        message: "toDate must be on or after fromDate.",
      });
    }
  });

export const absenceRequestReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reviewNote: z.string().trim().max(500).nullable().optional(),
});

export const policyUpdateSchema = z.object({
  lateAfterTime: timeString.optional(),
  minPresentPercent: z.number().int().min(0).max(100).optional(),
  consecutiveAbsenceAlert: z.number().int().min(1).max(30).optional(),
  chronicAbsenceThreshold: z.number().int().min(0).max(100).optional(),
  lockAfterDays: z.number().int().min(0).max(90).optional(),
  lessonAttendanceEnabled: z.boolean().optional(),
  excusedCountsAsPresent: z.boolean().optional(),
  notifyParentsOnAbsence: z.boolean().optional(),
  notifyOnlyAfterSubmit: z.boolean().optional(),
});

export const closureCreateSchema = z
  .object({
    date: isoDate,
    endDate: isoDate.nullable().optional(),
    title: z.string().trim().min(2).max(120),
    type: z.enum(["HOLIDAY", "BREAK", "CLOSURE"]).default("CLOSURE"),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.endDate && val.endDate < val.date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "endDate must be on or after date.",
      });
    }
  });

export const staffAttendanceEntrySchema = z
  .object({
    teacherId: z.string().uuid().nullable().optional(),
    staffId: z.string().uuid().nullable().optional(),
    status: z.enum(["PRESENT", "ABSENT", "LATE", "ON_LEAVE"]),
    checkIn: timeString.nullable().optional(),
    checkOut: timeString.nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    const hasTeacher = Boolean(val.teacherId);
    const hasStaff = Boolean(val.staffId);
    if (hasTeacher === hasStaff) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["teacherId"],
        message: "Provide exactly one of teacherId or staffId.",
      });
    }
  });

export const staffAttendanceUpsertSchema = z.object({
  date: isoDate.optional(),
  entries: z.array(staffAttendanceEntrySchema).min(1).max(500),
});

export const alertActionSchema = z.object({
  status: z.enum(["ACKNOWLEDGED", "RESOLVED", "OPEN"]),
});
