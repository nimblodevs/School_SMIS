import { z } from "zod";
import { WEEKDAYS } from "./timetable.logic.js";

const weekdaySchema = z.enum(WEEKDAYS);
const periodTypeSchema = z.enum([
  "LESSON",
  "BREAK",
  "LUNCH",
  "ASSEMBLY",
  "GAMES",
]);
const roomTypeSchema = z.enum([
  "CLASSROOM",
  "LAB",
  "HALL",
  "FIELD",
  "LIBRARY",
  "ICT",
]);
const availabilityStatusSchema = z.enum([
  "AVAILABLE",
  "UNAVAILABLE",
  "PREFERRED_OFF",
]);
const timeRegex = /^\d{2}:\d{2}(?::\d{2})?$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const updateTimetableSettingsSchema = z.object({
  daysOfWeek: z.array(weekdaySchema).min(1).max(6).optional(),
  defaultPeriodsPerDay: z.number().int().min(1).max(16).optional(),
  allowDoublePeriods: z.boolean().optional(),
  maxConsecutiveLessonsPerTeacher: z.number().int().min(1).max(12).optional(),
  maxLessonsPerTeacherPerDay: z.number().int().min(1).max(16).optional(),
  requireLabForPractical: z.boolean().optional(),
});

export const createPeriodSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    startTime: z.string().trim().regex(timeRegex, "Use HH:MM or HH:MM:SS format"),
    endTime: z.string().trim().regex(timeRegex, "Use HH:MM or HH:MM:SS format"),
    type: periodTypeSchema.default("LESSON"),
    sortOrder: z.number().int().min(1).max(40).default(1),
    dayOfWeek: weekdaySchema.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((val) => val.endTime > val.startTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });

export const updatePeriodSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  startTime: z.string().trim().regex(timeRegex).optional(),
  endTime: z.string().trim().regex(timeRegex).optional(),
  type: periodTypeSchema.optional(),
  sortOrder: z.number().int().min(1).max(40).optional(),
  dayOfWeek: weekdaySchema.nullable().optional(),
  isActive: z.boolean().optional(),
});

export const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().max(24).nullable().optional(),
  type: roomTypeSchema.default("CLASSROOM"),
  capacity: z.number().int().min(1).max(5000).nullable().optional(),
  branchId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateRoomSchema = createRoomSchema.partial();

export const createAllocationSchema = z.object({
  termId: z.string().uuid(),
  academicYearId: z.string().uuid().nullable().optional(),
  streamId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherId: z.string().uuid(),
  lessonsPerWeek: z.number().int().min(1).max(25),
  requiresDouble: z.boolean().optional(),
  preferredRoomType: roomTypeSchema.nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const updateAllocationSchema = z.object({
  teacherId: z.string().uuid().optional(),
  lessonsPerWeek: z.number().int().min(1).max(25).optional(),
  requiresDouble: z.boolean().optional(),
  preferredRoomType: roomTypeSchema.nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const copyAllocationsSchema = z.object({
  sourceTermId: z.string().uuid(),
  targetTermId: z.string().uuid(),
  overwriteExisting: z.boolean().optional(),
});

export const bulkAllocationsSchema = z.object({
  termId: z.string().uuid(),
  items: z.array(createAllocationSchema.omit({ termId: true })).min(1).max(200),
});

export const upsertAvailabilitySchema = z.object({
  teacherId: z.string().uuid().optional(),
  termId: z.string().uuid(),
  dayOfWeek: weekdaySchema,
  periodId: z.string().uuid(),
  availability: availabilityStatusSchema,
  reason: z.string().trim().max(300).nullable().optional(),
});

export const reviewAvailabilitySchema = z.object({
  approvalStatus: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(300).nullable().optional(),
});

export const createVersionSchema = z.object({
  termId: z.string().uuid(),
  academicYearId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(100),
  notes: z.string().trim().max(400).nullable().optional(),
});

export const cloneVersionSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  targetTermId: z.string().uuid().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});

export const publishVersionSchema = z.object({
  overrideReason: z.string().trim().max(400).nullable().optional(),
  notifyTeachers: z.boolean().optional(),
});

export const createEntrySchema = z.object({
  dayOfWeek: weekdaySchema,
  periodId: z.string().uuid(),
  streamId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherId: z.string().uuid(),
  roomId: z.string().uuid().nullable().optional(),
  allocationId: z.string().uuid().nullable().optional(),
  isDouble: z.boolean().optional(),
  lockedByAdmin: z.boolean().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  reason: z.string().trim().max(300).nullable().optional(),
});

export const updateEntrySchema = z.object({
  dayOfWeek: weekdaySchema.optional(),
  periodId: z.string().uuid().optional(),
  streamId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
  teacherId: z.string().uuid().optional(),
  roomId: z.string().uuid().nullable().optional(),
  lockedByAdmin: z.boolean().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  reason: z.string().trim().max(300).nullable().optional(),
});

export const swapEntriesSchema = z.object({
  sourceEntryId: z.string().uuid(),
  targetEntryId: z.string().uuid(),
  reason: z.string().trim().max(300).nullable().optional(),
});

export const lockEntrySchema = z.object({
  lockedByAdmin: z.boolean(),
  reason: z.string().trim().max(300).nullable().optional(),
});

export const assignSubstitutionSchema = z.object({
  date: z.string().trim().regex(isoDateRegex, "Use YYYY-MM-DD date format"),
  timetableEntryId: z.string().uuid(),
  absentTeacherId: z.string().uuid().optional(),
  coverTeacherId: z.string().uuid().nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  status: z.enum(["PENDING", "ASSIGNED", "NO_COVER_NEEDED"]).default("ASSIGNED"),
  reason: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
  notifyTeacher: z.boolean().optional(),
});
