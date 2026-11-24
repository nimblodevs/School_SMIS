import { z } from "zod";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const ACTIVITY_TYPES = ["CLUB", "SPORT", "ARTS", "OTHER"];
export const ACTIVITY_STATUSES = ["ACTIVE", "INACTIVE"];
export const ACTIVITY_STAFF_ROLES = ["PATRON", "COACH", "ASSISTANT"];
export const ACTIVITY_MEMBER_ROLES = ["MEMBER", "CAPTAIN", "OFFICIAL"];
export const ACTIVITY_MEMBERSHIP_STATUSES = ["ACTIVE", "WITHDRAWN"];
export const SESSION_ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "EXCUSED"];
export const EVENT_TYPES = ["MATCH", "COMPETITION", "TRIP", "PERFORMANCE"];
export const EVENT_LEVELS = [
  "INTRA_SCHOOL",
  "INTER_SCHOOL",
  "COUNTY",
  "NATIONAL",
];

const uuidSchema = z.string().uuid();
const dateStringSchema = z
  .string()
  .trim()
  .regex(DATE_PATTERN, "Date must be in YYYY-MM-DD format")
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, "Invalid calendar date");

const timeStringSchema = z
  .string()
  .trim()
  .regex(TIME_PATTERN, "Time must be in HH:MM or HH:MM:SS format")
  .transform((val) => (val.length === 5 ? `${val}:00` : val));

export const activityIdParamsSchema = z.object({
  activityId: uuidSchema,
});

export const staffAssignmentParamsSchema = z.object({
  activityId: uuidSchema,
  staffAssignmentId: uuidSchema,
});

export const membershipParamsSchema = z.object({
  activityId: uuidSchema,
  membershipId: uuidSchema,
});

export const sessionParamsSchema = z.object({
  sessionId: uuidSchema,
});

export const activitySessionParamsSchema = z.object({
  activityId: uuidSchema,
  sessionId: uuidSchema,
});

export const activityEventParamsSchema = z.object({
  activityId: uuidSchema,
  eventId: uuidSchema,
});

export const eventParamsSchema = z.object({
  eventId: uuidSchema,
});

export const eventParticipantParamsSchema = z.object({
  eventId: uuidSchema,
  participantId: uuidSchema,
});

export const studentParamsSchema = z.object({
  studentId: uuidSchema,
});

export const studentAchievementParamsSchema = z.object({
  studentId: uuidSchema,
  achievementId: uuidSchema,
});

export const listActivitiesQuerySchema = z.object({
  type: z.enum(ACTIVITY_TYPES).optional(),
  termId: uuidSchema.optional(),
  status: z.enum(ACTIVITY_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
  assignedToMe: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const createActivitySchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(ACTIVITY_TYPES),
  description: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(ACTIVITY_STATUSES).default("ACTIVE"),
  maxMembers: z.coerce.number().int().min(1).max(500).nullable().optional(),
  minClassLevelId: uuidSchema.nullable().optional(),
  termIds: z.array(uuidSchema).max(20).optional(),
});

export const updateActivitySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    type: z.enum(ACTIVITY_TYPES).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    status: z.enum(ACTIVITY_STATUSES).optional(),
    maxMembers: z.coerce.number().int().min(1).max(500).nullable().optional(),
    minClassLevelId: uuidSchema.nullable().optional(),
    termIds: z.array(uuidSchema).max(20).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one field to update",
  });

export const setActivityTermsSchema = z.object({
  termIds: z.array(uuidSchema).max(20),
});

export const assignActivityStaffSchema = z
  .object({
    teacherId: uuidSchema.optional(),
    staffId: uuidSchema.optional(),
    role: z.enum(ACTIVITY_STAFF_ROLES).default("PATRON"),
  })
  .refine(
    (val) => Boolean(val.teacherId) !== Boolean(val.staffId),
    "Provide exactly one teacherId or staffId",
  );

export const listMembersQuerySchema = z.object({
  termId: uuidSchema.optional(),
  status: z.enum(ACTIVITY_MEMBERSHIP_STATUSES).optional(),
});

export const addActivityMemberSchema = z.object({
  studentId: uuidSchema,
  termId: uuidSchema,
  role: z.enum(ACTIVITY_MEMBER_ROLES).default("MEMBER"),
});

