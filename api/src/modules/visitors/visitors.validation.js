import { z } from "zod";

export const VISITOR_ID_TYPES = ["NATIONAL_ID", "PASSPORT", "DL", "OTHER"];
export const VISIT_STATUSES = [
  "EXPECTED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "DENIED",
  "NO_SHOW",
  "CANCELLED",
];
export const PICKUP_REASONS = ["SICK", "APPOINTMENT", "FAMILY", "OTHER"];
export const PICKUP_VERIFICATION_TYPES = [
  "AUTHORIZED_GUARDIAN",
  "ONE_TIME_AUTHORIZATION",
];

const optionalText = (max = 500) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().uuid().nullable().optional(),
);

export const visitorSearchSchema = z.object({
  search: z.string().trim().max(120).optional(),
  idNumber: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const createVisitorSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  idType: z.enum(VISITOR_ID_TYPES).default("NATIONAL_ID"),
  idNumber: z.string().trim().min(3).max(60),
  phone: z.string().trim().min(7).max(30),
  email: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().toLowerCase().email().nullable().optional(),
  ),
  company: optionalText(160),
  photoUrl: optionalText(500),
});

export const updateVisitorSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160).optional(),
    idType: z.enum(VISITOR_ID_TYPES).optional(),
    idNumber: z.string().trim().min(3).max(60).optional(),
    phone: z.string().trim().min(7).max(30).optional(),
    email: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().toLowerCase().email().nullable().optional(),
    ),
    company: optionalText(160),
    photoUrl: optionalText(500),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

export const listVisitsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(VISIT_STATUSES).optional(),
  hostStaffId: z.string().uuid().optional(),
  purposeId: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
  flaggedOnly: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

const visitorInlineFields = {
  visitorId: optionalUuid,
  fullName: z.string().trim().min(2).max(160).optional(),
  idType: z.enum(VISITOR_ID_TYPES).default("NATIONAL_ID"),
  idNumber: z.string().trim().min(3).max(60).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  email: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().toLowerCase().email().nullable().optional(),
  ),
  company: optionalText(160),
};

export const preRegisterVisitSchema = z
  .object({
    ...visitorInlineFields,
    purposeId: z.string().uuid(),
    hostStaffId: optionalUuid,
    hostStudentId: optionalUuid,
    expectedAt: z.coerce.date(),
    vehiclePlate: optionalText(40),
    itemsDeclared: optionalText(300),
    notes: optionalText(600),
  })
  .refine(
    (data) =>
      Boolean(data.visitorId) ||
      Boolean(data.fullName && data.idNumber && data.phone),
    {
      message:
        "Provide an existing visitorId or fullName, idNumber, and phone for the visitor",
      path: ["idNumber"],
    },
  );

export const walkInVisitSchema = z
  .object({
    ...visitorInlineFields,
    purposeId: z.string().uuid(),
    hostStaffId: optionalUuid,
    hostStudentId: optionalUuid,
    badgeNumber: optionalText(40),
    vehiclePlate: optionalText(40),
    itemsDeclared: optionalText(300),
    notes: optionalText(600),
  })
  .refine(
    (data) =>
      Boolean(data.visitorId) ||
      Boolean(data.fullName && data.idNumber && data.phone),
    {
      message:
        "Provide an existing visitorId or fullName, idNumber, and phone for the visitor",
      path: ["idNumber"],
    },
  );

export const checkInVisitSchema = z.object({
  badgeNumber: optionalText(40),
  vehiclePlate: optionalText(40),
  itemsDeclared: optionalText(300),
  notes: optionalText(600),
});

export const checkOutVisitSchema = z.object({
  notes: optionalText(600),
});

export const denyVisitSchema = z.object({
  reason: z.string().trim().min(3).max(400),
});

export const createVisitPurposeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_ -]+$/, "Use letters, numbers, spaces, or underscores"),
  label: z.string().trim().min(2).max(80),
  isActive: z.boolean().default(true),
});

export const updateVisitPurposeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_ -]+$/)
      .optional(),
    label: z.string().trim().min(2).max(80).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

export const addBlacklistSchema = z
  .object({
    visitorId: optionalUuid,
    fullName: z.string().trim().min(2).max(160).optional(),
    idType: z.enum(VISITOR_ID_TYPES).default("NATIONAL_ID"),
    idNumber: z.string().trim().min(3).max(60).optional(),
    phone: z.string().trim().min(7).max(30).optional(),
    reason: z.string().trim().min(3).max(500),
  })
  .refine(
    (data) =>
      Boolean(data.visitorId) ||
      Boolean(data.fullName && data.idNumber && data.phone),
    {
      message: "Select an existing visitor or provide visitor details",
      path: ["visitorId"],
    },
  );

export const createAuthorizedGuardianSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  relationship: z.string().trim().min(2).max(60),
  idNumber: z.string().trim().min(3).max(60),
  phone: z.string().trim().min(7).max(30),
  isActive: z.boolean().default(true),
});

export const updateAuthorizedGuardianSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160).optional(),
    relationship: z.string().trim().min(2).max(60).optional(),
    idNumber: z.string().trim().min(3).max(60).optional(),
    phone: z.string().trim().min(7).max(30).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

export const listPickupsSchema = z.object({
  studentId: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

export const createPickupSchema = z
  .object({
    studentId: z.string().uuid(),
    visitId: optionalUuid,
    reason: z.enum(PICKUP_REASONS),
    verifiedAgainst: z.enum(PICKUP_VERIFICATION_TYPES),
    authorizedGuardianId: optionalUuid,
    pickedUpByName: z.string().trim().min(2).max(160).optional(),
    pickedUpByRelation: z.string().trim().min(2).max(80).optional(),
    pickedUpByIdNumber: optionalText(60),
    pickedUpByPhone: optionalText(30),
    oneTimeAuthNotes: optionalText(500),
    parentContacted: z.boolean().default(false),
    markAttendanceLeftEarly: z.boolean().default(false),
  })
  .refine(
    (data) =>
      data.verifiedAgainst !== "AUTHORIZED_GUARDIAN" ||
      Boolean(data.authorizedGuardianId),
    {
      message: "Select an authorized guardian record for verification",
      path: ["authorizedGuardianId"],
    },
  )
  .refine(
    (data) =>
      data.verifiedAgainst !== "ONE_TIME_AUTHORIZATION" ||
      Boolean(
        data.parentContacted &&
          data.oneTimeAuthNotes &&
          data.pickedUpByName &&
          data.pickedUpByRelation,
      ),
    {
      message:
        "One-time authorization requires collector name, relation, parent contact confirmation, and authorization notes",
      path: ["oneTimeAuthNotes"],
    },
  );

export const updateVisitorSettingsSchema = z
  .object({
    noShowWindowMinutes: z.coerce.number().int().min(5).max(1440).optional(),
    retentionDays: z.coerce.number().int().min(30).max(3650).optional(),
    eodFlagHour: z.coerce.number().int().min(0).max(23).optional(),
    badgePrefix: z
      .string()
      .trim()
      .min(1)
      .max(10)
      .regex(/^[A-Za-z0-9-]+$/)
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one setting to update",
  });

export const visitorReportsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  purposeId: z.string().uuid().optional(),
});