export const bulkAddActivityMembersSchema = z
  .object({
    termId: uuidSchema,
    classLevelId: uuidSchema.optional(),
    streamId: uuidSchema.optional(),
    role: z.enum(ACTIVITY_MEMBER_ROLES).default("MEMBER"),
  })
  .refine(
    (val) => Boolean(val.classLevelId) || Boolean(val.streamId),
    "Provide a classLevelId or streamId",
  );

export const updateActivityMemberSchema = z
  .object({
    role: z.enum(ACTIVITY_MEMBER_ROLES).optional(),
    status: z.enum(ACTIVITY_MEMBERSHIP_STATUSES).optional(),
  })
  .refine((val) => val.role !== undefined || val.status !== undefined, {
    message: "Provide role or status to update",
  });

export const listSessionsQuerySchema = z.object({
  termId: uuidSchema.optional(),
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
});

export const createSessionSchema = z
  .object({
    termId: uuidSchema.nullable().optional(),
    date: dateStringSchema,
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    venue: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((val) => val.endTime > val.startTime, {
    message: "Session end time must be after start time",
    path: ["endTime"],
  });

export const updateSessionSchema = z
  .object({
    termId: uuidSchema.nullable().optional(),
    date: dateStringSchema.optional(),
    startTime: timeStringSchema.optional(),
    endTime: timeStringSchema.optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one field to update",
  })
  .refine(
    (val) => !val.startTime || !val.endTime || val.endTime > val.startTime,
    {
      message: "Session end time must be after start time",
      path: ["endTime"],
    },
  );

export const recordSessionAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        studentId: uuidSchema,
        status: z.enum(SESSION_ATTENDANCE_STATUSES),
      }),
    )
    .min(1)
    .max(500)
    .refine(
      (records) =>
        new Set(records.map((r) => r.studentId)).size === records.length,
      "Each student can only appear once in the attendance submission",
    ),
});

export const listEventsQuerySchema = z.object({
  termId: uuidSchema.optional(),
  type: z.enum(EVENT_TYPES).optional(),
});

export const createEventSchema = z.object({
  termId: uuidSchema.nullable().optional(),
  title: z.string().trim().min(2).max(200),
  type: z.enum(EVENT_TYPES),
  date: dateStringSchema,
  venue: z.string().trim().min(1).max(200),
  opponentOrHost: z.string().trim().max(200).nullable().optional(),
  level: z.enum(EVENT_LEVELS).default("INTRA_SCHOOL"),
  result: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
  notify: z.boolean().default(false),
});

export const updateEventSchema = z
  .object({
    termId: uuidSchema.nullable().optional(),
    title: z.string().trim().min(2).max(200).optional(),
    type: z.enum(EVENT_TYPES).optional(),
    date: dateStringSchema.optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    opponentOrHost: z.string().trim().max(200).nullable().optional(),
    level: z.enum(EVENT_LEVELS).optional(),
    result: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(1500).nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one field to update",
  });

export const addEventParticipantSchema = z.object({
  studentId: uuidSchema,
  roleOrPosition: z.string().trim().max(120).nullable().optional(),
  guardianConsent: z.boolean().default(false),
});

export const updateEventParticipantSchema = z
  .object({
    roleOrPosition: z.string().trim().max(120).nullable().optional(),
    guardianConsent: z.boolean().optional(),
  })
  .refine(
    (val) =>
      val.roleOrPosition !== undefined || val.guardianConsent !== undefined,
    { message: "Provide roleOrPosition or guardianConsent to update" },
  );

export const createAchievementSchema = z.object({
  activityId: uuidSchema.nullable().optional(),
  eventId: uuidSchema.nullable().optional(),
  termId: uuidSchema.nullable().optional(),
  title: z.string().trim().min(2).max(200),
  level: z.enum(EVENT_LEVELS).default("INTRA_SCHOOL"),
  position: z.string().trim().max(120).nullable().optional(),
  date: dateStringSchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const createActivityAchievementSchema = createAchievementSchema.extend({
  studentId: uuidSchema.nullable().optional(),
});

export const updateAchievementSchema = z
  .object({
    activityId: uuidSchema.nullable().optional(),
    eventId: uuidSchema.nullable().optional(),
    termId: uuidSchema.nullable().optional(),
    title: z.string().trim().min(2).max(200).optional(),
    level: z.enum(EVENT_LEVELS).optional(),
    position: z.string().trim().max(120).nullable().optional(),
    date: dateStringSchema.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one field to update",
  });

export const cocurricularReportQuerySchema = z.object({
  termId: uuidSchema.optional(),
  activityId: uuidSchema.optional(),
  classLevelId: uuidSchema.optional(),
});
