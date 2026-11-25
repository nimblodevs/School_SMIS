import {
  boolean,
  check,
  date,
  foreignKey,
  integer,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  time,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const roleEnum = pgEnum("Role", [
  "SUPER_ADMIN",
  "ADMIN",
  "BRANCH_ADMIN",
  "MANAGER",
  "TEACHER",
  "STAFF",
  "STUDENT",
  "PARENT",
  "BURSAR",
]);
export const branchAdminTitleEnum = pgEnum("BranchAdminTitle", [
  "HEAD_TEACHER",
  "PRINCIPAL",
  "BRANCH_ADMIN",
]);
export const genderEnum = pgEnum("Gender", ["MALE", "FEMALE", "OTHER"]);
export const parentRelationEnum = pgEnum("ParentRelation", [
  "MOTHER",
  "FATHER",
  "GUARDIAN",
]);
export const staffModuleEnum = pgEnum("StaffModule", [
  "STUDENTS",
  "ATTENDANCE",
  "TIMETABLE",
  "EXAMS",
  "CBC",
  "FEES",
  "FINANCE",
  "PROCUREMENT",
  "STORES",
  "REPORTS",
  "LIBRARY",
  "COCURRICULAR",
  "VISITORS",
  "STUDENT_TRANSITIONS",
  "STAFF_MANAGEMENT",
]);
export const auditActionEnum = pgEnum("AuditAction", [
  "CREATE",
  "UPDATE",
  "DELETE",
  "AUTH_LOGIN_SUCCESS",
  "AUTH_LOGIN_FAILED",
  "AUTH_REFRESH_TOKEN_REUSE",
  "AUTH_LOGOUT",
  "PASSWORD_CHANGED",
  "PASSWORD_CHANGE_FAILED",
  "ACCOUNT_LOCKED",
  "IMPERSONATION_STARTED",
  "IMPERSONATED_ACTION",
  "IMPERSONATION_ENDED",
  "PAYMENT_RECORDED",
  "PAYMENT_ALLOCATED",
  "PAYMENT_REFUNDED",
  "INVOICE_ISSUED",
  "PAYROLL_PROCESSED",
  "INVITE",
  "STATUTORY_VIEW",
  "STAFF_STATUS_CHANGE",
  "LEAVE_DECISION",
  "CONTRACT_CHANGE",
  "ACCOUNT_CHANGE",
  "JOURNAL_POSTED",
  "JOURNAL_REVERSED",
  "PERIOD_LOCKED",
  "BUDGET_APPROVED",
  "EXPENSE_DECISION",
  "SUPPLIER_BANK_CHANGE",
  "REQUISITION_DECISION",
  "PO_APPROVED",
  "GOODS_RECEIVED",
  "SUPPLIER_INVOICE_POSTED",
  "SUPPLIER_PAYMENT_RELEASED",
  "STOCK_MOVEMENT",
  "STOCKTAKE_POSTED",
  "ASSET_CHANGE",
]);
export const bloodGroupEnum = pgEnum("BloodGroup", [
  "A_POSITIVE",
  "A_NEGATIVE",
  "B_POSITIVE",
  "B_NEGATIVE",
  "AB_POSITIVE",
  "AB_NEGATIVE",
  "O_POSITIVE",
  "O_NEGATIVE",
]);
export const admissionApplicationStatusEnum = pgEnum(
  "AdmissionApplicationStatus",
  [
    "SUBMITTED",
    "RESUBMITTED",
    "UNDER_REVIEW",
    "RETURNED",
    "ACCEPTED",
    "WAITLISTED",
    "REJECTED",
    "WITHDRAWN",
    "ENROLLED",
  ],
);
export const enrollmentStatusEnum = pgEnum("EnrollmentStatus", [
  "ACTIVE",
  "COMPLETED",
  "TRANSFERRED",
  "GRADUATED",
  "WITHDRAWN",
]);
export const studentLifecycleStatusEnum = pgEnum("StudentLifecycleStatus", [
  "ACTIVE",
  "SUSPENDED",
  "GRADUATED",
  "TRANSFERRED_OUT",
  "WITHDRAWN",
  "EXPELLED",
]);
export const transitionEventTypeEnum = pgEnum("TransitionEventType", [
  "PROMOTION",
  "REPETITION",
  "SUSPENSION",
  "EXPULSION",
  "WITHDRAWAL",
  "TRANSFER_OUT",
  "TRANSFER_IN",
  "GRADUATION",
  "REINSTATEMENT",
  "RE_ADMISSION",
  "REVERSAL",
]);
export const exitClearanceStatusEnum = pgEnum("ExitClearanceStatus", [
  "PENDING",
  "CLEARED",
  "WAIVED",
]);
export const exitClearanceDepartmentEnum = pgEnum("ExitClearanceDepartment", [
  "FEES",
  "LIBRARY",
  "STORES",
  "BOARDING",
  "TEXTBOOKS",
  "OTHER",
]);
export const promotionRunStatusEnum = pgEnum("PromotionRunStatus", [
  "DRAFT",
  "APPROVED",
  "EXECUTED",
  "ROLLED_BACK",
]);
export const promotionDecisionEnum = pgEnum("PromotionDecision", [
  "PROMOTE",
  "REPEAT",
  "GRADUATE",
  "HOLD",
  "EXCLUDE",
]);
export const transitionFeePolicyEnum = pgEnum("TransitionFeePolicy", [
  "WARN",
  "BLOCK",
  "IGNORE",
]);
export const curriculumEnum = pgEnum("Curriculum", [
  "KCSE",
  "CBC",
  "CAMBRIDGE",
  "IB",
]);
export const curriculumFrameworkStatusEnum = pgEnum(
  "CurriculumFrameworkStatus",
  ["DRAFT", "ACTIVE", "ARCHIVED", "LEGACY"],
);
export const weekdayEnum = pgEnum("Weekday", [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
]);
export const attendanceStatusEnum = pgEnum("AttendanceStatus", [
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "LEFT_EARLY",
  "SUSPENDED",
  "NOT_ENROLLED",
]);
export const attendanceSessionTypeEnum = pgEnum("AttendanceSessionType", [
  "DAILY",
  "LESSON",
]);
export const attendanceSessionStatusEnum = pgEnum("AttendanceSessionStatus", [
  "OPEN",
  "SUBMITTED",
  "LOCKED",
]);
export const attendanceRecordStatusEnum = pgEnum("AttendanceRecordStatus", [
  "UNMARKED",
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "LEFT_EARLY",
  "SUSPENDED",
  "NOT_ENROLLED",
]);
export const absenceRequestStatusEnum = pgEnum("AbsenceRequestStatus", [
  "PENDING",
  "APPROVED",
  "REJECTED",
]);
export const attendanceCorrectionStatusEnum = pgEnum(
  "AttendanceCorrectionStatus",
  ["PENDING", "APPROVED", "REJECTED"],
);
export const staffAttendanceStatusEnum = pgEnum("StaffAttendanceStatus", [
  "PRESENT",
  "ABSENT",
  "LATE",
  "ON_LEAVE",
]);
export const attendanceAlertTypeEnum = pgEnum("AttendanceAlertType", [
  "UNSUBMITTED_SESSION",
  "CONSECUTIVE_ABSENCE",
  "CHRONIC_ABSENCE",
]);
export const attendanceAlertStatusEnum = pgEnum("AttendanceAlertStatus", [
  "OPEN",
  "ACKNOWLEDGED",
  "RESOLVED",
]);
export const schoolClosureTypeEnum = pgEnum("SchoolClosureType", [
  "HOLIDAY",
  "CLOSURE",
  "MIDTERM_BREAK",
]);
export const timetablePeriodTypeEnum = pgEnum("TimetablePeriodType", [
  "LESSON",
  "BREAK",
  "LUNCH",
  "ASSEMBLY",
  "GAMES",
]);
export const timetableRoomTypeEnum = pgEnum("TimetableRoomType", [
  "CLASSROOM",
  "LAB",
  "HALL",
  "FIELD",
  "LIBRARY",
  "ICT",
]);
export const teacherAvailabilityStatusEnum = pgEnum(
  "TeacherAvailabilityStatus",
  ["AVAILABLE", "UNAVAILABLE", "PREFERRED_OFF"],
);
export const teacherAvailabilityApprovalEnum = pgEnum(
  "TeacherAvailabilityApprovalStatus",
  ["PENDING", "APPROVED", "REJECTED"],
);
export const timetableVersionStatusEnum = pgEnum("TimetableVersionStatus", [
  "DRAFT",
  "PUBLISHED",
  "ARCHIVED",
]);
export const substitutionStatusEnum = pgEnum("SubstitutionStatus", [
  "PENDING",
  "ASSIGNED",
  "NO_COVER_NEEDED",
]);
export const timetableChangeActionEnum = pgEnum("TimetableChangeAction", [
  "CREATED",
  "UPDATED",
  "MOVED",
  "SWAPPED",
  "DELETED",
  "LOCKED",
  "UNLOCKED",
  "PUBLISHED",
  "ARCHIVED",
]);
export const assessmentTypeEnum = pgEnum("AssessmentType", [
  "DIAGNOSTIC",
  "FORMATIVE",
  "SCHOOL_BASED_ASSESSMENT",
  "PROJECT",
  "PRACTICAL",
  "OBSERVATION",
  "PORTFOLIO",
  "ORAL",
  "WRITTEN",
  "PERFORMANCE",
  "NATIONAL_ASSESSMENT",
]);
export const competencyLevelEnum = pgEnum("CompetencyLevel", [
  "EXCEEDING_EXPECTATION",
  "MEETING_EXPECTATION",
  "APPROACHING_EXPECTATION",
  "BELOW_EXPECTATION",
]);
export const invoiceStatusEnum = pgEnum("InvoiceStatus", [
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
]);
export const allocationStatusEnum = pgEnum("AllocationStatus", [
  "ACTIVE",
  "REVERSED",
]);
export const creditNoteStatusEnum = pgEnum("CreditNoteStatus", [
  "ISSUED",
  "PARTIALLY_APPLIED",
  "APPLIED",
  "REFUNDED",
  "VOIDED",
]);
export const refundStatusEnum = pgEnum("RefundStatus", [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);
export const feeReminderProviderEnum = pgEnum("FeeReminderProvider", [
  "GMAIL",
  "OUTLOOK",
]);
export const feeReminderStatusEnum = pgEnum("FeeReminderStatus", [
  "PENDING",
  "SENT",
  "FAILED",
  "SKIPPED",
]);
export const creditNoteReasonEnum = pgEnum("CreditNoteReason", [
  "OVERPAYMENT",
  "REFUND",
  "REVERSAL",
  "ADJUSTMENT",
  "WRONG_INVOICE",
  "DUPLICATE",
  "CHARGEBACK",
]);
export const paymentMethodEnum = pgEnum("PaymentMethod", [
  "MPESA",
  "CASH",
  "CHEQUE",
  "BANK_DEPOSIT",
  "BANK_TRANSFER",
  "CARD",
]);
export const paymentStatusEnum = pgEnum("PaymentStatus", [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "REFUNDED",
]);
export const ledgerDirectionEnum = pgEnum("LedgerDirection", [
  "DEBIT",
  "CREDIT",
]);
export const allowanceApplicabilityEnum = pgEnum("AllowanceApplicability", [
  "ALL_EMPLOYEES",
  "TEACHERS",
  "STAFF",
  "JOB_GROUP",
]);
export const loanStatusEnum = pgEnum("LoanStatus", [
  "ACTIVE",
  "PARTIALLY_PAID",
  "COMPLETED",
  "DEFAULTED",
]);
export const loanRequestStatusEnum = pgEnum("LoanRequestStatus", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);
export const loanSourceTypeEnum = pgEnum("LoanSourceType", [
  "SCHOOL",
  "BANK",
  "SACCO",
  "OTHER",
]);
export const payrollStatusEnum = pgEnum("PayrollStatus", [
  "PENDING",
  "DRAFT",
  "PROCESSING",
  "PENDING_APPROVAL",
  "APPROVED",
  "PAID",
]);
export const contractTypeEnum = pgEnum("ContractType", [
  "PERMANENT",
  "CONTRACT",
  "FIXED_TERM",
  "CASUAL",
  "INTERNSHIP",
]);
export const leaveStatusEnum = pgEnum("LeaveStatus", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);
export const resignationStatusEnum = pgEnum("ResignationStatus", [
  "PENDING",
  "REVIEWED",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
]);
export const libraryBookCopyStatusEnum = pgEnum("LibraryBookCopyStatus", [
  "AVAILABLE",
  "ISSUED",
  "RESERVED",
  "LOST",
  "DAMAGED",
  "MAINTENANCE",
]);
export const libraryLoanStatusEnum = pgEnum("LibraryLoanStatus", [
  "ISSUED",
  "RETURNED",
  "OVERDUE",
  "LOST",
]);
export const libraryBorrowerTypeEnum = pgEnum("LibraryBorrowerType", [
  "STUDENT",
  "TEACHER",
  "STAFF",
]);
export const staffCategoryEnum = pgEnum("StaffCategory", [
  "TEACHING",
  "ADMIN",
  "SUPPORT",
]);
export const staffLifecycleStatusEnum = pgEnum("StaffLifecycleStatus", [
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "RESIGNED",
  "RETIRED",
  "TERMINATED",
  "DECEASED",
]);
export const staffEmployerTypeEnum = pgEnum("StaffEmployerType", [
  "TSC",
  "BOM",
  "PRIVATE",
  "CONTRACT",
  "VOLUNTEER",
]);
export const staffEmploymentContractTypeEnum = pgEnum(
  "StaffEmploymentContractType",
  ["PERMANENT", "FIXED_TERM", "PART_TIME", "TEMPORARY"],
);
export const staffQualificationTypeEnum = pgEnum("StaffQualificationType", [
  "DEGREE",
  "DIPLOMA",
  "CERTIFICATE",
  "PROFESSIONAL",
]);
export const staffSpecializationLevelEnum = pgEnum("StaffSpecializationLevel", [
  "PRIMARY",
  "SECONDARY",
]);
export const staffRoleTypeEnum = pgEnum("StaffRoleType", [
  "CLASS_TEACHER",
  "HOD",
  "PATRON",
  "COACH",
  "BOARDING_MASTER",
  "EXAMS_OFFICER",
  "OTHER",
]);
export const staffDocumentTypeEnum = pgEnum("StaffDocumentType", [
  "CONTRACT",
  "ID_COPY",
  "CERTIFICATE",
  "APPOINTMENT_LETTER",
  "OTHER",
]);
export const staffApprovalStatusEnum = pgEnum("StaffApprovalStatus", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXECUTED",
]);

export const schools = pgTable(
  "schools",
  {
    id: uuid("id").primaryKey(),
    schoolName: text("school_name").notNull(),
    schoolCode: text("school_code").notNull(),
    schoolSlug: text("school_slug").notNull(),
    schoolNemisNo: text("school_nemis_no"),
    schoolKraPin: text("school_kra_pin"),
    schoolMotto: text("school_motto").notNull(),
    visionStatement: text("vision_statement").notNull(),
    missionStatement: text("mission_statement").notNull(),
    schoolType: text("school_type").notNull(),
    schoolLocation: jsonb("school_location"),
    officialPhone: text("official_phone").notNull(),
    schoolEmail: text("school_email").notNull(),
    website: text("website").notNull().default(""),
    headOfficeAddress: text("head_office_address").notNull().default(""),
    logoObjectKey: text("logo_object_key"),
    logoContentType: text("logo_content_type"),
    isActive: boolean("is_active").notNull().default(true),
    nextTeacherSequence: integer("next_teacher_sequence").notNull().default(0),
    nextStaffSequence: integer("next_staff_sequence").notNull().default(0),
    nextStudentSequence: integer("next_student_sequence").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("schools_school_code_unique").on(table.schoolCode),
    uniqueIndex("schools_school_slug_unique").on(table.schoolSlug),
    uniqueIndex("schools_school_nemis_no_unique")
      .on(table.schoolNemisNo)
      .where(
        sql`${table.schoolNemisNo} IS NOT NULL AND ${table.schoolNemisNo} <> ''`,
      ),
    uniqueIndex("schools_school_kra_pin_unique")
      .on(table.schoolKraPin)
      .where(
        sql`${table.schoolKraPin} IS NOT NULL AND ${table.schoolKraPin} <> ''`,
      ),
    uniqueIndex("schools_official_phone_nonempty_unique")
      .on(table.officialPhone)
      .where(sql`${table.officialPhone} <> ''`),
    uniqueIndex("schools_school_email_normalized_unique")
      .on(sql`lower(btrim(${table.schoolEmail}))`)
      .where(sql`btrim(${table.schoolEmail}) <> ''`),
    index("schools_school_name_idx").on(table.schoolName),
  ],
);

export const schoolBranches = pgTable(
  "school_branches",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    county: text("county").notNull(),
    subCounty: text("sub_county").notNull(),
    ward: text("ward").notNull(),
    area: text("area").notNull(),
    latitude: text("latitude").notNull().default(""),
    longitude: text("longitude").notNull().default(""),
    nearestLandmark: text("nearest_landmark").notNull().default(""),
    branchAdminName: text("branch_admin_name").notNull().default(""),
    branchAdminTitle: branchAdminTitleEnum("branch_admin_title"),
    branchAdminEmail: text("branch_admin_email").notNull().default(""),
    branchAdminMobile: text("branch_admin_mobile").notNull().default(""),
    branchAdminAlternativeMobile: text("branch_admin_alternative_mobile")
      .notNull()
      .default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_branches_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("school_branches_admin_email_normalized_unique")
      .on(sql`lower(btrim(${table.branchAdminEmail}))`)
      .where(sql`btrim(${table.branchAdminEmail}) <> ''`),
    index("school_branches_school_id_idx").on(table.schoolId),
  ],
);

export const schoolContactEmails = pgTable(
  "school_contact_emails",
  {
    email: text("email").primaryKey(),
    sourceType: text("source_type").notNull(),
    sourceId: uuid("source_id").notNull(),
  },
  (table) => [
    uniqueIndex("school_contact_emails_source_unique").on(
      table.sourceType,
      table.sourceId,
    ),
  ],
);

export const schoolOwnerships = pgTable(
  "school_ownerships",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    ownershipType: text("ownership_type").notNull(),
    schoolAdminName: text("school_admin_name").notNull(),
    schoolAdminEmail: text("school_admin_email").notNull(),
    schoolAdminMobile: text("school_admin_mobile").notNull(),
    alternativeMobile: text("alternative_mobile").notNull().default(""),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_ownerships_one_primary_per_school_unique")
      .on(table.schoolId)
      .where(sql`${table.isPrimary}`),
    index("school_ownerships_school_id_idx").on(table.schoolId),
  ],
);

export const jobGroups = pgTable(
  "job_groups",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("job_groups_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("job_groups_school_code_unique").on(table.schoolId, table.code),
    index("job_groups_school_id_idx").on(table.schoolId),
  ],
);

export const schoolDocuments = pgTable(
  "school_documents",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id"),
    documentType: text("document_type").notNull(),
    originalName: text("original_name").notNull(),
    contentType: text("content_type").notNull(),
    objectKey: text("object_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "school_documents_branch_school_fk",
    }).onDelete("cascade"),
    index("school_documents_school_id_idx").on(table.schoolId),
    index("school_documents_branch_id_idx").on(table.branchId),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey(),
    fullName: text("full_name").notNull(),
    username: text("username"),
    email: text("email").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("ADMIN"),
    schoolId: uuid("school_id").references(() => schools.id, {
      onDelete: "set null",
    }),
    branchId: uuid("branch_id"),
    branchAdminTitle: branchAdminTitleEnum("branch_admin_title"),
    isActive: boolean("is_active").notNull().default(true),
    mustChangePassword: boolean("must_change_password")
      .notNull()
      .default(false),
    authProvider: text("auth_provider").notNull().default("LOCAL"),
    googleSubject: text("google_subject"),
    currentSessionId: uuid("current_session_id"),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    lastLoginIp: text("last_login_ip"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "users_branch_school_fk",
    }),
    uniqueIndex("users_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("users_email_unique").on(table.email),
    uniqueIndex("users_username_unique").on(table.username),
    uniqueIndex("users_phone_unique").on(table.phone),
    uniqueIndex("users_google_subject_unique").on(table.googleSubject),
    index("users_school_id_idx").on(table.schoolId),
  ],
);

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("auth_sessions_token_hash_unique").on(table.tokenHash),
    index("auth_sessions_user_id_idx").on(table.userId),
    index("auth_sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const authChallenges = pgTable(
  "auth_challenges",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("auth_challenges_user_purpose_idx").on(table.userId, table.purpose),
    index("auth_challenges_expires_at_idx").on(table.expiresAt),
  ],
);

export const schoolUserMemberships = pgTable(
  "school_user_memberships",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_user_memberships_user_school_unique").on(
      table.userId,
      table.schoolId,
    ),
    index("school_user_memberships_school_id_idx").on(table.schoolId),
  ],
);

export const schoolSettings = pgTable(
  "school_settings",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    mpesaShortcode: text("mpesa_shortcode"),
    mpesaEnabled: boolean("mpesa_enabled").notNull().default(false),
    finalClassLevelId: uuid("final_class_level_id").references(
      () => classLevels.id,
      { onDelete: "set null" },
    ),
    transitionFeePolicy: transitionFeePolicyEnum("transition_fee_policy")
      .notNull()
      .default("WARN"),
    promotionRollbackWindowHours: integer("promotion_rollback_window_hours")
      .notNull()
      .default(72),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_settings_school_id_unique").on(table.schoolId),
    uniqueIndex("school_settings_mpesa_shortcode_unique").on(
      table.mpesaShortcode,
    ),
    check(
      "school_settings_rollback_window_check",
      sql`${table.promotionRollbackWindowHours} >= 0 AND ${table.promotionRollbackWindowHours} <= 720`,
    ),
  ],
);

export const userPasswordHistory = pgTable(
  "user_password_history",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("user_password_history_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const passwordResetOtps = pgTable(
  "password_reset_otps",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    challengeTokenHash: text("challenge_token_hash"),
    purpose: text("purpose").notNull(),
    isResend: boolean("is_resend").notNull().default(false),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("password_reset_otps_user_purpose_created_idx").on(
      table.userId,
      table.purpose,
      table.createdAt,
    ),
    uniqueIndex("password_reset_otps_challenge_token_unique").on(
      table.challengeTokenHash,
    ),
  ],
);

export const refreshSessions = pgTable(
  "refresh_sessions",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    familyId: uuid("family_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    replacedById: text("replaced_by_id"),
    reusedAt: timestamp("reused_at", { withTimezone: true }),
    isImpersonated: boolean("is_impersonated").notNull().default(false),
    impersonatedUserId: uuid("impersonated_user_id").references(
      () => users.id,
      {
        onDelete: "set null",
      },
    ),
    actorSessionId: uuid("actor_session_id"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("refresh_sessions_token_hash_unique").on(table.tokenHash),
    index("refresh_sessions_user_id_idx").on(table.userId),
    index("refresh_sessions_family_id_idx").on(table.familyId),
  ],
);

export const staffModuleAccess = pgTable(
  "staff_module_access",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    module: staffModuleEnum("module").notNull(),
    canViewStatutory: boolean("can_view_statutory").notNull().default(false),
    grantedById: uuid("granted_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_module_access_user_module_unique").on(
      table.userId,
      table.module,
    ),
    index("staff_module_access_school_id_idx").on(table.schoolId),
  ],
);

function employeeProfileColumns() {
  return {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    nationalIdNumber: text("national_id_number"),
    passportNumber: text("passport_number"),
    employeeKey: text("employee_key")
      .notNull()
      .references(() => employeeNumbers.ownerKey),
    nssfNumber: text("nssf_number"),
    kraPin: text("kra_pin"),
    shaNumber: text("sha_number"),
    jobGroupId: uuid("job_group_id").references(() => jobGroups.id),
    hireDate: timestamp("hire_date", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  };
}

export const teachers = pgTable(
  "teachers",
  employeeProfileColumns(),
  (table) => [
    uniqueIndex("teachers_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "teachers_branch_school_fk",
    }),
    foreignKey({
      columns: [table.userId, table.schoolId],
      foreignColumns: [users.id, users.schoolId],
      name: "teachers_user_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.jobGroupId, table.schoolId],
      foreignColumns: [jobGroups.id, jobGroups.schoolId],
      name: "teachers_job_group_school_fk",
    }),
    uniqueIndex("teachers_user_id_unique").on(table.userId),
    uniqueIndex("teachers_employee_key_unique").on(table.employeeKey),
    index("teachers_school_id_idx").on(table.schoolId),
    uniqueIndex("teachers_school_nssf_unique").on(
      table.schoolId,
      table.nssfNumber,
    ),
    uniqueIndex("teachers_school_kra_unique").on(table.schoolId, table.kraPin),
    uniqueIndex("teachers_school_sha_unique").on(
      table.schoolId,
      table.shaNumber,
    ),
    uniqueIndex("teachers_school_national_id_unique").on(
      table.schoolId,
      table.nationalIdNumber,
    ),
    uniqueIndex("teachers_school_passport_unique").on(
      table.schoolId,
      table.passportNumber,
    ),
  ],
);

export const staff = pgTable(
  "staff",
  {
    ...employeeProfileColumns(),
    department: text("department").notNull(),
    jobTitle: text("job_title").notNull(),
  },
  (table) => [
    uniqueIndex("staff_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "staff_branch_school_fk",
    }),
    foreignKey({
      columns: [table.userId, table.schoolId],
      foreignColumns: [users.id, users.schoolId],
      name: "staff_user_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.jobGroupId, table.schoolId],
      foreignColumns: [jobGroups.id, jobGroups.schoolId],
      name: "staff_job_group_school_fk",
    }),
    uniqueIndex("staff_user_id_unique").on(table.userId),
    uniqueIndex("staff_employee_key_unique").on(table.employeeKey),
    index("staff_school_id_idx").on(table.schoolId),
    uniqueIndex("staff_school_nssf_unique").on(
      table.schoolId,
      table.nssfNumber,
    ),
    uniqueIndex("staff_school_kra_unique").on(table.schoolId, table.kraPin),
    uniqueIndex("staff_school_sha_unique").on(table.schoolId, table.shaNumber),
    uniqueIndex("staff_school_national_id_unique").on(
      table.schoolId,
      table.nationalIdNumber,
    ),
    uniqueIndex("staff_school_passport_unique").on(
      table.schoolId,
      table.passportNumber,
    ),
  ],
);

export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id"),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    nationalIdNumber: text("national_id_number"),
    passportNumber: text("passport_number"),
    birthCertificateNumber: text("birth_certificate_number"),
    admissionNo: text("admission_no"),
    dateOfBirth: date("date_of_birth"),
    gender: genderEnum("gender"),
    bloodGroup: bloodGroupEnum("blood_group"),
    admissionDate: date("admission_date").notNull().defaultNow(),
    lifecycleStatus: studentLifecycleStatusEnum("lifecycle_status")
      .notNull()
      .default("ACTIVE"),
    isRepeating: boolean("is_repeating").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    isSuspended: boolean("is_suspended").notNull().default(false),
    suspensionReason: text("suspension_reason"),
    suspendedAt: timestamp("suspended_at", { withTimezone: true }),
    suspendedBy: uuid("suspended_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "students_branch_school_fk",
    }),
    uniqueIndex("students_user_id_unique").on(table.userId),
    index("students_school_id_idx").on(table.schoolId),
    uniqueIndex("students_school_admission_no_unique").on(
      table.schoolId,
      table.admissionNo,
    ),
    uniqueIndex("students_school_national_id_unique").on(
      table.schoolId,
      table.nationalIdNumber,
    ),
    uniqueIndex("students_school_birth_certificate_unique").on(
      table.schoolId,
      table.birthCertificateNumber,
    ),
    uniqueIndex("students_school_passport_unique").on(
      table.schoolId,
      table.passportNumber,
    ),
    uniqueIndex("students_id_school_unique").on(table.id, table.schoolId),
  ],
);

export const parents = pgTable(
  "parents",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    nationalIdNumber: text("national_id_number"),
    passportNumber: text("passport_number"),
    phone: text("phone"),
    email: text("email"),
    relation: parentRelationEnum("relation"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("parents_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("parents_user_id_unique").on(table.userId),
    index("parents_school_id_idx").on(table.schoolId),
    uniqueIndex("parents_school_national_id_unique").on(
      table.schoolId,
      table.nationalIdNumber,
    ),
    uniqueIndex("parents_school_phone_unique").on(table.schoolId, table.phone),
    uniqueIndex("parents_school_email_unique").on(table.schoolId, table.email),
    uniqueIndex("parents_school_passport_unique").on(
      table.schoolId,
      table.passportNumber,
    ),
  ],
);

export const parentStudents = pgTable(
  "student_parents",
  {
    parentId: uuid("parent_id")
      .notNull()
      .references(() => parents.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    isPrimaryContact: boolean("is_primary_contact").notNull().default(false),
    isFinanciallyResponsible: boolean("is_financially_responsible")
      .notNull()
      .default(false),
    canPickUp: boolean("can_pick_up").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.studentId, table.parentId] })],
);

export const employeeNumbers = pgTable(
  "employee_numbers",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    employeeNo: text("employee_no").notNull(),
    ownerKey: text("owner_key").notNull(),
  },
  (table) => [
    uniqueIndex("employee_numbers_school_employee_no_unique").on(
      table.schoolId,
      table.employeeNo,
    ),
    uniqueIndex("employee_numbers_owner_key_unique").on(table.ownerKey),
  ],
);

export const systemSequences = pgTable("system_sequences", {
  key: text("key").primaryKey(),
  nextSchoolCode: integer("next_school_code").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey(),
    action: auditActionEnum("action").notNull(),
    actorId: uuid("actor_id"),
    schoolId: uuid("school_id").references(() => schools.id, {
      onDelete: "set null",
    }),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    traceId: text("trace_id").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_logs_school_id_idx").on(table.schoolId),
    index("audit_logs_entity_type_entity_id_idx").on(
      table.entityType,
      table.entityId,
    ),
    index("audit_logs_action_created_at_idx").on(table.action, table.createdAt),
  ],
);

export const activationTokens = pgTable(
  "activation_tokens",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    isUsed: boolean("is_used").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("activation_tokens_token_hash_unique").on(table.tokenHash),
    index("activation_tokens_user_expires_idx").on(
      table.userId,
      table.expiresAt,
    ),
  ],
);

export const admissionSequences = pgTable(
  "admission_sequences",
  {
    schoolId: uuid("school_id").notNull(),
    year: integer("year").notNull(),
    nextVal: integer("next_val").notNull().default(1),
  },
  (table) => [primaryKey({ columns: [table.schoolId, table.year] })],
);

export const admissionApplicationSequences = pgTable(
  "admission_application_sequences",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    year: integer("year").notNull(),
    nextVal: integer("next_val").notNull().default(1),
  },
  (table) => [primaryKey({ columns: [table.schoolId, table.year] })],
);

export const fileUploads = pgTable(
  "file_uploads",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    fileName: text("file_name").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull(),
    storageBucket: text("storage_bucket").notNull(),
    url: text("url"),
    relatedType: text("related_type"),
    relatedId: text("related_id"),
    uploadedById: uuid("uploaded_by_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("file_uploads_related_idx").on(table.relatedType, table.relatedId),
  ],
);

export const backgroundJobs = pgTable(
  "background_jobs",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id").references(() => schools.id),
    type: text("type").notNull(),
    status: text("status").notNull().default("QUEUED"),
    payload: jsonb("payload").notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    availableAt: timestamp("available_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    error: text("error"),
    result: jsonb("result"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("background_jobs_status_available_idx").on(
      table.status,
      table.availableAt,
    ),
    index("background_jobs_school_type_status_idx").on(
      table.schoolId,
      table.type,
      table.status,
    ),
  ],
);

export const admissionApplications = pgTable(
  "admission_applications",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    applicationNo: text("application_no").notNull(),
    academicYearId: uuid("academic_year_id").notNull(),
    requestedStreamId: uuid("requested_stream_id").notNull(),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    previousSchool: text("previous_school"),
    meanGrade: text("mean_grade"),
    nationalIdNumber: text("national_id_number"),
    birthCertificateNumber: text("birth_certificate_number").notNull(),
    passportNumber: text("passport_number"),
    dateOfBirth: date("date_of_birth").notNull(),
    gender: genderEnum("gender").notNull(),
    guardianFirstName: text("guardian_first_name"),
    guardianMiddleName: text("guardian_middle_name"),
    guardianLastName: text("guardian_last_name"),
    guardianPhone: text("guardian_phone"),
    guardianEmail: text("guardian_email"),
    guardianRelation: parentRelationEnum("guardian_relation"),
    guardianNationalIdNumber: text("guardian_national_id_number"),
    guardianPassportNumber: text("guardian_passport_number"),
    status: admissionApplicationStatusEnum("status")
      .notNull()
      .default("SUBMITTED"),
    notes: text("notes"),
    createdById: uuid("created_by_id").notNull(),
    reviewedById: uuid("reviewed_by_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    convertedStudentId: uuid("converted_student_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
    }),
    foreignKey({
      columns: [table.requestedStreamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
    }),
    foreignKey({
      columns: [table.convertedStudentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "admission_applications_converted_student_school_fk",
    }),
    uniqueIndex("admission_applications_school_application_no_unique").on(
      table.schoolId,
      table.applicationNo,
    ),
    uniqueIndex("admission_applications_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("admission_applications_converted_student_school_unique").on(
      table.convertedStudentId,
      table.schoolId,
    ),
    index("admission_applications_school_status_created_idx").on(
      table.schoolId,
      table.status,
      table.createdAt,
    ),
    index("admission_applications_school_year_idx").on(
      table.schoolId,
      table.academicYearId,
    ),
  ],
);

export const admissionApplicationEvents = pgTable(
  "admission_application_events",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    applicationId: uuid("application_id").notNull(),
    actorId: uuid("actor_id").notNull(),
    fromStatus: admissionApplicationStatusEnum("from_status"),
    toStatus: admissionApplicationStatusEnum("to_status").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.applicationId, table.schoolId],
      foreignColumns: [
        admissionApplications.id,
        admissionApplications.schoolId,
      ],
      name: "admission_app_events_application_school_fk",
      onDelete: "cascade",
    }),
    index("admission_app_events_school_application_created_idx").on(
      table.schoolId,
      table.applicationId,
      table.createdAt,
    ),
  ],
);

export const academicYears = pgTable(
  "academic_years",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    isCurrent: boolean("is_current").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("academic_years_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    uniqueIndex("academic_years_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("academic_years_one_current_per_school_unique")
      .on(table.schoolId)
      .where(sql`${table.isCurrent}`),
    check(
      "academic_years_date_range_check",
      sql`${table.endDate} >= ${table.startDate}`,
    ),
    index("academic_years_school_id_idx").on(table.schoolId),
  ],
);

export const terms = pgTable(
  "terms",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
  },
  (table) => [
    uniqueIndex("terms_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "terms_academic_year_school_fk",
    }),
    uniqueIndex("terms_academic_year_name_unique").on(
      table.academicYearId,
      table.name,
    ),
    check(
      "terms_date_range_check",
      sql`${table.endDate} >= ${table.startDate}`,
    ),
    index("terms_school_id_idx").on(table.schoolId),
  ],
);

export const curriculumFrameworks = pgTable(
  "curriculum_frameworks",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    code: text("code").notNull(),
    name: text("name").notNull(),
    version: text("version"),
    startYear: integer("start_year"),
    endYear: integer("end_year"),
    status: curriculumFrameworkStatusEnum("status").notNull().default("ACTIVE"),
    isDefault: boolean("is_default").notNull().default(false),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("curriculum_frameworks_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("curriculum_frameworks_school_code_unique").on(
      table.schoolId,
      table.code,
    ),
    index("curriculum_frameworks_school_id_idx").on(table.schoolId),
  ],
);

export const educationLevels = pgTable(
  "education_levels",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    curriculumFrameworkId: uuid("curriculum_framework_id")
      .notNull()
      .references(() => curriculumFrameworks.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    parentId: uuid("parent_id"),
  },
  (table) => [
    uniqueIndex("education_levels_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("education_levels_id_framework_unique").on(
      table.id,
      table.curriculumFrameworkId,
    ),
    uniqueIndex("education_levels_framework_code_unique").on(
      table.curriculumFrameworkId,
      table.code,
    ),
    foreignKey({
      columns: [table.curriculumFrameworkId, table.schoolId],
      foreignColumns: [curriculumFrameworks.id, curriculumFrameworks.schoolId],
      name: "education_levels_framework_school_fk",
    }),
    foreignKey({
      columns: [table.parentId, table.curriculumFrameworkId],
      foreignColumns: [table.id, table.curriculumFrameworkId],
      name: "education_levels_parent_framework_fk",
    }),
    index("education_levels_school_id_idx").on(table.schoolId),
  ],
);

export const grades = pgTable(
  "grades",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    curriculumFrameworkId: uuid("curriculum_framework_id")
      .notNull()
      .references(() => curriculumFrameworks.id),
    educationLevelId: uuid("education_level_id")
      .notNull()
      .references(() => educationLevels.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("grades_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("grades_framework_code_unique").on(
      table.curriculumFrameworkId,
      table.code,
    ),
    foreignKey({
      columns: [table.curriculumFrameworkId, table.schoolId],
      foreignColumns: [curriculumFrameworks.id, curriculumFrameworks.schoolId],
      name: "grades_framework_school_fk",
    }),
    foreignKey({
      columns: [table.educationLevelId, table.schoolId],
      foreignColumns: [educationLevels.id, educationLevels.schoolId],
      name: "grades_education_level_school_fk",
    }),
    index("grades_school_id_idx").on(table.schoolId),
  ],
);

export const pathways = pgTable(
  "pathways",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    curriculumFrameworkId: uuid("curriculum_framework_id")
      .notNull()
      .references(() => curriculumFrameworks.id),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    active: boolean("active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("pathways_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("pathways_framework_code_unique").on(
      table.curriculumFrameworkId,
      table.code,
    ),
    foreignKey({
      columns: [table.curriculumFrameworkId, table.schoolId],
      foreignColumns: [curriculumFrameworks.id, curriculumFrameworks.schoolId],
      name: "pathways_framework_school_fk",
    }),
    index("pathways_school_id_idx").on(table.schoolId),
  ],
);

export const classLevels = pgTable(
  "class_levels",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    curriculum: curriculumEnum("curriculum").notNull().default("KCSE"),
    sortOrder: integer("sort_order").notNull().default(0),
    isFinal: boolean("is_final").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("class_levels_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("class_levels_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    index("class_levels_school_id_idx").on(table.schoolId),
  ],
);

export const streams = pgTable(
  "streams",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    classLevelId: uuid("class_level_id")
      .notNull()
      .references(() => classLevels.id),
    gradeId: uuid("grade_id").references(() => grades.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.classLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "streams_class_level_school_fk",
    }),
    foreignKey({
      columns: [table.gradeId, table.schoolId],
      foreignColumns: [grades.id, grades.schoolId],
      name: "streams_grade_school_fk",
    }),
    uniqueIndex("streams_class_level_name_unique").on(
      table.classLevelId,
      table.name,
    ),
    uniqueIndex("streams_id_school_unique").on(table.id, table.schoolId),
    index("streams_school_id_idx").on(table.schoolId),
  ],
);

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    curriculum: curriculumEnum("curriculum").notNull().default("KCSE"),
  },
  (table) => [
    uniqueIndex("subjects_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("subjects_school_code_unique").on(table.schoolId, table.code),
    index("subjects_school_id_idx").on(table.schoolId),
  ],
);

export const teacherSubjects = pgTable(
  "teacher_subjects",
  {
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id),
  },
  (table) => [primaryKey({ columns: [table.teacherId, table.subjectId] })],
);

export const classSubjects = pgTable(
  "class_subjects",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id),
  },
  (table) => [
    uniqueIndex("class_subjects_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "class_subjects_stream_school_fk",
    }),
    foreignKey({
      columns: [table.subjectId, table.schoolId],
      foreignColumns: [subjects.id, subjects.schoolId],
      name: "class_subjects_subject_school_fk",
    }),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "class_subjects_teacher_school_fk",
    }),
    uniqueIndex("class_subjects_stream_subject_unique").on(
      table.streamId,
      table.subjectId,
    ),
    index("class_subjects_school_id_idx").on(table.schoolId),
  ],
);

export const timetableSlots = pgTable(
  "timetable_slots",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id),
    classSubjectId: uuid("class_subject_id")
      .notNull()
      .references(() => classSubjects.id),
    day: weekdayEnum("day").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    room: text("room"),
  },
  (table) => [
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "timetable_slots_stream_school_fk",
    }),
    foreignKey({
      columns: [table.classSubjectId, table.schoolId],
      foreignColumns: [classSubjects.id, classSubjects.schoolId],
      name: "timetable_slots_class_subject_school_fk",
    }),
    check(
      "timetable_slots_time_range_check",
      sql`${table.endTime} > ${table.startTime}`,
    ),
    index("timetable_slots_school_id_idx").on(table.schoolId),
  ],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id),
    termId: uuid("term_id").references(() => terms.id),
    gradeId: uuid("grade_id").references(() => grades.id),
    pathwayId: uuid("pathway_id").references(() => pathways.id),
    isRepeating: boolean("is_repeating").notNull().default(false),
    promotionRunId: uuid("promotion_run_id"),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    status: enrollmentStatusEnum("status").notNull().default("ACTIVE"),
  },
  (table) => [
    uniqueIndex("enrollments_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "enrollments_student_school_fk",
    }),
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "enrollments_stream_school_fk",
    }),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "enrollments_academic_year_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "enrollments_term_school_fk",
    }),
    foreignKey({
      columns: [table.gradeId, table.schoolId],
      foreignColumns: [grades.id, grades.schoolId],
      name: "enrollments_grade_school_fk",
    }),
    foreignKey({
      columns: [table.pathwayId, table.schoolId],
      foreignColumns: [pathways.id, pathways.schoolId],
      name: "enrollments_pathway_school_fk",
    }),
    uniqueIndex("enrollments_active_student_term_unique")
      .on(table.studentId, table.termId)
      .where(sql`${table.status} = 'ACTIVE' AND ${table.termId} IS NOT NULL`),
    uniqueIndex("enrollments_active_student_year_unique")
      .on(table.studentId, table.academicYearId)
      .where(sql`${table.status} = 'ACTIVE' AND ${table.termId} IS NULL`),
    index("enrollments_school_id_idx").on(table.schoolId),
    index("enrollments_student_status_idx").on(
      table.schoolId,
      table.studentId,
      table.status,
    ),
  ],
);

export const transportDrivers = pgTable(
  "transport_drivers",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    licenseNumber: text("license_number"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("transport_drivers_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("transport_drivers_school_license_unique").on(
      table.schoolId,
      table.licenseNumber,
    ),
    index("transport_drivers_school_active_idx").on(
      table.schoolId,
      table.isActive,
    ),
  ],
);

export const transportVehicles = pgTable(
  "transport_vehicles",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    registration: text("registration").notNull(),
    make: text("make"),
    model: text("model"),
    capacity: integer("capacity").notNull(),
    driverId: uuid("driver_id"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.driverId, table.schoolId],
      foreignColumns: [transportDrivers.id, transportDrivers.schoolId],
      name: "transport_vehicles_driver_school_fk",
    }),
    uniqueIndex("transport_vehicles_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("transport_vehicles_school_registration_unique").on(
      table.schoolId,
      table.registration,
    ),
    index("transport_vehicles_school_active_idx").on(
      table.schoolId,
      table.isActive,
    ),
    check("transport_vehicles_capacity_positive", sql`${table.capacity} > 0`),
  ],
);

export const transportShifts = pgTable(
  "transport_shifts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("transport_shifts_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("transport_shifts_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    index("transport_shifts_school_active_idx").on(
      table.schoolId,
      table.isActive,
    ),
    check(
      "transport_shifts_time_order",
      sql`${table.startTime} < ${table.endTime}`,
    ),
  ],
);

export const transportRoutes = pgTable(
  "transport_routes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    vehicleId: uuid("vehicle_id").notNull(),
    shiftId: uuid("shift_id").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.vehicleId, table.schoolId],
      foreignColumns: [transportVehicles.id, transportVehicles.schoolId],
      name: "transport_routes_vehicle_school_fk",
    }),
    foreignKey({
      columns: [table.shiftId, table.schoolId],
      foreignColumns: [transportShifts.id, transportShifts.schoolId],
      name: "transport_routes_shift_school_fk",
    }),
    uniqueIndex("transport_routes_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("transport_routes_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    index("transport_routes_school_active_idx").on(
      table.schoolId,
      table.isActive,
    ),
  ],
);

export const studentTransportAssignments = pgTable(
  "student_transport_assignments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    routeId: uuid("route_id"),
    vehicleId: uuid("vehicle_id"),
    driverId: uuid("driver_id"),
    shiftId: uuid("shift_id"),
    routeName: text("route_name").notNull(),
    shift: text("shift").notNull().default("MORNING"),
    vehicleRegistration: text("vehicle_registration").notNull(),
    pickupLocation: text("pickup_location").notNull(),
    dropoffLocation: text("dropoff_location").notNull(),
    driverName: text("driver_name"),
    driverPhone: text("driver_phone"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "student_transport_assignments_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.routeId, table.schoolId],
      foreignColumns: [transportRoutes.id, transportRoutes.schoolId],
      name: "student_transport_assignments_route_school_fk",
    }),
    foreignKey({
      columns: [table.vehicleId, table.schoolId],
      foreignColumns: [transportVehicles.id, transportVehicles.schoolId],
      name: "student_transport_assignments_vehicle_school_fk",
    }),
    foreignKey({
      columns: [table.driverId, table.schoolId],
      foreignColumns: [transportDrivers.id, transportDrivers.schoolId],
      name: "student_transport_assignments_driver_school_fk",
    }),
    foreignKey({
      columns: [table.shiftId, table.schoolId],
      foreignColumns: [transportShifts.id, transportShifts.schoolId],
      name: "student_transport_assignments_shift_school_fk",
    }),
    uniqueIndex("student_transport_assignments_student_school_unique").on(
      table.studentId,
      table.schoolId,
    ),
    index("student_transport_assignments_school_route_idx").on(
      table.schoolId,
      table.routeName,
    ),
  ],
);

export const pathwayLearningAreas = pgTable(
  "pathway_learning_areas",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    pathwayId: uuid("pathway_id")
      .notNull()
      .references(() => pathways.id),
    learningAreaId: uuid("learning_area_id").notNull(),
    required: boolean("required").notNull().default(false),
    elective: boolean("elective").notNull().default(false),
    cluster: text("cluster"),
  },
  (table) => [
    foreignKey({
      columns: [table.pathwayId, table.schoolId],
      foreignColumns: [pathways.id, pathways.schoolId],
      name: "pathway_learning_areas_pathway_school_fk",
    }),
    foreignKey({
      columns: [table.learningAreaId, table.schoolId],
      foreignColumns: [learningAreas.id, learningAreas.schoolId],
      name: "pathway_learning_areas_learning_area_school_fk",
    }),
    uniqueIndex("pathway_learning_areas_pathway_area_unique").on(
      table.pathwayId,
      table.learningAreaId,
    ),
    index("pathway_learning_areas_school_id_idx").on(table.schoolId),
  ],
);

export const learnerPathways = pgTable(
  "learner_pathways",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    pathwayId: uuid("pathway_id")
      .notNull()
      .references(() => pathways.id),
    academicYearId: uuid("academic_year_id"),
    status: text("status").notNull().default("ACTIVE"),
    selectedAt: timestamp("selected_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "learner_pathways_student_school_fk",
    }),
    foreignKey({
      columns: [table.pathwayId, table.schoolId],
      foreignColumns: [pathways.id, pathways.schoolId],
      name: "learner_pathways_pathway_school_fk",
    }),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "learner_pathways_academic_year_school_fk",
    }),
    uniqueIndex("learner_pathways_student_pathway_unique").on(
      table.studentId,
      table.pathwayId,
    ),
    index("learner_pathways_school_id_idx").on(table.schoolId),
  ],
);

export const attendance = pgTable(
  "attendance",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id),
    date: date("date").notNull(),
    status: attendanceStatusEnum("status").notNull(),
    markedById: uuid("marked_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "attendance_student_school_fk",
    }),
    foreignKey({
      columns: [table.enrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "attendance_enrollment_school_fk",
    }),
    uniqueIndex("attendance_student_date_unique").on(
      table.studentId,
      table.date,
    ),
    index("attendance_school_id_idx").on(table.schoolId),
    index("attendance_enrollment_date_idx").on(table.enrollmentId, table.date),
  ],
);

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    termId: uuid("term_id")
      .notNull()
      .references(() => terms.id),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id),
    examDate: date("exam_date").notNull(),
    maxScore: numeric("max_score", { precision: 7, scale: 2 })
      .notNull()
      .default("100"),
  },
  (table) => [
    uniqueIndex("exams_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "exams_term_school_fk",
    }),
    foreignKey({
      columns: [table.subjectId, table.schoolId],
      foreignColumns: [subjects.id, subjects.schoolId],
      name: "exams_subject_school_fk",
    }),
    check("exams_max_score_positive_check", sql`${table.maxScore} > 0`),
    uniqueIndex("exams_term_subject_name_unique").on(
      table.termId,
      table.subjectId,
      table.name,
    ),
    index("exams_school_id_idx").on(table.schoolId),
  ],
);

export const examResults = pgTable(
  "exam_results",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id),
    score: numeric("score", { precision: 7, scale: 2 }).notNull(),
    grade: text("grade"),
    remarks: text("remarks"),
  },
  (table) => [
    foreignKey({
      columns: [table.examId, table.schoolId],
      foreignColumns: [exams.id, exams.schoolId],
      name: "exam_results_exam_school_fk",
    }),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "exam_results_student_school_fk",
    }),
    foreignKey({
      columns: [table.enrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "exam_results_enrollment_school_fk",
    }),
    check("exam_results_score_nonnegative_check", sql`${table.score} >= 0`),
    uniqueIndex("exam_results_exam_student_unique").on(
      table.examId,
      table.studentId,
    ),
    index("exam_results_school_id_idx").on(table.schoolId),
  ],
);

export const learningAreas = pgTable(
  "learning_areas",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    curriculumFrameworkId: uuid("curriculum_framework_id").references(
      () => curriculumFrameworks.id,
    ),
    name: text("name").notNull(),
    code: text("code"),
    level: text("level"),
    category: text("category"),
    active: boolean("active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("learning_areas_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.curriculumFrameworkId, table.schoolId],
      foreignColumns: [curriculumFrameworks.id, curriculumFrameworks.schoolId],
      name: "learning_areas_framework_school_fk",
    }),
    uniqueIndex("learning_areas_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    index("learning_areas_school_id_idx").on(table.schoolId),
  ],
);

export const competencies = pgTable(
  "competencies",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    active: boolean("active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("competencies_school_code_unique").on(
      table.schoolId,
      table.code,
    ),
    uniqueIndex("competencies_id_school_unique").on(table.id, table.schoolId),
    index("competencies_school_id_idx").on(table.schoolId),
  ],
);

export const strands = pgTable(
  "strands",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    learningAreaId: uuid("learning_area_id")
      .notNull()
      .references(() => learningAreas.id),
    name: text("name").notNull(),
    code: text("code"),
    description: text("description"),
  },
  (table) => [
    uniqueIndex("strands_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.learningAreaId, table.schoolId],
      foreignColumns: [learningAreas.id, learningAreas.schoolId],
      name: "strands_learning_area_school_fk",
    }),
    index("strands_school_id_idx").on(table.schoolId),
  ],
);

export const subStrands = pgTable(
  "sub_strands",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    strandId: uuid("strand_id")
      .notNull()
      .references(() => strands.id),
    name: text("name").notNull(),
    code: text("code"),
  },
  (table) => [
    uniqueIndex("sub_strands_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.strandId, table.schoolId],
      foreignColumns: [strands.id, strands.schoolId],
      name: "sub_strands_strand_school_fk",
    }),
    index("sub_strands_school_id_idx").on(table.schoolId),
  ],
);

export const learningOutcomes = pgTable(
  "learning_outcomes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    strandId: uuid("strand_id")
      .notNull()
      .references(() => strands.id),
    competencyId: uuid("competency_id").references(() => competencies.id),
    code: text("code").notNull(),
    description: text("description").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("learning_outcomes_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.strandId, table.schoolId],
      foreignColumns: [strands.id, strands.schoolId],
      name: "learning_outcomes_strand_school_fk",
    }),
    foreignKey({
      columns: [table.competencyId, table.schoolId],
      foreignColumns: [competencies.id, competencies.schoolId],
      name: "learning_outcomes_competency_school_fk",
    }),
    uniqueIndex("learning_outcomes_strand_code_unique").on(
      table.strandId,
      table.code,
    ),
    index("learning_outcomes_school_id_idx").on(table.schoolId),
  ],
);

export const assessmentScales = pgTable(
  "assessment_scales",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    curriculumFrameworkId: uuid("curriculum_framework_id")
      .notNull()
      .references(() => curriculumFrameworks.id),
    name: text("name").notNull(),
    type: text("type").notNull(),
    version: text("version"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("assessment_scales_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.curriculumFrameworkId, table.schoolId],
      foreignColumns: [curriculumFrameworks.id, curriculumFrameworks.schoolId],
      name: "assessment_scales_framework_school_fk",
    }),
    uniqueIndex("assessment_scales_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    index("assessment_scales_school_id_idx").on(table.schoolId),
  ],
);

export const assessmentLevels = pgTable(
  "assessment_levels",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    scaleId: uuid("scale_id")
      .notNull()
      .references(() => assessmentScales.id),
    code: text("code").notNull(),
    label: text("label").notNull(),
    description: text("description"),
    minScore: numeric("min_score", { precision: 5, scale: 2 }),
    maxScore: numeric("max_score", { precision: 5, scale: 2 }),
  },
  (table) => [
    uniqueIndex("assessment_levels_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.scaleId, table.schoolId],
      foreignColumns: [assessmentScales.id, assessmentScales.schoolId],
      name: "assessment_levels_scale_school_fk",
    }),
    check(
      "assessment_levels_score_range_check",
      sql`(${table.minScore} IS NULL OR ${table.minScore} >= 0) AND (${table.maxScore} IS NULL OR ${table.maxScore} >= 0) AND (${table.minScore} IS NULL OR ${table.maxScore} IS NULL OR ${table.maxScore} >= ${table.minScore})`,
    ),
    uniqueIndex("assessment_levels_scale_code_unique").on(
      table.scaleId,
      table.code,
    ),
    index("assessment_levels_school_id_idx").on(table.schoolId),
  ],
);

export const rubrics = pgTable(
  "rubrics",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    description: text("description"),
    criteria: jsonb("criteria"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("rubrics_id_school_unique").on(table.id, table.schoolId),
    index("rubrics_school_id_idx").on(table.schoolId),
  ],
);

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    termId: uuid("term_id").references(() => terms.id),
    rubricId: uuid("rubric_id").references(() => rubrics.id),
    type: assessmentTypeEnum("type").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    learningAreaId: uuid("learning_area_id").references(() => learningAreas.id),
    dueDate: date("due_date"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("assessments_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "assessments_term_school_fk",
    }),
    foreignKey({
      columns: [table.rubricId, table.schoolId],
      foreignColumns: [rubrics.id, rubrics.schoolId],
      name: "assessments_rubric_school_fk",
    }),
    foreignKey({
      columns: [table.learningAreaId, table.schoolId],
      foreignColumns: [learningAreas.id, learningAreas.schoolId],
      name: "assessments_learning_area_school_fk",
    }),
    index("assessments_school_id_idx").on(table.schoolId),
  ],
);

export const assessmentItems = pgTable(
  "assessment_items",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id),
    learningOutcomeId: uuid("learning_outcome_id").references(
      () => learningOutcomes.id,
    ),
    prompt: text("prompt").notNull(),
    maxScore: numeric("max_score", { precision: 7, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.assessmentId, table.schoolId],
      foreignColumns: [assessments.id, assessments.schoolId],
      name: "assessment_items_assessment_school_fk",
    }),
    foreignKey({
      columns: [table.learningOutcomeId, table.schoolId],
      foreignColumns: [learningOutcomes.id, learningOutcomes.schoolId],
      name: "assessment_items_learning_outcome_school_fk",
    }),
    check(
      "assessment_items_max_score_nonnegative_check",
      sql`${table.maxScore} IS NULL OR ${table.maxScore} >= 0`,
    ),
    index("assessment_items_school_id_idx").on(table.schoolId),
  ],
);

export const learnerAssessments = pgTable(
  "learner_assessments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    enrollmentId: uuid("enrollment_id").references(() => enrollments.id),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id),
    termId: uuid("term_id").references(() => terms.id),
    score: numeric("score", { precision: 7, scale: 2 }),
    level: competencyLevelEnum("level"),
    remarks: text("remarks"),
    evidenceUrl: text("evidence_url"),
    assessedById: uuid("assessed_by_id").references(() => users.id),
    assessedAt: timestamp("assessed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "learner_assessments_student_school_fk",
    }),
    foreignKey({
      columns: [table.enrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "learner_assessments_enrollment_school_fk",
    }),
    foreignKey({
      columns: [table.assessmentId, table.schoolId],
      foreignColumns: [assessments.id, assessments.schoolId],
      name: "learner_assessments_assessment_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "learner_assessments_term_school_fk",
    }),
    check(
      "learner_assessments_score_nonnegative_check",
      sql`${table.score} IS NULL OR ${table.score} >= 0`,
    ),
    index("learner_assessments_student_assessment_idx").on(
      table.studentId,
      table.assessmentId,
    ),
    index("learner_assessments_school_id_idx").on(table.schoolId),
  ],
);

export const portfolios = pgTable(
  "portfolios",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    title: text("title").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("portfolios_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "portfolios_student_school_fk",
    }),
    index("portfolios_student_id_idx").on(table.studentId),
  ],
);

export const evidence = pgTable(
  "evidence",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    portfolioId: uuid("portfolio_id").references(() => portfolios.id),
    title: text("title").notNull(),
    kind: text("kind").notNull(),
    url: text("url"),
    description: text("description"),
    teacherComment: text("teacher_comment"),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.portfolioId, table.schoolId],
      foreignColumns: [portfolios.id, portfolios.schoolId],
      name: "evidence_portfolio_school_fk",
    }),
    index("evidence_school_id_idx").on(table.schoolId),
  ],
);

export const competencyAssessments = pgTable(
  "competency_assessments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id),
    subStrandId: uuid("sub_strand_id")
      .notNull()
      .references(() => subStrands.id),
    termId: uuid("term_id")
      .notNull()
      .references(() => terms.id),
    level: competencyLevelEnum("level").notNull(),
    remarks: text("remarks"),
    assessedById: uuid("assessed_by_id")
      .notNull()
      .references(() => users.id),
    assessedAt: timestamp("assessed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "competency_assessments_student_school_fk",
    }),
    foreignKey({
      columns: [table.enrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "competency_assessments_enrollment_school_fk",
    }),
    foreignKey({
      columns: [table.subStrandId, table.schoolId],
      foreignColumns: [subStrands.id, subStrands.schoolId],
      name: "competency_assessments_sub_strand_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "competency_assessments_term_school_fk",
    }),
    index("competency_assessments_student_substrand_term_assessed_idx").on(
      table.studentId,
      table.subStrandId,
      table.termId,
      table.assessedAt,
    ),
    index("competency_assessments_school_id_idx").on(table.schoolId),
  ],
);

export const feeStructures = pgTable(
  "fee_structures",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id),
    termId: uuid("term_id")
      .notNull()
      .references(() => terms.id),
    gradeId: uuid("grade_id").references(() => grades.id),
    streamId: uuid("stream_id").references(() => streams.id),
    name: text("name").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    description: text("description"),
    dueDate: date("due_date"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_structures_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "fee_structures_academic_year_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "fee_structures_term_school_fk",
    }),
    foreignKey({
      columns: [table.gradeId, table.schoolId],
      foreignColumns: [grades.id, grades.schoolId],
      name: "fee_structures_grade_school_fk",
    }),
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "fee_structures_stream_school_fk",
    }),
    check("fee_structures_amount_nonnegative_check", sql`${table.amount} >= 0`),
    index("fee_structures_school_year_term_idx").on(
      table.schoolId,
      table.academicYearId,
      table.termId,
    ),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    enrollmentId: uuid("enrollment_id").references(() => enrollments.id),
    termId: uuid("term_id").references(() => terms.id),
    invoiceNumber: text("invoice_number").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    amountPaid: numeric("amount_paid", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    balance: numeric("balance", { precision: 12, scale: 2 }).notNull(),
    dueDate: date("due_date"),
    status: invoiceStatusEnum("status").notNull().default("UNPAID"),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("invoices_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "invoices_student_school_fk",
    }),
    foreignKey({
      columns: [table.enrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "invoices_enrollment_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "invoices_term_school_fk",
    }),
    check(
      "invoices_amounts_nonnegative_check",
      sql`${table.amount} >= 0 AND ${table.amountPaid} >= 0 AND ${table.balance} >= 0 AND ${table.amountPaid} <= ${table.amount}`,
    ),
    uniqueIndex("invoices_school_number_unique").on(
      table.schoolId,
      table.invoiceNumber,
    ),
    index("invoices_school_student_status_idx").on(
      table.schoolId,
      table.studentId,
      table.status,
    ),
  ],
);

export const feeReminders = pgTable(
  "fee_reminders",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    sentById: uuid("sent_by_id").references(() => users.id),
    provider: feeReminderProviderEnum("provider").notNull(),
    status: feeReminderStatusEnum("status").notNull().default("PENDING"),
    recipient: text("recipient").notNull(),
    message: text("message"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.invoiceId, table.schoolId],
      foreignColumns: [invoices.id, invoices.schoolId],
      name: "fee_reminders_invoice_school_fk",
    }),
    index("fee_reminders_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    recordedById: uuid("recorded_by_id").references(() => users.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    method: paymentMethodEnum("method").notNull(),
    status: paymentStatusEnum("status").notNull().default("COMPLETED"),
    reference: text("reference"),
    transactionDate: timestamp("transaction_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payments_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "payments_student_school_fk",
    }),
    check("payments_amount_positive_check", sql`${table.amount} > 0`),
    uniqueIndex("payments_school_reference_unique").on(
      table.schoolId,
      table.reference,
    ),
    index("payments_school_student_date_idx").on(
      table.schoolId,
      table.studentId,
      table.transactionDate,
    ),
  ],
);

export const paymentAllocations = pgTable(
  "payment_allocations",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    status: allocationStatusEnum("status").notNull().default("ACTIVE"),
    allocatedAt: timestamp("allocated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reversedAt: timestamp("reversed_at", { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.paymentId, table.schoolId],
      foreignColumns: [payments.id, payments.schoolId],
      name: "payment_allocations_payment_school_fk",
    }),
    foreignKey({
      columns: [table.invoiceId, table.schoolId],
      foreignColumns: [invoices.id, invoices.schoolId],
      name: "payment_allocations_invoice_school_fk",
    }),
    check(
      "payment_allocations_amount_positive_check",
      sql`${table.amount} > 0`,
    ),
    index("payment_allocations_school_id_idx").on(table.schoolId),
    index("payment_allocations_invoice_id_idx").on(table.invoiceId),
  ],
);

export const mpesaStkRequests = pgTable(
  "mpesa_stk_requests",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    invoiceId: uuid("invoice_id").notNull(),
    createdById: uuid("created_by_id").references(() => users.id),
    paymentId: uuid("payment_id"),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    phoneNumber: text("phone_number").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    callbackTokenHash: text("callback_token_hash").notNull(),
    merchantRequestId: text("merchant_request_id"),
    checkoutRequestId: text("checkout_request_id"),
    receiptNumber: text("receipt_number"),
    paymentResponse: jsonb("payment_response"),
    transactionStatusOccasion: text("transaction_status_occasion"),
    transactionStatusCallbackTokenHash: text(
      "transaction_status_callback_token_hash",
    ),
    transactionStatusQueryStatus: text("transaction_status_query_status"),
    transactionStatusQueryAt: timestamp("transaction_status_query_at", {
      withTimezone: true,
    }),
    transactionStatusCallbackAt: timestamp("transaction_status_callback_at", {
      withTimezone: true,
    }),
    transactionStatusResultCode: integer("transaction_status_result_code"),
    transactionStatusDescription: text("transaction_status_description"),
    transactionStatus: text("transaction_status"),
    status: text("status").notNull().default("INITIATING"),
    resultCode: integer("result_code"),
    resultDescription: text("result_description"),
    callbackReceivedAt: timestamp("callback_received_at", {
      withTimezone: true,
    }),
    lastStatusCheckedAt: timestamp("last_status_checked_at", {
      withTimezone: true,
    }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("mpesa_stk_requests_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("mpesa_stk_requests_school_idempotency_unique").on(
      table.schoolId,
      table.idempotencyKey,
    ),
    uniqueIndex("mpesa_stk_requests_checkout_unique").on(
      table.checkoutRequestId,
    ),
    uniqueIndex("mpesa_stk_requests_school_receipt_unique").on(
      table.schoolId,
      table.receiptNumber,
    ),
    uniqueIndex("mpesa_stk_requests_status_occasion_unique").on(
      table.transactionStatusOccasion,
    ),
    foreignKey({
      columns: [table.invoiceId, table.schoolId],
      foreignColumns: [invoices.id, invoices.schoolId],
      name: "mpesa_stk_requests_invoice_school_fk",
    }),
    foreignKey({
      columns: [table.paymentId, table.schoolId],
      foreignColumns: [payments.id, payments.schoolId],
      name: "mpesa_stk_requests_payment_school_fk",
    }),
    check(
      "mpesa_stk_requests_amount_integer_positive",
      sql`${table.amount} >= 1 AND ${table.amount} = trunc(${table.amount})`,
    ),
    check(
      "mpesa_stk_requests_status_check",
      sql`${table.status} in ('INITIATING', 'PENDING', 'COMPLETED', 'FAILED', 'RECONCILIATION_REQUIRED')`,
    ),
    check(
      "mpesa_stk_requests_transaction_status_query_status_check",
      sql`${table.transactionStatusQueryStatus} is null OR ${table.transactionStatusQueryStatus} in ('INITIATING', 'PENDING', 'COMPLETED', 'FAILED')`,
    ),
    index("mpesa_stk_requests_school_status_created_idx").on(
      table.schoolId,
      table.status,
      table.createdAt,
    ),
  ],
);

export const ledgerEntries = pgTable(
  "ledger_entries",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id").references(() => students.id),
    invoiceId: uuid("invoice_id").references(() => invoices.id),
    paymentId: uuid("payment_id").references(() => payments.id),
    direction: ledgerDirectionEnum("direction").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    description: text("description").notNull(),
    reference: text("reference"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "ledger_entries_student_school_fk",
    }),
    foreignKey({
      columns: [table.invoiceId, table.schoolId],
      foreignColumns: [invoices.id, invoices.schoolId],
      name: "ledger_entries_invoice_school_fk",
    }),
    foreignKey({
      columns: [table.paymentId, table.schoolId],
      foreignColumns: [payments.id, payments.schoolId],
      name: "ledger_entries_payment_school_fk",
    }),
    check("ledger_entries_amount_positive_check", sql`${table.amount} > 0`),
    index("ledger_entries_school_student_created_idx").on(
      table.schoolId,
      table.studentId,
      table.createdAt,
    ),
  ],
);

export const creditNotes = pgTable(
  "credit_notes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    invoiceId: uuid("invoice_id").references(() => invoices.id),
    creditNoteNumber: text("credit_note_number").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    remainingAmount: numeric("remaining_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    reason: creditNoteReasonEnum("reason").notNull(),
    status: creditNoteStatusEnum("status").notNull().default("ISSUED"),
    notes: text("notes"),
    issuedById: uuid("issued_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("credit_notes_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "credit_notes_student_school_fk",
    }),
    foreignKey({
      columns: [table.invoiceId, table.schoolId],
      foreignColumns: [invoices.id, invoices.schoolId],
      name: "credit_notes_invoice_school_fk",
    }),
    check(
      "credit_notes_amounts_nonnegative_check",
      sql`${table.amount} > 0 AND ${table.remainingAmount} >= 0 AND ${table.remainingAmount} <= ${table.amount}`,
    ),
    uniqueIndex("credit_notes_school_number_unique").on(
      table.schoolId,
      table.creditNoteNumber,
    ),
    index("credit_notes_school_student_idx").on(
      table.schoolId,
      table.studentId,
    ),
  ],
);

export const creditNoteApplications = pgTable(
  "credit_note_applications",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    creditNoteId: uuid("credit_note_id")
      .notNull()
      .references(() => creditNotes.id),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    appliedById: uuid("applied_by_id")
      .notNull()
      .references(() => users.id),
    appliedAt: timestamp("applied_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.creditNoteId, table.schoolId],
      foreignColumns: [creditNotes.id, creditNotes.schoolId],
      name: "credit_note_applications_credit_note_school_fk",
    }),
    foreignKey({
      columns: [table.invoiceId, table.schoolId],
      foreignColumns: [invoices.id, invoices.schoolId],
      name: "credit_note_applications_invoice_school_fk",
    }),
    check(
      "credit_note_applications_amount_positive_check",
      sql`${table.amount} > 0`,
    ),
    index("credit_note_applications_school_id_idx").on(table.schoolId),
  ],
);

export const paymentRefunds = pgTable(
  "payment_refunds",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    status: refundStatusEnum("status").notNull().default("PENDING"),
    reason: text("reason"),
    reference: text("reference"),
    processedById: uuid("processed_by_id").references(() => users.id),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.paymentId, table.schoolId],
      foreignColumns: [payments.id, payments.schoolId],
      name: "payment_refunds_payment_school_fk",
    }),
    check("payment_refunds_amount_positive_check", sql`${table.amount} > 0`),
    index("payment_refunds_school_payment_idx").on(
      table.schoolId,
      table.paymentId,
    ),
  ],
);

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    key: text("key").notNull(),
    requestHash: text("request_hash").notNull(),
    response: jsonb("response"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("idempotency_keys_school_key_unique").on(
      table.schoolId,
      table.key,
    ),
    index("idempotency_keys_expires_at_idx").on(table.expiresAt),
  ],
);

export const salaryStructures = pgTable(
  "salary_structures",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).notNull(),
    effectiveFrom: date("effective_from").notNull(),
    effectiveTo: date("effective_to"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "salary_structures_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "salary_structures_staff_school_fk",
    }),
    check(
      "salary_structures_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "salary_structures_amount_and_dates_check",
      sql`${table.basicSalary} >= 0 AND (${table.effectiveTo} IS NULL OR ${table.effectiveTo} >= ${table.effectiveFrom})`,
    ),
    index("salary_structures_school_id_idx").on(table.schoolId),
  ],
);

export const allowanceTypes = pgTable(
  "allowance_types",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    description: text("description"),
    applicability: allowanceApplicabilityEnum("applicability").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }),
    taxable: boolean("taxable").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("allowance_types_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
  ],
);

export const statutoryDeductions = pgTable(
  "statutory_deductions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("statutory_deductions_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("statutory_deductions_school_code_unique").on(
      table.schoolId,
      table.code,
    ),
  ],
);

export const statutoryRateConfigs = pgTable(
  "statutory_rate_configs",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    deductionId: uuid("deduction_id")
      .notNull()
      .references(() => statutoryDeductions.id),
    effectiveFrom: date("effective_from").notNull(),
    effectiveTo: date("effective_to"),
    rate: numeric("rate", { precision: 8, scale: 4 }),
    lowerLimit: numeric("lower_limit", { precision: 12, scale: 2 }),
    upperLimit: numeric("upper_limit", { precision: 12, scale: 2 }),
    fixedAmount: numeric("fixed_amount", { precision: 12, scale: 2 }),
    configuration: jsonb("configuration"),
  },
  (table) => [
    foreignKey({
      columns: [table.deductionId, table.schoolId],
      foreignColumns: [statutoryDeductions.id, statutoryDeductions.schoolId],
      name: "statutory_rate_configs_deduction_school_fk",
    }),
    check(
      "statutory_rate_configs_values_check",
      sql`(${table.effectiveTo} IS NULL OR ${table.effectiveTo} >= ${table.effectiveFrom}) AND (${table.rate} IS NULL OR ${table.rate} >= 0) AND (${table.lowerLimit} IS NULL OR ${table.lowerLimit} >= 0) AND (${table.upperLimit} IS NULL OR ${table.upperLimit} >= 0) AND (${table.fixedAmount} IS NULL OR ${table.fixedAmount} >= 0) AND (${table.lowerLimit} IS NULL OR ${table.upperLimit} IS NULL OR ${table.upperLimit} >= ${table.lowerLimit})`,
    ),
    index("statutory_rate_configs_school_deduction_idx").on(
      table.schoolId,
      table.deductionId,
    ),
  ],
);

export const customDeductions = pgTable(
  "custom_deductions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    name: text("name").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason"),
    isRecurring: boolean("is_recurring").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "custom_deductions_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "custom_deductions_staff_school_fk",
    }),
    check(
      "custom_deductions_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "custom_deductions_amount_nonnegative_check",
      sql`${table.amount} >= 0`,
    ),
    index("custom_deductions_school_id_idx").on(table.schoolId),
  ],
);

export const payrollRuns = pgTable(
  "payroll_runs",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    status: payrollStatusEnum("status").notNull().default("PENDING"),
    totalGross: numeric("total_gross", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    totalDeductions: numeric("total_deductions", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    totalNet: numeric("total_net", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    processedById: uuid("processed_by_id").references(() => users.id),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payroll_runs_id_school_unique").on(table.id, table.schoolId),
    check(
      "payroll_runs_period_and_totals_check",
      sql`${table.periodEnd} >= ${table.periodStart} AND ${table.totalGross} >= 0 AND ${table.totalDeductions} >= 0 AND ${table.totalNet} >= 0 AND ${table.totalNet} <= ${table.totalGross}`,
    ),
    index("payroll_runs_school_period_idx").on(
      table.schoolId,
      table.periodStart,
      table.periodEnd,
    ),
  ],
);

export const payslips = pgTable(
  "payslips",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    payrollRunId: uuid("payroll_run_id")
      .notNull()
      .references(() => payrollRuns.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).notNull(),
    allowances: jsonb("allowances"),
    deductions: jsonb("deductions"),
    grossPay: numeric("gross_pay", { precision: 12, scale: 2 }).notNull(),
    netPay: numeric("net_pay", { precision: 12, scale: 2 }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.payrollRunId, table.schoolId],
      foreignColumns: [payrollRuns.id, payrollRuns.schoolId],
      name: "payslips_payroll_run_school_fk",
    }),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "payslips_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "payslips_staff_school_fk",
    }),
    check(
      "payslips_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "payslips_amounts_nonnegative_check",
      sql`${table.basicSalary} >= 0 AND ${table.grossPay} >= 0 AND ${table.netPay} >= 0 AND ${table.netPay} <= ${table.grossPay}`,
    ),
    index("payslips_school_run_idx").on(table.schoolId, table.payrollRunId),
    uniqueIndex("payslips_run_teacher_unique").on(
      table.payrollRunId,
      table.teacherId,
    ),
    uniqueIndex("payslips_run_staff_unique").on(
      table.payrollRunId,
      table.staffId,
    ),
  ],
);

export const employmentContracts = pgTable(
  "employment_contracts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    contractType: contractTypeEnum("contract_type").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    documentUrl: text("document_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "employment_contracts_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "employment_contracts_staff_school_fk",
    }),
    check(
      "employment_contracts_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "employment_contracts_date_range_check",
      sql`${table.endDate} IS NULL OR ${table.endDate} >= ${table.startDate}`,
    ),
    index("employment_contracts_school_id_idx").on(table.schoolId),
  ],
);

export const leaveTypes = pgTable(
  "leave_types",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    code: text("code"),
    name: text("name").notNull(),
    annualDays: numeric("annual_days", { precision: 6, scale: 2 }).notNull(),
    requiresApproval: boolean("requires_approval").notNull().default(true),
    isPaid: boolean("is_paid").notNull().default(true),
    allowCarryOver: boolean("allow_carry_over").notNull().default(false),
    maxCarryOverDays: numeric("max_carry_over_days", {
      precision: 6,
      scale: 2,
    })
      .notNull()
      .default("0"),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("leave_types_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("leave_types_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    check(
      "leave_types_annual_days_positive_check",
      sql`${table.annualDays} > 0`,
    ),
  ],
);

export const leaveBalances = pgTable(
  "leave_balances",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    staffProfileId: uuid("staff_profile_id"),
    year: integer("year").notNull(),
    entitledDays: numeric("entitled_days", {
      precision: 6,
      scale: 2,
    }).notNull(),
    usedDays: numeric("used_days", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    carriedForwardDays: numeric("carried_forward_days", {
      precision: 6,
      scale: 2,
    })
      .notNull()
      .default("0"),
  },
  (table) => [
    foreignKey({
      columns: [table.leaveTypeId, table.schoolId],
      foreignColumns: [leaveTypes.id, leaveTypes.schoolId],
      name: "leave_balances_leave_type_school_fk",
    }),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "leave_balances_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "leave_balances_staff_school_fk",
    }),
    check(
      "leave_balances_exactly_one_employee_check",
      sql`(${table.staffProfileId} IS NOT NULL) OR (CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "leave_balances_days_nonnegative_check",
      sql`${table.entitledDays} >= 0 AND ${table.usedDays} >= 0 AND ${table.carriedForwardDays} >= 0`,
    ),
    index("leave_balances_school_year_idx").on(table.schoolId, table.year),
  ],
);

export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    staffProfileId: uuid("staff_profile_id"),
    coverStaffId: uuid("cover_staff_id"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    daysRequested: numeric("days_requested", {
      precision: 6,
      scale: 2,
    }).notNull(),
    reason: text("reason"),
    approvalStage: text("approval_stage").notNull().default("PENDING_ADMIN"),
    hodReviewedById: uuid("hod_reviewed_by_id").references(() => users.id),
    hodReviewedAt: timestamp("hod_reviewed_at", { withTimezone: true }),
    hodNote: text("hod_note"),
    status: leaveStatusEnum("status").notNull().default("PENDING"),
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.leaveTypeId, table.schoolId],
      foreignColumns: [leaveTypes.id, leaveTypes.schoolId],
      name: "leave_requests_leave_type_school_fk",
    }),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "leave_requests_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "leave_requests_staff_school_fk",
    }),
    check(
      "leave_requests_exactly_one_employee_check",
      sql`(${table.staffProfileId} IS NOT NULL) OR (CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "leave_requests_dates_and_days_check",
      sql`${table.endDate} >= ${table.startDate} AND ${table.daysRequested} > 0`,
    ),
    index("leave_requests_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const bankAccounts = pgTable(
  "bank_accounts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    bankName: text("bank_name").notNull(),
    branchName: text("branch_name"),
    accountName: text("account_name").notNull(),
    accountNumber: text("account_number").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "bank_accounts_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "bank_accounts_staff_school_fk",
    }),
    check(
      "bank_accounts_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    uniqueIndex("bank_accounts_primary_teacher_unique")
      .on(table.teacherId)
      .where(sql`${table.isPrimary} AND ${table.teacherId} IS NOT NULL`),
    uniqueIndex("bank_accounts_primary_staff_unique")
      .on(table.staffId)
      .where(sql`${table.isPrimary} AND ${table.staffId} IS NOT NULL`),
    index("bank_accounts_school_id_idx").on(table.schoolId),
  ],
);

export const loanProviders = pgTable(
  "loan_providers",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    sourceType: loanSourceTypeEnum("source_type").notNull(),
    contactPhone: text("contact_phone"),
    contactEmail: text("contact_email"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("loan_providers_id_school_unique").on(table.id, table.schoolId),
    index("loan_providers_school_id_idx").on(table.schoolId),
  ],
);

export const employeeSalaryLoans = pgTable(
  "employee_salary_loans",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    providerId: uuid("provider_id").references(() => loanProviders.id),
    principalAmount: numeric("principal_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    balance: numeric("balance", { precision: 12, scale: 2 }).notNull(),
    monthlyDeduction: numeric("monthly_deduction", {
      precision: 12,
      scale: 2,
    }).notNull(),
    status: loanStatusEnum("status").notNull().default("ACTIVE"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("employee_salary_loans_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "employee_salary_loans_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "employee_salary_loans_staff_school_fk",
    }),
    foreignKey({
      columns: [table.providerId, table.schoolId],
      foreignColumns: [loanProviders.id, loanProviders.schoolId],
      name: "employee_salary_loans_provider_school_fk",
    }),
    check(
      "employee_salary_loans_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "employee_salary_loans_amounts_and_dates_check",
      sql`${table.principalAmount} > 0 AND ${table.balance} >= 0 AND ${table.balance} <= ${table.principalAmount} AND ${table.monthlyDeduction} > 0 AND (${table.endDate} IS NULL OR ${table.endDate} >= ${table.startDate})`,
    ),
    index("employee_salary_loans_school_status_idx").on(
      table.schoolId,
      table.status,
    ),
  ],
);

export const loanRepayments = pgTable(
  "loan_repayments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    loanId: uuid("loan_id")
      .notNull()
      .references(() => employeeSalaryLoans.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paymentDate: date("payment_date").notNull(),
    reference: text("reference"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.loanId, table.schoolId],
      foreignColumns: [employeeSalaryLoans.id, employeeSalaryLoans.schoolId],
      name: "loan_repayments_loan_school_fk",
    }),
    check("loan_repayments_amount_positive_check", sql`${table.amount} > 0`),
    index("loan_repayments_school_loan_idx").on(table.schoolId, table.loanId),
  ],
);

export const employeeLoanRequests = pgTable(
  "employee_loan_requests",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    providerId: uuid("provider_id").references(() => loanProviders.id),
    requestedAmount: numeric("requested_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    approvedAmount: numeric("approved_amount", { precision: 12, scale: 2 }),
    reason: text("reason"),
    status: loanRequestStatusEnum("status").notNull().default("PENDING"),
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "employee_loan_requests_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "employee_loan_requests_staff_school_fk",
    }),
    foreignKey({
      columns: [table.providerId, table.schoolId],
      foreignColumns: [loanProviders.id, loanProviders.schoolId],
      name: "employee_loan_requests_provider_school_fk",
    }),
    check(
      "employee_loan_requests_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "employee_loan_requests_amounts_check",
      sql`${table.requestedAmount} > 0 AND (${table.approvedAmount} IS NULL OR ${table.approvedAmount} >= 0)`,
    ),
    index("employee_loan_requests_school_status_idx").on(
      table.schoolId,
      table.status,
    ),
  ],
);

export const resignationRecords = pgTable(
  "resignation_records",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    teacherId: uuid("teacher_id").references(() => teachers.id),
    staffId: uuid("staff_id").references(() => staff.id),
    initiatedById: uuid("initiated_by_id")
      .notNull()
      .references(() => users.id),
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reason: text("reason"),
    status: resignationStatusEnum("status").notNull().default("PENDING"),
    noticeDate: date("notice_date").notNull(),
    lastWorkingDate: date("last_working_date"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "resignation_records_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "resignation_records_staff_school_fk",
    }),
    check(
      "resignation_records_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "resignation_records_last_working_date_check",
      sql`${table.lastWorkingDate} IS NULL OR ${table.lastWorkingDate} >= ${table.noticeDate}`,
    ),
    index("resignation_records_school_status_idx").on(
      table.schoolId,
      table.status,
    ),
  ],
);

export const libraryCategories = pgTable(
  "library_categories",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("library_categories_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("library_categories_school_name_unique").on(
      table.schoolId,
      table.name,
    ),
    index("library_categories_school_active_idx").on(
      table.schoolId,
      table.isActive,
    ),
  ],
);

export const libraryBooks = pgTable(
  "library_books",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id"),
    categoryId: uuid("category_id"),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    author: text("author").notNull(),
    isbn: text("isbn"),
    publisher: text("publisher"),
    publicationYear: integer("publication_year"),
    edition: text("edition"),
    subjectArea: text("subject_area"),
    gradeLevel: text("grade_level"),
    shelfLocation: text("shelf_location"),
    totalCopies: integer("total_copies").notNull().default(1),
    availableCopies: integer("available_copies").notNull().default(1),
    dailyFineAmount: numeric("daily_fine_amount", {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default("20.00"),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("library_books_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "library_books_branch_school_fk",
    }),
    foreignKey({
      columns: [table.categoryId, table.schoolId],
      foreignColumns: [libraryCategories.id, libraryCategories.schoolId],
      name: "library_books_category_school_fk",
    }),
    uniqueIndex("library_books_school_isbn_unique")
      .on(table.schoolId, table.isbn)
      .where(sql`${table.isbn} IS NOT NULL`),
    check(
      "library_books_copies_non_negative_check",
      sql`${table.totalCopies} >= 0 AND ${table.availableCopies} >= 0 AND ${table.availableCopies} <= ${table.totalCopies}`,
    ),
    check(
      "library_books_daily_fine_non_negative_check",
      sql`${table.dailyFineAmount} >= 0`,
    ),
    index("library_books_school_title_idx").on(table.schoolId, table.title),
    index("library_books_school_category_idx").on(
      table.schoolId,
      table.categoryId,
    ),
  ],
);

export const libraryBookCopies = pgTable(
  "library_book_copies",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    bookId: uuid("book_id").notNull(),
    branchId: uuid("branch_id"),
    accessionNumber: text("accession_number").notNull(),
    barcode: text("barcode"),
    status: libraryBookCopyStatusEnum("status").notNull().default("AVAILABLE"),
    conditionNote: text("condition_note"),
    acquiredDate: date("acquired_date"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("library_book_copies_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.bookId, table.schoolId],
      foreignColumns: [libraryBooks.id, libraryBooks.schoolId],
      name: "library_book_copies_book_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "library_book_copies_branch_school_fk",
    }),
    uniqueIndex("library_book_copies_school_accession_unique").on(
      table.schoolId,
      table.accessionNumber,
    ),
    index("library_book_copies_school_book_status_idx").on(
      table.schoolId,
      table.bookId,
      table.status,
    ),
  ],
);

export const libraryLoans = pgTable(
  "library_loans",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id"),
    bookId: uuid("book_id").notNull(),
    copyId: uuid("copy_id").notNull(),
    borrowerType: libraryBorrowerTypeEnum("borrower_type").notNull(),
    studentId: uuid("student_id"),
    teacherId: uuid("teacher_id"),
    staffId: uuid("staff_id"),
    issuedById: uuid("issued_by_id")
      .notNull()
      .references(() => users.id),
    returnedById: uuid("returned_by_id").references(() => users.id),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    dueDate: date("due_date").notNull(),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    renewalsCount: integer("renewals_count").notNull().default(0),
    status: libraryLoanStatusEnum("status").notNull().default("ISSUED"),
    fineAmount: numeric("fine_amount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    finePaid: boolean("fine_paid").notNull().default(false),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "library_loans_branch_school_fk",
    }),
    foreignKey({
      columns: [table.bookId, table.schoolId],
      foreignColumns: [libraryBooks.id, libraryBooks.schoolId],
      name: "library_loans_book_school_fk",
    }),
    foreignKey({
      columns: [table.copyId, table.schoolId],
      foreignColumns: [libraryBookCopies.id, libraryBookCopies.schoolId],
      name: "library_loans_copy_school_fk",
    }),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "library_loans_student_school_fk",
    }),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "library_loans_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "library_loans_staff_school_fk",
    }),
    check(
      "library_loans_single_borrower_check",
      sql`(CASE WHEN ${table.studentId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    check(
      "library_loans_amounts_non_negative_check",
      sql`${table.fineAmount} >= 0 AND ${table.renewalsCount} >= 0`,
    ),
    uniqueIndex("library_loans_active_copy_unique")
      .on(table.copyId)
      .where(sql`${table.status} IN ('ISSUED', 'OVERDUE')`),
    index("library_loans_school_status_due_idx").on(
      table.schoolId,
      table.status,
      table.dueDate,
    ),
    index("library_loans_school_student_idx").on(
      table.schoolId,
      table.studentId,
    ),
    index("library_loans_school_teacher_idx").on(
      table.schoolId,
      table.teacherId,
    ),
  ],
);

// Co-curricular (Clubs & Sports) enums and tables

export const activityTypeEnum = pgEnum("ActivityType", [
  "CLUB",
  "SPORT",
  "ARTS",
  "OTHER",
]);

export const activityStatusEnum = pgEnum("ActivityStatus", [
  "ACTIVE",
  "INACTIVE",
]);

export const activityStaffRoleEnum = pgEnum("ActivityStaffRole", [
  "PATRON",
  "COACH",
  "ASSISTANT",
]);

export const activityMemberRoleEnum = pgEnum("ActivityMemberRole", [
  "MEMBER",
  "CAPTAIN",
  "OFFICIAL",
]);

export const activityMembershipStatusEnum = pgEnum(
  "ActivityMembershipStatus",
  ["ACTIVE", "WITHDRAWN"],
);

export const activitySessionAttendanceStatusEnum = pgEnum(
  "ActivitySessionAttendanceStatus",
  ["PRESENT", "ABSENT", "EXCUSED"],
);

export const activityEventTypeEnum = pgEnum("ActivityEventType", [
  "MATCH",
  "COMPETITION",
  "TRIP",
  "PERFORMANCE",
]);

export const activityEventLevelEnum = pgEnum("ActivityEventLevel", [
  "INTRA_SCHOOL",
  "INTER_SCHOOL",
  "COUNTY",
  "NATIONAL",
]);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: activityTypeEnum("type").notNull(),
    description: text("description"),
    status: activityStatusEnum("status").notNull().default("ACTIVE"),
    maxMembers: integer("max_members"),
    minClassLevelId: uuid("min_class_level_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("activities_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("activities_school_name_unique").on(table.schoolId, table.name),
    foreignKey({
      columns: [table.minClassLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "activities_min_class_level_school_fk",
    }),
    check(
      "activities_max_members_positive_check",
      sql`${table.maxMembers} IS NULL OR ${table.maxMembers} > 0`,
    ),
    index("activities_school_type_status_idx").on(
      table.schoolId,
      table.type,
      table.status,
    ),
  ],
);

export const activityTerms = pgTable(
  "activity_terms",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").notNull(),
    academicYearId: uuid("academic_year_id").notNull(),
    termId: uuid("term_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.activityId, table.schoolId],
      foreignColumns: [activities.id, activities.schoolId],
      name: "activity_terms_activity_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "activity_terms_academic_year_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "activity_terms_term_school_fk",
    }),
    uniqueIndex("activity_terms_activity_term_unique").on(
      table.activityId,
      table.termId,
    ),
    index("activity_terms_school_term_idx").on(table.schoolId, table.termId),
  ],
);

export const activityStaff = pgTable(
  "activity_staff",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").notNull(),
    teacherId: uuid("teacher_id"),
    staffId: uuid("staff_id"),
    role: activityStaffRoleEnum("role").notNull().default("PATRON"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.activityId, table.schoolId],
      foreignColumns: [activities.id, activities.schoolId],
      name: "activity_staff_activity_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "activity_staff_teacher_school_fk",
    }),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "activity_staff_staff_school_fk",
    }),
    check(
      "activity_staff_single_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    uniqueIndex("activity_staff_teacher_unique")
      .on(table.activityId, table.teacherId)
      .where(sql`${table.teacherId} IS NOT NULL`),
    uniqueIndex("activity_staff_staff_unique")
      .on(table.activityId, table.staffId)
      .where(sql`${table.staffId} IS NOT NULL`),
    index("activity_staff_school_activity_idx").on(
      table.schoolId,
      table.activityId,
    ),
  ],
);

export const activityMemberships = pgTable(
  "activity_memberships",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").notNull(),
    studentId: uuid("student_id").notNull(),
    termId: uuid("term_id").notNull(),
    role: activityMemberRoleEnum("role").notNull().default("MEMBER"),
    status: activityMembershipStatusEnum("status").notNull().default("ACTIVE"),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.activityId, table.schoolId],
      foreignColumns: [activities.id, activities.schoolId],
      name: "activity_memberships_activity_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "activity_memberships_student_school_fk",
    }),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "activity_memberships_term_school_fk",
    }),
    uniqueIndex("activity_memberships_activity_student_term_unique").on(
      table.activityId,
      table.studentId,
      table.termId,
    ),
    index("activity_memberships_school_activity_term_idx").on(
      table.schoolId,
      table.activityId,
      table.termId,
    ),
    index("activity_memberships_school_student_idx").on(
      table.schoolId,
      table.studentId,
    ),
  ],
);

export const activitySessions = pgTable(
  "activity_sessions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").notNull(),
    termId: uuid("term_id"),
    date: date("date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    venue: text("venue").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("activity_sessions_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.activityId, table.schoolId],
      foreignColumns: [activities.id, activities.schoolId],
      name: "activity_sessions_activity_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "activity_sessions_term_school_fk",
    }),
    check(
      "activity_sessions_time_range_check",
      sql`${table.endTime} > ${table.startTime}`,
    ),
    index("activity_sessions_school_activity_date_idx").on(
      table.schoolId,
      table.activityId,
      table.date,
    ),
  ],
);

export const activitySessionAttendance = pgTable(
  "activity_session_attendance",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").notNull(),
    studentId: uuid("student_id").notNull(),
    status: activitySessionAttendanceStatusEnum("status").notNull(),
    markedById: uuid("marked_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    markedAt: timestamp("marked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.sessionId, table.schoolId],
      foreignColumns: [activitySessions.id, activitySessions.schoolId],
      name: "activity_session_attendance_session_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "activity_session_attendance_student_school_fk",
    }),
    uniqueIndex("activity_session_attendance_session_student_unique").on(
      table.sessionId,
      table.studentId,
    ),
    index("activity_session_attendance_school_student_idx").on(
      table.schoolId,
      table.studentId,
    ),
  ],
);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").notNull(),
    termId: uuid("term_id"),
    title: text("title").notNull(),
    type: activityEventTypeEnum("type").notNull(),
    date: date("date").notNull(),
    venue: text("venue").notNull(),
    opponentOrHost: text("opponent_or_host"),
    level: activityEventLevelEnum("level").notNull().default("INTRA_SCHOOL"),
    result: text("result"),
    notes: text("notes"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("activity_events_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.activityId, table.schoolId],
      foreignColumns: [activities.id, activities.schoolId],
      name: "activity_events_activity_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "activity_events_term_school_fk",
    }),
    index("activity_events_school_activity_date_idx").on(
      table.schoolId,
      table.activityId,
      table.date,
    ),
  ],
);

export const eventParticipants = pgTable(
  "event_participants",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull(),
    studentId: uuid("student_id").notNull(),
    roleOrPosition: text("role_or_position"),
    guardianConsent: boolean("guardian_consent").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.eventId, table.schoolId],
      foreignColumns: [activityEvents.id, activityEvents.schoolId],
      name: "event_participants_event_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "event_participants_student_school_fk",
    }),
    uniqueIndex("event_participants_event_student_unique").on(
      table.eventId,
      table.studentId,
    ),
    index("event_participants_school_student_idx").on(
      table.schoolId,
      table.studentId,
    ),
  ],
);

export const achievements = pgTable(
  "achievements",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id"),
    activityId: uuid("activity_id"),
    eventId: uuid("event_id"),
    termId: uuid("term_id"),
    title: text("title").notNull(),
    level: activityEventLevelEnum("level").notNull().default("INTRA_SCHOOL"),
    position: text("position"),
    date: date("date").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "achievements_student_school_fk",
    }),
    foreignKey({
      columns: [table.activityId, table.schoolId],
      foreignColumns: [activities.id, activities.schoolId],
      name: "achievements_activity_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.eventId, table.schoolId],
      foreignColumns: [activityEvents.id, activityEvents.schoolId],
      name: "achievements_event_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "achievements_term_school_fk",
    }),
    check(
      "achievements_recipient_check",
      sql`${table.studentId} IS NOT NULL OR ${table.activityId} IS NOT NULL`,
    ),
    index("achievements_school_student_date_idx").on(
      table.schoolId,
      table.studentId,
      table.date,
    ),
    index("achievements_school_activity_idx").on(
      table.schoolId,
      table.activityId,
    ),
  ],
);

// ============================================================================
// VISITOR MANAGEMENT MODULE
// ============================================================================

export const visitorIdTypeEnum = pgEnum("VisitorIdType", [
  "NATIONAL_ID",
  "PASSPORT",
  "DL",
  "OTHER",
]);

export const visitStatusEnum = pgEnum("VisitStatus", [
  "EXPECTED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "DENIED",
  "NO_SHOW",
  "CANCELLED",
]);

export const pickupReasonEnum = pgEnum("PickupReason", [
  "SICK",
  "APPOINTMENT",
  "FAMILY",
  "OTHER",
]);

export const pickupVerificationEnum = pgEnum("PickupVerificationType", [
  "AUTHORIZED_GUARDIAN",
  "ONE_TIME_AUTHORIZATION",
]);

export const visitorSettings = pgTable(
  "visitor_settings",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    noShowWindowMinutes: integer("no_show_window_minutes").notNull().default(60),
    retentionDays: integer("retention_days").notNull().default(365),
    eodFlagHour: integer("eod_flag_hour").notNull().default(18),
    badgePrefix: text("badge_prefix").notNull().default("VIS"),
    nextBadgeSequence: integer("next_badge_sequence").notNull().default(1),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("visitor_settings_school_unique").on(table.schoolId),
    check(
      "visitor_settings_no_show_positive_check",
      sql`${table.noShowWindowMinutes} >= 5 AND ${table.noShowWindowMinutes} <= 1440`,
    ),
    check(
      "visitor_settings_retention_positive_check",
      sql`${table.retentionDays} >= 30 AND ${table.retentionDays} <= 3650`,
    ),
    check(
      "visitor_settings_eod_hour_check",
      sql`${table.eodFlagHour} >= 0 AND ${table.eodFlagHour} <= 23`,
    ),
  ],
);

export const visitors = pgTable(
  "visitors",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    idType: visitorIdTypeEnum("id_type").notNull().default("NATIONAL_ID"),
    idNumber: text("id_number").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    company: text("company"),
    photoUrl: text("photo_url"),
    isBlacklisted: boolean("is_blacklisted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("visitors_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("visitors_school_id_number_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.idNumber}))`,
    ),
    index("visitors_school_name_idx").on(table.schoolId, table.fullName),
    index("visitors_school_phone_idx").on(table.schoolId, table.phone),
  ],
);

export const visitPurposes = pgTable(
  "visit_purposes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    label: text("label").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("visit_purposes_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("visit_purposes_school_name_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.name}))`,
    ),
    index("visit_purposes_school_active_idx").on(table.schoolId, table.isActive),
  ],
);

export const visits = pgTable(
  "visits",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id").notNull(),
    purposeId: uuid("purpose_id").notNull(),
    hostStaffId: uuid("host_staff_id"),
    hostStudentId: uuid("host_student_id"),
    status: visitStatusEnum("status").notNull().default("EXPECTED"),
    expectedAt: timestamp("expected_at", { withTimezone: true }),
    checkInAt: timestamp("check_in_at", { withTimezone: true }),
    checkOutAt: timestamp("check_out_at", { withTimezone: true }),
    badgeNumber: text("badge_number"),
    vehiclePlate: text("vehicle_plate"),
    itemsDeclared: text("items_declared"),
    notes: text("notes"),
    denialReason: text("denial_reason"),
    flaggedUnclosedAt: timestamp("flagged_unclosed_at", { withTimezone: true }),
    noShowMarkedAt: timestamp("no_show_marked_at", { withTimezone: true }),
    hostNotifiedAt: timestamp("host_notified_at", { withTimezone: true }),
    preRegisteredBy: uuid("pre_registered_by").references(() => users.id, {
      onDelete: "set null",
    }),
    checkedInBy: uuid("checked_in_by").references(() => users.id, {
      onDelete: "set null",
    }),
    checkedOutBy: uuid("checked_out_by").references(() => users.id, {
      onDelete: "set null",
    }),
    deniedBy: uuid("denied_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("visits_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.visitorId, table.schoolId],
      foreignColumns: [visitors.id, visitors.schoolId],
      name: "visits_visitor_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.purposeId, table.schoolId],
      foreignColumns: [visitPurposes.id, visitPurposes.schoolId],
      name: "visits_purpose_school_fk",
    }),
    foreignKey({
      columns: [table.hostStaffId, table.schoolId],
      foreignColumns: [users.id, users.schoolId],
      name: "visits_host_staff_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.hostStudentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "visits_host_student_school_fk",
    }).onDelete("set null"),
    index("visits_school_check_in_idx").on(table.schoolId, table.checkInAt),
    index("visits_school_status_idx").on(table.schoolId, table.status),
    index("visits_school_expected_idx").on(table.schoolId, table.expectedAt),
    index("visits_school_visitor_idx").on(table.schoolId, table.visitorId),
  ],
);

export const visitorBlacklist = pgTable(
  "visitor_blacklist",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id").notNull(),
    reason: text("reason").notNull(),
    addedBy: uuid("added_by").references(() => users.id, {
      onDelete: "set null",
    }),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    removedBy: uuid("removed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.visitorId, table.schoolId],
      foreignColumns: [visitors.id, visitors.schoolId],
      name: "visitor_blacklist_visitor_school_fk",
    }).onDelete("cascade"),
    index("visitor_blacklist_school_visitor_idx").on(
      table.schoolId,
      table.visitorId,
      table.removedAt,
    ),
  ],
);

export const authorizedGuardians = pgTable(
  "authorized_guardians",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    fullName: text("full_name").notNull(),
    relationship: text("relationship").notNull(),
    idNumber: text("id_number").notNull(),
    phone: text("phone").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("authorized_guardians_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "authorized_guardians_student_school_fk",
    }).onDelete("cascade"),
    index("authorized_guardians_school_student_active_idx").on(
      table.schoolId,
      table.studentId,
      table.isActive,
    ),
  ],
);

export const studentPickups = pgTable(
  "student_pickups",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    visitId: uuid("visit_id"),
    reason: pickupReasonEnum("reason").notNull(),
    authorizedBy: uuid("authorized_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    pickedUpByName: text("picked_up_by_name").notNull(),
    pickedUpByRelation: text("picked_up_by_relation").notNull(),
    pickedUpByIdNumber: text("picked_up_by_id_number"),
    pickedUpByPhone: text("picked_up_by_phone"),
    verifiedAgainst: pickupVerificationEnum("verified_against").notNull(),
    authorizedGuardianId: uuid("authorized_guardian_id"),
    oneTimeAuthNotes: text("one_time_auth_notes"),
    parentContacted: boolean("parent_contacted").notNull().default(false),
    markAttendanceLeftEarly: boolean("mark_attendance_left_early")
      .notNull()
      .default(false),
    parentNotifiedAt: timestamp("parent_notified_at", { withTimezone: true }),
    notificationChannels: jsonb("notification_channels"),
    releasedAt: timestamp("released_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "student_pickups_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.visitId, table.schoolId],
      foreignColumns: [visits.id, visits.schoolId],
      name: "student_pickups_visit_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.authorizedGuardianId, table.schoolId],
      foreignColumns: [authorizedGuardians.id, authorizedGuardians.schoolId],
      name: "student_pickups_guardian_school_fk",
    }).onDelete("set null"),
    index("student_pickups_school_student_idx").on(
      table.schoolId,
      table.studentId,
      table.releasedAt,
    ),
  ],
);

// ──────────────────────────────────────────────────────────────
// Student Transitions & Academic Progression Module
// ──────────────────────────────────────────────────────────────

export const studentStatusChanges = pgTable(
  "student_status_changes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    type: transitionEventTypeEnum("type").notNull(),
    fromStatus: studentLifecycleStatusEnum("from_status").notNull(),
    toStatus: studentLifecycleStatusEnum("to_status").notNull(),
    effectiveDate: date("effective_date").notNull(),
    termId: uuid("term_id"),
    academicYearId: uuid("academic_year_id"),
    reason: text("reason").notNull(),
    referenceNo: text("reference_no"),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "set null",
    }),
    documentUrl: text("document_url"),
    metadata: jsonb("metadata"),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("student_status_changes_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "student_status_changes_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "student_status_changes_term_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "student_status_changes_year_school_fk",
    }).onDelete("set null"),
    index("student_status_changes_school_student_created_idx").on(
      table.schoolId,
      table.studentId,
      table.createdAt,
    ),
    index("student_status_changes_school_type_date_idx").on(
      table.schoolId,
      table.type,
      table.effectiveDate,
    ),
  ],
);

export const suspensions = pgTable(
  "suspensions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    statusChangeId: uuid("status_change_id").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    conditions: text("conditions"),
    autoReinstate: boolean("auto_reinstate").notNull().default(true),
    reinstatedAt: timestamp("reinstated_at", { withTimezone: true }),
    reinstatedBy: uuid("reinstated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reinstateReason: text("reinstate_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("suspensions_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("suspensions_status_change_unique").on(table.statusChangeId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "suspensions_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.statusChangeId, table.schoolId],
      foreignColumns: [studentStatusChanges.id, studentStatusChanges.schoolId],
      name: "suspensions_status_change_school_fk",
    }).onDelete("cascade"),
    check(
      "suspensions_date_range_check",
      sql`${table.endDate} >= ${table.startDate}`,
    ),
    index("suspensions_school_active_end_idx").on(
      table.schoolId,
      table.reinstatedAt,
      table.endDate,
    ),
  ],
);

export const transfersOut = pgTable(
  "transfers_out",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    statusChangeId: uuid("status_change_id"),
    destinationSchool: text("destination_school").notNull(),
    reason: text("reason").notNull(),
    effectiveDate: date("effective_date").notNull(),
    status: text("status").notNull().default("REQUESTED"),
    transferLetterNo: text("transfer_letter_no"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    documentsReleased: boolean("documents_released").notNull().default(false),
    documentsReleasedAt: timestamp("documents_released_at", {
      withTimezone: true,
    }),
    requestedBy: uuid("requested_by").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("transfers_out_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("transfers_out_school_letter_unique")
      .on(table.schoolId, table.transferLetterNo)
      .where(sql`${table.transferLetterNo} IS NOT NULL`),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "transfers_out_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.statusChangeId, table.schoolId],
      foreignColumns: [studentStatusChanges.id, studentStatusChanges.schoolId],
      name: "transfers_out_status_change_school_fk",
    }).onDelete("set null"),
    index("transfers_out_school_student_idx").on(
      table.schoolId,
      table.studentId,
      table.status,
    ),
  ],
);

export const transfersIn = pgTable(
  "transfers_in",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id"),
    admissionApplicationId: uuid("admission_application_id"),
    previousSchool: text("previous_school").notNull(),
    previousClass: text("previous_class").notNull(),
    previousAdmissionNo: text("previous_admission_no"),
    previousResultsSummary: text("previous_results_summary"),
    documentsReceived: jsonb("documents_received").notNull().default([]),
    placementClassLevelId: uuid("placement_class_level_id").notNull(),
    placementStreamId: uuid("placement_stream_id"),
    academicYearId: uuid("academic_year_id"),
    termId: uuid("term_id"),
    status: text("status").notNull().default("PENDING_APPROVAL"),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    statusChangeId: uuid("status_change_id"),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("transfers_in_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "transfers_in_student_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.admissionApplicationId, table.schoolId],
      foreignColumns: [
        admissionApplications.id,
        admissionApplications.schoolId,
      ],
      name: "transfers_in_application_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.placementClassLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "transfers_in_class_level_school_fk",
    }),
    foreignKey({
      columns: [table.placementStreamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "transfers_in_stream_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "transfers_in_year_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "transfers_in_term_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.statusChangeId, table.schoolId],
      foreignColumns: [studentStatusChanges.id, studentStatusChanges.schoolId],
      name: "transfers_in_status_change_school_fk",
    }).onDelete("set null"),
    index("transfers_in_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const exitClearances = pgTable(
  "exit_clearances",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    statusChangeId: uuid("status_change_id"),
    transferOutId: uuid("transfer_out_id"),
    exitType: text("exit_type").notNull(),
    status: exitClearanceStatusEnum("status").notNull().default("PENDING"),
    feeBalanceSnapshot: numeric("fee_balance_snapshot", {
      precision: 12,
      scale: 2,
    })
      .notNull()
      .default("0"),
    waiveReason: text("waive_reason"),
    waivedBy: uuid("waived_by").references(() => users.id, {
      onDelete: "set null",
    }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("exit_clearances_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "exit_clearances_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.statusChangeId, table.schoolId],
      foreignColumns: [studentStatusChanges.id, studentStatusChanges.schoolId],
      name: "exit_clearances_status_change_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.transferOutId, table.schoolId],
      foreignColumns: [transfersOut.id, transfersOut.schoolId],
      name: "exit_clearances_transfer_out_school_fk",
    }).onDelete("set null"),
    index("exit_clearances_school_student_status_idx").on(
      table.schoolId,
      table.studentId,
      table.status,
    ),
  ],
);

export const exitClearanceItems = pgTable(
  "exit_clearance_items",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    clearanceId: uuid("clearance_id").notNull(),
    department: exitClearanceDepartmentEnum("department").notNull(),
    isCleared: boolean("is_cleared").notNull().default(false),
    clearedBy: uuid("cleared_by").references(() => users.id, {
      onDelete: "set null",
    }),
    clearedAt: timestamp("cleared_at", { withTimezone: true }),
    notes: text("notes"),
  },
  (table) => [
    uniqueIndex("exit_clearance_items_clearance_dept_unique").on(
      table.clearanceId,
      table.department,
    ),
    foreignKey({
      columns: [table.clearanceId, table.schoolId],
      foreignColumns: [exitClearances.id, exitClearances.schoolId],
      name: "exit_clearance_items_clearance_school_fk",
    }).onDelete("cascade"),
    index("exit_clearance_items_school_clearance_idx").on(
      table.schoolId,
      table.clearanceId,
    ),
  ],
);

export const promotionRules = pgTable(
  "promotion_rules",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    classLevelId: uuid("class_level_id").notNull(),
    minAverage: numeric("min_average", { precision: 5, scale: 2 })
      .notNull()
      .default("50.00"),
    requiredSubjects: jsonb("required_subjects").notNull().default([]),
    requireFeeClearance: boolean("require_fee_clearance")
      .notNull()
      .default(false),
    autoGraduateFinalClass: boolean("auto_graduate_final_class")
      .notNull()
      .default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("promotion_rules_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("promotion_rules_school_class_unique").on(
      table.schoolId,
      table.classLevelId,
    ),
    foreignKey({
      columns: [table.classLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "promotion_rules_class_level_school_fk",
    }).onDelete("cascade"),
    check(
      "promotion_rules_min_average_range_check",
      sql`${table.minAverage} >= 0 AND ${table.minAverage} <= 100`,
    ),
  ],
);

export const promotionRuns = pgTable(
  "promotion_runs",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    fromAcademicYearId: uuid("from_academic_year_id").notNull(),
    toAcademicYearId: uuid("to_academic_year_id").notNull(),
    toTermId: uuid("to_term_id"),
    status: promotionRunStatusEnum("status").notNull().default("DRAFT"),
    streamMode: text("stream_mode").notNull().default("KEEP"),
    notes: text("notes"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    executedBy: uuid("executed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    executedAt: timestamp("executed_at", { withTimezone: true }),
    rolledBackBy: uuid("rolled_back_by").references(() => users.id, {
      onDelete: "set null",
    }),
    rolledBackAt: timestamp("rolled_back_at", { withTimezone: true }),
    rollbackReason: text("rollback_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("promotion_runs_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.fromAcademicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "promotion_runs_from_year_school_fk",
    }),
    foreignKey({
      columns: [table.toAcademicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "promotion_runs_to_year_school_fk",
    }),
    foreignKey({
      columns: [table.toTermId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "promotion_runs_to_term_school_fk",
    }).onDelete("set null"),
    index("promotion_runs_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const promotionRunItems = pgTable(
  "promotion_run_items",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    runId: uuid("run_id").notNull(),
    studentId: uuid("student_id").notNull(),
    fromClassLevelId: uuid("from_class_level_id").notNull(),
    fromStreamId: uuid("from_stream_id").notNull(),
    fromEnrollmentId: uuid("from_enrollment_id").notNull(),
    averageScore: numeric("average_score", { precision: 5, scale: 2 }),
    feeArrears: numeric("fee_arrears", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    feeClearanceFlag: boolean("fee_clearance_flag").notNull().default(false),
    proposedDecision: promotionDecisionEnum("proposed_decision").notNull(),
    decision: promotionDecisionEnum("decision").notNull(),
    toClassLevelId: uuid("to_class_level_id"),
    toStreamId: uuid("to_stream_id"),
    reason: text("reason"),
    overriddenBy: uuid("overridden_by").references(() => users.id, {
      onDelete: "set null",
    }),
    overriddenAt: timestamp("overridden_at", { withTimezone: true }),
    createdEnrollmentId: uuid("created_enrollment_id"),
    executed: boolean("executed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("promotion_run_items_run_student_unique").on(
      table.runId,
      table.studentId,
    ),
    foreignKey({
      columns: [table.runId, table.schoolId],
      foreignColumns: [promotionRuns.id, promotionRuns.schoolId],
      name: "promotion_run_items_run_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "promotion_run_items_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.fromClassLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "promotion_run_items_from_class_school_fk",
    }),
    foreignKey({
      columns: [table.fromStreamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "promotion_run_items_from_stream_school_fk",
    }),
    foreignKey({
      columns: [table.fromEnrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "promotion_run_items_from_enrollment_school_fk",
    }),
    foreignKey({
      columns: [table.toClassLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "promotion_run_items_to_class_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.toStreamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "promotion_run_items_to_stream_school_fk",
    }).onDelete("set null"),
    index("promotion_run_items_school_run_idx").on(table.schoolId, table.runId),
  ],
);

export const graduationRecords = pgTable(
  "graduation_records",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull(),
    academicYearId: uuid("academic_year_id").notNull(),
    classLevelId: uuid("class_level_id"),
    certificateNo: text("certificate_no").notNull(),
    ceremonyDate: date("ceremony_date").notNull(),
    finalResultsRef: text("final_results_ref"),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    statusChangeId: uuid("status_change_id"),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("graduation_records_school_student_year_unique").on(
      table.schoolId,
      table.studentId,
      table.academicYearId,
    ),
    uniqueIndex("graduation_records_school_cert_unique").on(
      table.schoolId,
      table.certificateNo,
    ),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "graduation_records_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "graduation_records_year_school_fk",
    }),
    foreignKey({
      columns: [table.classLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "graduation_records_class_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.statusChangeId, table.schoolId],
      foreignColumns: [studentStatusChanges.id, studentStatusChanges.schoolId],
      name: "graduation_records_status_change_school_fk",
    }).onDelete("set null"),
    index("graduation_records_school_year_idx").on(
      table.schoolId,
      table.academicYearId,
    ),
  ],
);

export const attendancePolicies = pgTable(
  "attendance_policies",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    lateAfterTime: time("late_after_time").notNull().default("08:15:00"),
    minPresentPercent: integer("min_present_percent").notNull().default(85),
    consecutiveAbsenceAlert: integer("consecutive_absence_alert")
      .notNull()
      .default(3),
    chronicAbsenceThreshold: integer("chronic_absence_threshold")
      .notNull()
      .default(80),
    lockAfterDays: integer("lock_after_days").notNull().default(2),
    lessonAttendanceEnabled: boolean("lesson_attendance_enabled")
      .notNull()
      .default(false),
    excusedCountsAsPresent: boolean("excused_counts_as_present")
      .notNull()
      .default(true),
    notifyParentsOnAbsence: boolean("notify_parents_on_absence")
      .notNull()
      .default(true),
    notifyOnlyAfterSubmit: boolean("notify_only_after_submit")
      .notNull()
      .default(true),
    updatedById: uuid("updated_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_policies_school_unique").on(table.schoolId),
    check(
      "attendance_policies_thresholds_check",
      sql`${table.minPresentPercent} >= 0 AND ${table.minPresentPercent} <= 100 AND ${table.chronicAbsenceThreshold} >= 0 AND ${table.chronicAbsenceThreshold} <= 100 AND ${table.consecutiveAbsenceAlert} >= 1 AND ${table.lockAfterDays} >= 0 AND ${table.lockAfterDays} <= 90`,
    ),
  ],
);

export const schoolClosures = pgTable(
  "school_closures",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    endDate: date("end_date"),
    title: text("title").notNull(),
    type: schoolClosureTypeEnum("type").notNull().default("CLOSURE"),
    notes: text("notes"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_closures_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("school_closures_school_date_title_unique").on(
      table.schoolId,
      table.date,
      table.title,
    ),
    check(
      "school_closures_date_range_check",
      sql`${table.endDate} IS NULL OR ${table.endDate} >= ${table.date}`,
    ),
    index("school_closures_school_date_idx").on(table.schoolId, table.date),
  ],
);

export const absenceReasons = pgTable(
  "absence_reasons",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isExcusing: boolean("is_excusing").notNull().default(true),
    isSensitive: boolean("is_sensitive").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("absence_reasons_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("absence_reasons_school_code_unique").on(
      table.schoolId,
      table.code,
    ),
    index("absence_reasons_school_active_idx").on(
      table.schoolId,
      table.isActive,
    ),
  ],
);

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    termId: uuid("term_id").references(() => terms.id, { onDelete: "set null" }),
    classLevelId: uuid("class_level_id")
      .notNull()
      .references(() => classLevels.id),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id),
    date: date("date").notNull(),
    type: attendanceSessionTypeEnum("type").notNull().default("DAILY"),
    timetableSlotId: uuid("timetable_slot_id").references(() => timetableSlots.id, {
      onDelete: "set null",
    }),
    timetableEntryId: uuid("timetable_entry_id").references(
      () => timetableEntries.id,
      {
        onDelete: "set null",
      },
    ),
    status: attendanceSessionStatusEnum("status").notNull().default("OPEN"),
    takenById: uuid("taken_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedById: uuid("locked_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_sessions_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "attendance_sessions_term_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.classLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "attendance_sessions_class_level_school_fk",
    }),
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "attendance_sessions_stream_school_fk",
    }),
    uniqueIndex("attendance_sessions_daily_unique")
      .on(table.classLevelId, table.streamId, table.date, table.type)
      .where(
        sql`${table.timetableSlotId} IS NULL AND ${table.timetableEntryId} IS NULL`,
      ),
    uniqueIndex("attendance_sessions_lesson_unique")
      .on(
        table.classLevelId,
        table.streamId,
        table.date,
        table.type,
        table.timetableSlotId,
      )
      .where(sql`${table.timetableSlotId} IS NOT NULL`),
    uniqueIndex("attendance_sessions_timetable_entry_unique")
      .on(
        table.classLevelId,
        table.streamId,
        table.date,
        table.type,
        table.timetableEntryId,
      )
      .where(sql`${table.timetableEntryId} IS NOT NULL`),
    index("attendance_sessions_school_date_idx").on(table.schoolId, table.date),
  ],
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    enrollmentId: uuid("enrollment_id").references(() => enrollments.id, {
      onDelete: "set null",
    }),
    date: date("date").notNull(),
    status: attendanceRecordStatusEnum("status")
      .notNull()
      .default("UNMARKED"),
    arrivalTime: time("arrival_time"),
    departureTime: time("departure_time"),
    reasonId: uuid("reason_id").references(() => absenceReasons.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    markedById: uuid("marked_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_records_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.sessionId, table.schoolId],
      foreignColumns: [attendanceSessions.id, attendanceSessions.schoolId],
      name: "attendance_records_session_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "attendance_records_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.enrollmentId, table.schoolId],
      foreignColumns: [enrollments.id, enrollments.schoolId],
      name: "attendance_records_enrollment_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.reasonId, table.schoolId],
      foreignColumns: [absenceReasons.id, absenceReasons.schoolId],
      name: "attendance_records_reason_school_fk",
    }).onDelete("set null"),
    uniqueIndex("attendance_records_session_student_unique").on(
      table.sessionId,
      table.studentId,
    ),
    index("attendance_records_school_student_date_idx").on(
      table.schoolId,
      table.studentId,
      table.date,
    ),
    index("attendance_records_school_date_idx").on(table.schoolId, table.date),
  ],
);

export const absenceRequests = pgTable(
  "absence_requests",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    fromDate: date("from_date").notNull(),
    toDate: date("to_date").notNull(),
    reasonId: uuid("reason_id")
      .notNull()
      .references(() => absenceReasons.id),
    details: text("details"),
    submittedById: uuid("submitted_by_id")
      .notNull()
      .references(() => users.id),
    submitterRole: text("submitter_role").notNull().default("PARENT"),
    status: absenceRequestStatusEnum("status").notNull().default("PENDING"),
    reviewedById: uuid("reviewed_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    attachmentUrl: text("attachment_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("absence_requests_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.studentId, table.schoolId],
      foreignColumns: [students.id, students.schoolId],
      name: "absence_requests_student_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.reasonId, table.schoolId],
      foreignColumns: [absenceReasons.id, absenceReasons.schoolId],
      name: "absence_requests_reason_school_fk",
    }),
    check(
      "absence_requests_date_range_check",
      sql`${table.toDate} >= ${table.fromDate}`,
    ),
    index("absence_requests_school_status_idx").on(
      table.schoolId,
      table.status,
      table.fromDate,
    ),
    index("absence_requests_student_dates_idx").on(
      table.studentId,
      table.fromDate,
      table.toDate,
    ),
  ],
);

export const attendanceCorrections = pgTable(
  "attendance_corrections",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    recordId: uuid("record_id")
      .notNull()
      .references(() => attendanceRecords.id, { onDelete: "cascade" }),
    oldStatus: attendanceRecordStatusEnum("old_status").notNull(),
    newStatus: attendanceRecordStatusEnum("new_status").notNull(),
    reason: text("reason").notNull(),
    status: attendanceCorrectionStatusEnum("status")
      .notNull()
      .default("PENDING"),
    requestedById: uuid("requested_by_id")
      .notNull()
      .references(() => users.id),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewNote: text("review_note"),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    correctedAt: timestamp("corrected_at", { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.recordId, table.schoolId],
      foreignColumns: [attendanceRecords.id, attendanceRecords.schoolId],
      name: "attendance_corrections_record_school_fk",
    }).onDelete("cascade"),
    index("attendance_corrections_school_status_idx").on(
      table.schoolId,
      table.status,
    ),
    index("attendance_corrections_record_idx").on(table.recordId),
  ],
);

export const staffAttendanceRecords = pgTable(
  "staff_attendance_records",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id").references(() => teachers.id, {
      onDelete: "cascade",
    }),
    staffId: uuid("staff_id").references(() => staff.id, {
      onDelete: "cascade",
    }),
    date: date("date").notNull(),
    status: staffAttendanceStatusEnum("status").notNull().default("PRESENT"),
    checkIn: time("check_in"),
    checkOut: time("check_out"),
    note: text("note"),
    leaveId: uuid("leave_id").references(() => leaveRequests.id, {
      onDelete: "set null",
    }),
    markedById: uuid("marked_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "staff_attendance_teacher_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staff.id, staff.schoolId],
      name: "staff_attendance_staff_school_fk",
    }).onDelete("cascade"),
    check(
      "staff_attendance_exactly_one_employee_check",
      sql`(CASE WHEN ${table.teacherId} IS NULL THEN 0 ELSE 1 END + CASE WHEN ${table.staffId} IS NULL THEN 0 ELSE 1 END) = 1`,
    ),
    uniqueIndex("staff_attendance_school_teacher_date_unique")
      .on(table.schoolId, table.teacherId, table.date)
      .where(sql`${table.teacherId} IS NOT NULL`),
    uniqueIndex("staff_attendance_school_staff_date_unique")
      .on(table.schoolId, table.staffId, table.date)
      .where(sql`${table.staffId} IS NOT NULL`),
    index("staff_attendance_school_date_idx").on(table.schoolId, table.date),
  ],
);

export const attendanceAlerts = pgTable(
  "attendance_alerts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    type: attendanceAlertTypeEnum("type").notNull(),
    status: attendanceAlertStatusEnum("status").notNull().default("OPEN"),
    date: date("date").notNull(),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "cascade",
    }),
    streamId: uuid("stream_id").references(() => streams.id, {
      onDelete: "cascade",
    }),
    sessionId: uuid("session_id").references(() => attendanceSessions.id, {
      onDelete: "set null",
    }),
    metricValue: numeric("metric_value", { precision: 8, scale: 2 }),
    thresholdValue: numeric("threshold_value", { precision: 8, scale: 2 }),
    message: text("message").notNull(),
    notifiedRoles: jsonb("notified_roles").default([]).notNull(),
    acknowledgedById: uuid("acknowledged_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("attendance_alerts_school_status_date_idx").on(
      table.schoolId,
      table.status,
      table.date,
    ),
    index("attendance_alerts_student_idx").on(table.studentId),
  ],
);

// ──────────────────────────────────────────────────────────────
// Timetable & Scheduling Module (v1)
// ──────────────────────────────────────────────────────────────

export const timetableSettings = pgTable(
  "timetable_settings",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    daysOfWeek: jsonb("days_of_week")
      .default(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"])
      .notNull(),
    defaultPeriodsPerDay: integer("default_periods_per_day")
      .notNull()
      .default(8),
    allowDoublePeriods: boolean("allow_double_periods")
      .notNull()
      .default(true),
    maxConsecutiveLessonsPerTeacher: integer(
      "max_consecutive_lessons_per_teacher",
    )
      .notNull()
      .default(3),
    maxLessonsPerTeacherPerDay: integer("max_lessons_per_teacher_per_day")
      .notNull()
      .default(6),
    requireLabForPractical: boolean("require_lab_for_practical")
      .notNull()
      .default(true),
    updatedById: uuid("updated_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_settings_school_unique").on(table.schoolId),
    check(
      "timetable_settings_bounds_check",
      sql`${table.defaultPeriodsPerDay} >= 1 AND ${table.defaultPeriodsPerDay} <= 16 AND ${table.maxConsecutiveLessonsPerTeacher} >= 1 AND ${table.maxConsecutiveLessonsPerTeacher} <= 12 AND ${table.maxLessonsPerTeacherPerDay} >= 1 AND ${table.maxLessonsPerTeacherPerDay} <= 16`,
    ),
  ],
);

export const timetablePeriods = pgTable(
  "timetable_periods",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    type: timetablePeriodTypeEnum("type").notNull().default("LESSON"),
    sortOrder: integer("sort_order").notNull().default(1),
    dayOfWeek: weekdayEnum("day_of_week"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_periods_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    check(
      "timetable_periods_time_range_check",
      sql`${table.endTime} > ${table.startTime}`,
    ),
    index("timetable_periods_school_order_idx").on(
      table.schoolId,
      table.sortOrder,
    ),
  ],
);

export const timetableRooms = pgTable(
  "timetable_rooms",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => schoolBranches.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    code: text("code"),
    type: timetableRoomTypeEnum("type").notNull().default("CLASSROOM"),
    capacity: integer("capacity"),
    isActive: boolean("is_active").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_rooms_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("timetable_rooms_school_name_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.name}))`,
    ),
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "timetable_rooms_branch_school_fk",
    }).onDelete("set null"),
    check(
      "timetable_rooms_capacity_positive_check",
      sql`${table.capacity} IS NULL OR ${table.capacity} > 0`,
    ),
    index("timetable_rooms_school_type_active_idx").on(
      table.schoolId,
      table.type,
      table.isActive,
    ),
  ],
);

export const subjectAllocations = pgTable(
  "subject_allocations",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id").references(() => academicYears.id, {
      onDelete: "set null",
    }),
    termId: uuid("term_id")
      .notNull()
      .references(() => terms.id, { onDelete: "cascade" }),
    classLevelId: uuid("class_level_id")
      .notNull()
      .references(() => classLevels.id),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    lessonsPerWeek: integer("lessons_per_week").notNull().default(4),
    requiresDouble: boolean("requires_double").notNull().default(false),
    preferredRoomType: timetableRoomTypeEnum("preferred_room_type"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("subject_allocations_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("subject_allocations_term_stream_subject_unique").on(
      table.schoolId,
      table.termId,
      table.streamId,
      table.subjectId,
    ),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "subject_allocations_year_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "subject_allocations_term_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.classLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "subject_allocations_class_level_school_fk",
    }),
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "subject_allocations_stream_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.subjectId, table.schoolId],
      foreignColumns: [subjects.id, subjects.schoolId],
      name: "subject_allocations_subject_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "subject_allocations_teacher_school_fk",
    }).onDelete("cascade"),
    check(
      "subject_allocations_lessons_positive_check",
      sql`${table.lessonsPerWeek} >= 1 AND ${table.lessonsPerWeek} <= 25`,
    ),
    index("subject_allocations_school_term_stream_idx").on(
      table.schoolId,
      table.termId,
      table.streamId,
    ),
    index("subject_allocations_school_teacher_idx").on(
      table.schoolId,
      table.teacherId,
    ),
  ],
);

export const teacherAvailabilities = pgTable(
  "teacher_availabilities",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    termId: uuid("term_id")
      .notNull()
      .references(() => terms.id, { onDelete: "cascade" }),
    dayOfWeek: weekdayEnum("day_of_week").notNull(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => timetablePeriods.id, { onDelete: "cascade" }),
    availability: teacherAvailabilityStatusEnum("availability")
      .notNull()
      .default("AVAILABLE"),
    reason: text("reason"),
    approvalStatus: teacherAvailabilityApprovalEnum("approval_status")
      .notNull()
      .default("APPROVED"),
    requestedById: uuid("requested_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedById: uuid("reviewed_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("teacher_availabilities_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("teacher_availabilities_teacher_slot_unique").on(
      table.schoolId,
      table.teacherId,
      table.termId,
      table.dayOfWeek,
      table.periodId,
    ),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "teacher_availabilities_teacher_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "teacher_availabilities_term_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.periodId, table.schoolId],
      foreignColumns: [timetablePeriods.id, timetablePeriods.schoolId],
      name: "teacher_availabilities_period_school_fk",
    }).onDelete("cascade"),
    index("teacher_availabilities_school_term_status_idx").on(
      table.schoolId,
      table.termId,
      table.approvalStatus,
    ),
  ],
);

export const timetableVersions = pgTable(
  "timetable_versions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id").references(() => academicYears.id, {
      onDelete: "set null",
    }),
    termId: uuid("term_id")
      .notNull()
      .references(() => terms.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    versionNumber: integer("version_number").notNull().default(1),
    status: timetableVersionStatusEnum("status").notNull().default("DRAFT"),
    clonedFromId: uuid("cloned_from_id"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    publishedById: uuid("published_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    overrideReason: text("override_reason"),
    notes: text("notes"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_versions_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("timetable_versions_one_published_per_term_unique")
      .on(table.schoolId, table.termId)
      .where(sql`${table.status} = 'PUBLISHED'`),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "timetable_versions_year_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.termId, table.schoolId],
      foreignColumns: [terms.id, terms.schoolId],
      name: "timetable_versions_term_school_fk",
    }).onDelete("cascade"),
    index("timetable_versions_school_term_status_idx").on(
      table.schoolId,
      table.termId,
      table.status,
    ),
  ],
);

export const timetableEntries = pgTable(
  "timetable_entries",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    versionId: uuid("version_id")
      .notNull()
      .references(() => timetableVersions.id, { onDelete: "cascade" }),
    allocationId: uuid("allocation_id").references(
      () => subjectAllocations.id,
      { onDelete: "set null" },
    ),
    dayOfWeek: weekdayEnum("day_of_week").notNull(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => timetablePeriods.id, { onDelete: "cascade" }),
    classLevelId: uuid("class_level_id")
      .notNull()
      .references(() => classLevels.id),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    roomId: uuid("room_id").references(() => timetableRooms.id, {
      onDelete: "set null",
    }),
    isDouble: boolean("is_double").notNull().default(false),
    doubleGroupId: uuid("double_group_id"),
    lockedByAdmin: boolean("locked_by_admin").notNull().default(false),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_entries_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("timetable_entries_version_stream_slot_unique").on(
      table.versionId,
      table.dayOfWeek,
      table.periodId,
      table.streamId,
    ),
    uniqueIndex("timetable_entries_version_teacher_slot_unique").on(
      table.versionId,
      table.dayOfWeek,
      table.periodId,
      table.teacherId,
    ),
    uniqueIndex("timetable_entries_version_room_slot_unique")
      .on(table.versionId, table.dayOfWeek, table.periodId, table.roomId)
      .where(sql`${table.roomId} IS NOT NULL`),
    foreignKey({
      columns: [table.versionId, table.schoolId],
      foreignColumns: [timetableVersions.id, timetableVersions.schoolId],
      name: "timetable_entries_version_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.periodId, table.schoolId],
      foreignColumns: [timetablePeriods.id, timetablePeriods.schoolId],
      name: "timetable_entries_period_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.classLevelId, table.schoolId],
      foreignColumns: [classLevels.id, classLevels.schoolId],
      name: "timetable_entries_class_level_school_fk",
    }),
    foreignKey({
      columns: [table.streamId, table.schoolId],
      foreignColumns: [streams.id, streams.schoolId],
      name: "timetable_entries_stream_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.subjectId, table.schoolId],
      foreignColumns: [subjects.id, subjects.schoolId],
      name: "timetable_entries_subject_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.teacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "timetable_entries_teacher_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.roomId, table.schoolId],
      foreignColumns: [timetableRooms.id, timetableRooms.schoolId],
      name: "timetable_entries_room_school_fk",
    }).onDelete("set null"),
    index("timetable_entries_version_idx").on(table.versionId),
    index("timetable_entries_school_teacher_idx").on(
      table.schoolId,
      table.teacherId,
    ),
    index("timetable_entries_school_stream_idx").on(
      table.schoolId,
      table.streamId,
    ),
  ],
);

export const timetableSubstitutions = pgTable(
  "timetable_substitutions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    timetableEntryId: uuid("timetable_entry_id")
      .notNull()
      .references(() => timetableEntries.id, { onDelete: "cascade" }),
    absentTeacherId: uuid("absent_teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    coverTeacherId: uuid("cover_teacher_id").references(() => teachers.id, {
      onDelete: "set null",
    }),
    roomId: uuid("room_id").references(() => timetableRooms.id, {
      onDelete: "set null",
    }),
    status: substitutionStatusEnum("status").notNull().default("PENDING"),
    reason: text("reason"),
    notes: text("notes"),
    assignedById: uuid("assigned_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_substitutions_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("timetable_substitutions_school_date_entry_unique").on(
      table.schoolId,
      table.date,
      table.timetableEntryId,
    ),
    foreignKey({
      columns: [table.timetableEntryId, table.schoolId],
      foreignColumns: [timetableEntries.id, timetableEntries.schoolId],
      name: "timetable_substitutions_entry_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.absentTeacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "timetable_substitutions_absent_teacher_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.coverTeacherId, table.schoolId],
      foreignColumns: [teachers.id, teachers.schoolId],
      name: "timetable_substitutions_cover_teacher_school_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.roomId, table.schoolId],
      foreignColumns: [timetableRooms.id, timetableRooms.schoolId],
      name: "timetable_substitutions_room_school_fk",
    }).onDelete("set null"),
    index("timetable_substitutions_school_date_status_idx").on(
      table.schoolId,
      table.date,
      table.status,
    ),
  ],
);

export const timetableChangeLogs = pgTable(
  "timetable_change_logs",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    versionId: uuid("version_id")
      .notNull()
      .references(() => timetableVersions.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id"),
    action: timetableChangeActionEnum("action").notNull(),
    reason: text("reason"),
    oldValue: jsonb("old_value"),
    newValue: jsonb("new_value"),
    changedById: uuid("changed_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.versionId, table.schoolId],
      foreignColumns: [timetableVersions.id, timetableVersions.schoolId],
      name: "timetable_change_logs_version_school_fk",
    }).onDelete("cascade"),
    index("timetable_change_logs_school_version_time_idx").on(
      table.schoolId,
      table.versionId,
      table.changedAt,
    ),
  ],
);

// --- Teachers & Staff Management v1 ---

export const staffHrSettings = pgTable(
  "staff_hr_settings",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    retirementAge: integer("retirement_age").notNull().default(60),
    twoLevelLeaveApproval: boolean("two_level_leave_approval")
      .notNull()
      .default(true),
    publicDirectoryEnabled: boolean("public_directory_enabled")
      .notNull()
      .default(false),
    contractAlertDays: integer("contract_alert_days").notNull().default(60),
    probationAlertDays: integer("probation_alert_days").notNull().default(30),
    documentAlertDays: integer("document_alert_days").notNull().default(60),
    overdueLeaveHours: integer("overdue_leave_hours").notNull().default(72),
    statutoryRetentionYears: integer("statutory_retention_years")
      .notNull()
      .default(7),
    staffNoPrefix: text("staff_no_prefix").notNull().default("STF"),
    nextStaffSequence: integer("next_staff_sequence").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_hr_settings_school_unique").on(table.schoolId),
  ],
);

export const staffProfiles = pgTable(
  "staff_profiles",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id"),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    legacyTeacherId: uuid("legacy_teacher_id").references(() => teachers.id, {
      onDelete: "set null",
    }),
    legacyStaffId: uuid("legacy_staff_id").references(() => staff.id, {
      onDelete: "set null",
    }),
    staffNo: text("staff_no").notNull(),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    gender: genderEnum("gender"),
    dateOfBirth: date("date_of_birth"),
    nationalId: text("national_id"),
    passportNumber: text("passport_number"),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    category: staffCategoryEnum("category").notNull().default("TEACHING"),
    status: staffLifecycleStatusEnum("status").notNull().default("ACTIVE"),
    photoUrl: text("photo_url"),
    dateJoined: date("date_joined").notNull().defaultNow(),
    dateLeft: date("date_left"),
    onboardingChecklist: jsonb("onboarding_checklist").notNull().default({}),
    exitChecklist: jsonb("exit_checklist").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_profiles_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("staff_profiles_school_staff_no_unique").on(
      table.schoolId,
      table.staffNo,
    ),
    uniqueIndex("staff_profiles_user_id_unique")
      .on(table.userId)
      .where(sql`${table.userId} IS NOT NULL`),
    uniqueIndex("staff_profiles_legacy_teacher_unique")
      .on(table.legacyTeacherId)
      .where(sql`${table.legacyTeacherId} IS NOT NULL`),
    uniqueIndex("staff_profiles_legacy_staff_unique")
      .on(table.legacyStaffId)
      .where(sql`${table.legacyStaffId} IS NOT NULL`),
    uniqueIndex("staff_profiles_school_national_id_unique")
      .on(table.schoolId, sql`upper(btrim(${table.nationalId}))`)
      .where(
        sql`${table.nationalId} IS NOT NULL AND btrim(${table.nationalId}) <> ''`,
      ),
    foreignKey({
      columns: [table.branchId, table.schoolId],
      foreignColumns: [schoolBranches.id, schoolBranches.schoolId],
      name: "staff_profiles_branch_school_fk",
    }),
    index("staff_profiles_school_category_status_idx").on(
      table.schoolId,
      table.category,
      table.status,
    ),
  ],
);

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    description: text("description"),
    headStaffId: uuid("head_staff_id").references(() => staffProfiles.id, {
      onDelete: "set null",
    }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("departments_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("departments_school_name_unique").on(
      table.schoolId,
      sql`lower(btrim(${table.name}))`,
    ),
    foreignKey({
      columns: [table.headStaffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "departments_head_staff_school_fk",
    }).onDelete("set null"),
    index("departments_school_active_idx").on(table.schoolId, table.isActive),
  ],
);

export const staffEmployments = pgTable(
  "staff_employments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    employerType: staffEmployerTypeEnum("employer_type")
      .notNull()
      .default("BOM"),
    tscNumber: text("tsc_number"),
    jobTitle: text("job_title").notNull(),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    contractType: staffEmploymentContractTypeEnum("contract_type")
      .notNull()
      .default("PERMANENT"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    probationEndDate: date("probation_end_date"),
    reportsToStaffId: uuid("reports_to_staff_id").references(
      () => staffProfiles.id,
      { onDelete: "set null" },
    ),
    documentUrl: text("document_url"),
    notes: text("notes"),
    isCurrent: boolean("is_current").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_employments_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("staff_employments_current_staff_unique")
      .on(table.staffId)
      .where(sql`${table.isCurrent} = true`),
    uniqueIndex("staff_employments_school_tsc_unique")
      .on(table.schoolId, sql`upper(btrim(${table.tscNumber}))`)
      .where(
        sql`${table.tscNumber} IS NOT NULL AND btrim(${table.tscNumber}) <> ''`,
      ),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_employments_staff_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.departmentId, table.schoolId],
      foreignColumns: [departments.id, departments.schoolId],
      name: "staff_employments_department_school_fk",
    }).onDelete("set null"),
    check(
      "staff_employments_dates_check",
      sql`${table.endDate} IS NULL OR ${table.endDate} >= ${table.startDate}`,
    ),
    index("staff_employments_school_current_idx").on(
      table.schoolId,
      table.isCurrent,
    ),
  ],
);

export const staffQualifications = pgTable(
  "staff_qualifications",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    type: staffQualificationTypeEnum("type").notNull(),
    title: text("title").notNull(),
    institution: text("institution").notNull(),
    yearAwarded: integer("year_awarded"),
    gradeOrLevel: text("grade_or_level"),
    registrationNo: text("registration_no"),
    documentUrl: text("document_url"),
    expiresAt: date("expires_at"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_qualifications_staff_school_fk",
    }).onDelete("cascade"),
    index("staff_qualifications_school_staff_idx").on(
      table.schoolId,
      table.staffId,
    ),
  ],
);

export const staffSubjectSpecializations = pgTable(
  "staff_subject_specializations",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    level: staffSpecializationLevelEnum("level").notNull().default("SECONDARY"),
    isQualified: boolean("is_qualified").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_subject_spec_unique").on(
      table.staffId,
      table.subjectId,
      table.level,
    ),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_subject_spec_staff_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.subjectId, table.schoolId],
      foreignColumns: [subjects.id, subjects.schoolId],
      name: "staff_subject_spec_subject_school_fk",
    }).onDelete("cascade"),
    index("staff_subject_spec_school_subject_idx").on(
      table.schoolId,
      table.subjectId,
    ),
  ],
);

export const staffRoleAssignments = pgTable(
  "staff_role_assignments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    role: staffRoleTypeEnum("role").notNull(),
    classLevelId: uuid("class_level_id").references(() => classLevels.id, {
      onDelete: "set null",
    }),
    streamId: uuid("stream_id").references(() => streams.id, {
      onDelete: "set null",
    }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    activityId: uuid("activity_id").references(() => activities.id, {
      onDelete: "set null",
    }),
    customTitle: text("custom_title"),
    isActive: boolean("is_active").notNull().default(true),
    rolledFromId: uuid("rolled_from_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_role_assignments_class_teacher_unique")
      .on(table.schoolId, table.academicYearId, table.streamId)
      .where(
        sql`${table.role} = 'CLASS_TEACHER' AND ${table.streamId} IS NOT NULL AND ${table.isActive} = true`,
      ),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_role_assignments_staff_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.academicYearId, table.schoolId],
      foreignColumns: [academicYears.id, academicYears.schoolId],
      name: "staff_role_assignments_year_school_fk",
    }).onDelete("cascade"),
    index("staff_role_assignments_school_year_idx").on(
      table.schoolId,
      table.academicYearId,
    ),
  ],
);

export const staffDocuments = pgTable(
  "staff_documents",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    type: staffDocumentTypeEnum("type").notNull(),
    title: text("title").notNull(),
    fileUrl: text("file_url").notNull(),
    expiresAt: date("expires_at"),
    notes: text("notes"),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_documents_staff_school_fk",
    }).onDelete("cascade"),
    index("staff_documents_school_staff_idx").on(table.schoolId, table.staffId),
  ],
);

export const staffEmergencyContacts = pgTable(
  "staff_emergency_contacts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    relationship: text("relationship").notNull(),
    phone: text("phone").notNull(),
    altPhone: text("alt_phone"),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_emergency_contacts_staff_school_fk",
    }).onDelete("cascade"),
    index("staff_emergency_contacts_school_staff_idx").on(
      table.schoolId,
      table.staffId,
    ),
  ],
);

export const staffStatutoryInfo = pgTable(
  "staff_statutory_info",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    kraPinEncrypted: text("kra_pin_encrypted"),
    kraPinLast4: text("kra_pin_last4"),
    nssfNoEncrypted: text("nssf_no_encrypted"),
    nssfNoLast4: text("nssf_no_last4"),
    shaNoEncrypted: text("sha_no_encrypted"),
    shaNoLast4: text("sha_no_last4"),
    bankName: text("bank_name"),
    bankBranch: text("bank_branch"),
    bankAccountName: text("bank_account_name"),
    bankAccountEncrypted: text("bank_account_encrypted"),
    bankAccountLast4: text("bank_account_last4"),
    pendingBankChange: jsonb("pending_bank_change"),
    updatedById: uuid("updated_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    retentionUntil: date("retention_until"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_statutory_info_staff_unique").on(table.staffId),
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_statutory_info_staff_school_fk",
    }).onDelete("cascade"),
    index("staff_statutory_info_school_idx").on(table.schoolId),
  ],
);

export const staffStatusChanges = pgTable(
  "staff_status_changes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    fromStatus: staffLifecycleStatusEnum("from_status").notNull(),
    toStatus: staffLifecycleStatusEnum("to_status").notNull(),
    effectiveDate: date("effective_date").notNull(),
    reason: text("reason").notNull(),
    approvalStatus: staffApprovalStatusEnum("approval_status")
      .notNull()
      .default("EXECUTED"),
    requestedById: uuid("requested_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    exitChecklist: jsonb("exit_checklist").notNull().default({}),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.staffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "staff_status_changes_staff_school_fk",
    }).onDelete("cascade"),
    index("staff_status_changes_school_staff_idx").on(
      table.schoolId,
      table.staffId,
    ),
  ],
);

// --- Finance Back-Office, General Ledger, Procurement & Stores v1 ---

export const fiscalYearStatusEnum = pgEnum("FiscalYearStatus", [
  "OPEN",
  "CLOSED",
]);
export const fiscalPeriodStatusEnum = pgEnum("FiscalPeriodStatus", [
  "OPEN",
  "LOCKED",
]);
export const accountTypeEnum = pgEnum("AccountType", [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "INCOME",
  "EXPENSE",
]);
export const journalSourceTypeEnum = pgEnum("JournalSourceType", [
  "MANUAL",
  "FEE_INVOICE",
  "FEE_PAYMENT",
  "EXPENSE",
  "PETTY_CASH",
  "GOODS_RECEIPT",
  "SUPPLIER_INVOICE",
  "SUPPLIER_PAYMENT",
  "STOCK_ISSUE",
  "STOCK_SALE",
  "STOCKTAKE",
  "WRITE_OFF",
  "ADJUSTMENT",
]);
export const journalStatusEnum = pgEnum("JournalStatus", [
  "POSTED",
  "REVERSED",
]);
export const budgetStatusEnum = pgEnum("BudgetStatus", [
  "DRAFT",
  "APPROVED",
  "LOCKED",
]);
export const expenseStatusEnum = pgEnum("ExpenseStatus", [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "PAID",
]);
export const expensePaymentMethodEnum = pgEnum("ExpensePaymentMethod", [
  "CASH",
  "MPESA",
  "BANK",
  "CHEQUE",
]);
export const bankAccountTypeEnum = pgEnum("BankAccountType", [
  "BANK",
  "MPESA",
  "CASH",
]);
export const bankStatementLineStatusEnum = pgEnum("BankStatementLineStatus", [
  "UNMATCHED",
  "MATCHED",
  "IGNORED",
]);
export const supplierStatusEnum = pgEnum("SupplierStatus", [
  "ACTIVE",
  "BLOCKED",
]);
export const requisitionStatusEnum = pgEnum("RequisitionStatus", [
  "DRAFT",
  "SUBMITTED",
  "HOD_APPROVED",
  "APPROVED",
  "REJECTED",
  "ORDERED",
  "CLOSED",
]);
export const purchaseOrderStatusEnum = pgEnum("PurchaseOrderStatus", [
  "DRAFT",
  "APPROVED",
  "SENT",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
  "CANCELLED",
]);
export const supplierInvoiceStatusEnum = pgEnum("SupplierInvoiceStatus", [
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED",
]);
export const threeWayMatchStatusEnum = pgEnum("ThreeWayMatchStatus", [
  "MATCHED",
  "MISMATCH",
  "PENDING",
]);
export const supplierPaymentStatusEnum = pgEnum("SupplierPaymentStatus", [
  "PENDING_RELEASE",
  "RELEASED",
  "CANCELLED",
]);
export const itemTypeEnum = pgEnum("ItemType", [
  "CONSUMABLE",
  "SALEABLE",
  "ASSET",
]);
export const stockMovementTypeEnum = pgEnum("StockMovementType", [
  "RECEIPT",
  "ISSUE",
  "SALE",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "ADJUSTMENT",
  "WRITE_OFF",
  "RETURN",
]);
export const stockIssueRecipientTypeEnum = pgEnum("StockIssueRecipientType", [
  "DEPARTMENT",
  "STAFF",
  "STUDENT",
]);
export const stocktakeStatusEnum = pgEnum("StocktakeStatus", [
  "OPEN",
  "COUNTED",
  "POSTED",
]);
export const assetStatusEnum = pgEnum("AssetStatus", [
  "IN_USE",
  "STORED",
  "UNDER_REPAIR",
  "DISPOSED",
]);

export const financeSettings = pgTable(
  "finance_settings",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    bursarApprovalLimit: numeric("bursar_approval_limit", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("50000.00"),
    principalApprovalLimit: numeric("principal_approval_limit", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("250000.00"),
    strictBudgetEnforcement: boolean("strict_budget_enforcement")
      .notNull()
      .default(false),
    allowNegativeStock: boolean("allow_negative_stock")
      .notNull()
      .default(false),
    requireTwoPersonPaymentRelease: boolean("require_two_person_payment_release")
      .notNull()
      .default(true),
    autoPostFeesToLedger: boolean("auto_post_fees_to_ledger")
      .notNull()
      .default(true),
    nextJournalSeq: integer("next_journal_seq").notNull().default(1),
    nextExpenseSeq: integer("next_expense_seq").notNull().default(1),
    nextReqSeq: integer("next_req_seq").notNull().default(1),
    nextPoSeq: integer("next_po_seq").notNull().default(1),
    nextGrnSeq: integer("next_grn_seq").notNull().default(1),
    nextSupplierInvSeq: integer("next_supplier_inv_seq").notNull().default(1),
    nextSupplierPaySeq: integer("next_supplier_pay_seq").notNull().default(1),
    nextIssueSeq: integer("next_issue_seq").notNull().default(1),
    nextSaleSeq: integer("next_sale_seq").notNull().default(1),
    nextStocktakeSeq: integer("next_stocktake_seq").notNull().default(1),
    nextAssetSeq: integer("next_asset_seq").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("finance_settings_school_unique").on(table.schoolId),
  ],
);

export const fiscalYears = pgTable(
  "fiscal_years",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    status: fiscalYearStatusEnum("status").notNull().default("OPEN"),
    closedById: uuid("closed_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fiscal_years_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("fiscal_years_school_name_unique").on(
      table.schoolId,
      sql`lower(btrim(${table.name}))`,
    ),
    check("fiscal_years_dates_check", sql`${table.endDate} >= ${table.startDate}`),
    index("fiscal_years_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const fiscalPeriods = pgTable(
  "fiscal_periods",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    fiscalYearId: uuid("fiscal_year_id")
      .notNull()
      .references(() => fiscalYears.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    termId: uuid("term_id").references(() => terms.id, {
      onDelete: "set null",
    }),
    status: fiscalPeriodStatusEnum("status").notNull().default("OPEN"),
    lockedById: uuid("locked_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    checklist: jsonb("checklist").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fiscal_periods_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.fiscalYearId, table.schoolId],
      foreignColumns: [fiscalYears.id, fiscalYears.schoolId],
      name: "fiscal_periods_year_school_fk",
    }).onDelete("cascade"),
    check("fiscal_periods_dates_check", sql`${table.endDate} >= ${table.startDate}`),
    index("fiscal_periods_school_year_idx").on(
      table.schoolId,
      table.fiscalYearId,
      table.status,
    ),
  ],
);

export const accounts = pgTable(
  "gl_accounts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    type: accountTypeEnum("type").notNull(),
    parentId: uuid("parent_id"),
    isPostable: boolean("is_postable").notNull().default(true),
    normalBalance: ledgerDirectionEnum("normal_balance").notNull(),
    systemKey: text("system_key"),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("gl_accounts_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("gl_accounts_school_code_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.code}))`,
    ),
    uniqueIndex("gl_accounts_school_system_key_unique")
      .on(table.schoolId, table.systemKey)
      .where(sql`${table.systemKey} IS NOT NULL`),
    index("gl_accounts_school_type_idx").on(table.schoolId, table.type),
  ],
);

export const costCentres = pgTable(
  "cost_centres",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    headStaffId: uuid("head_staff_id").references(() => staffProfiles.id, {
      onDelete: "set null",
    }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("cost_centres_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("cost_centres_school_name_unique").on(
      table.schoolId,
      sql`lower(btrim(${table.name}))`,
    ),
    foreignKey({
      columns: [table.headStaffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "cost_centres_head_staff_school_fk",
    }).onDelete("set null"),
    index("cost_centres_school_active_idx").on(table.schoolId, table.isActive),
  ],
);

export const journalEntries = pgTable(
  "journal_entries",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    entryNo: text("entry_no").notNull(),
    date: date("date").notNull(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => fiscalPeriods.id),
    sourceType: journalSourceTypeEnum("source_type").notNull(),
    sourceId: text("source_id"),
    description: text("description").notNull(),
    status: journalStatusEnum("status").notNull().default("POSTED"),
    reversedByEntryId: uuid("reversed_by_entry_id"),
    reversesEntryId: uuid("reverses_entry_id"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("journal_entries_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("journal_entries_school_entry_no_unique").on(
      table.schoolId,
      table.entryNo,
    ),
    foreignKey({
      columns: [table.periodId, table.schoolId],
      foreignColumns: [fiscalPeriods.id, fiscalPeriods.schoolId],
      name: "journal_entries_period_school_fk",
    }),
    index("journal_entries_school_date_idx").on(
      table.schoolId,
      table.date,
      table.sourceType,
    ),
  ],
);

export const journalLines = pgTable(
  "journal_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => journalEntries.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id),
    debit: numeric("debit", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    credit: numeric("credit", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    costCentreId: uuid("cost_centre_id").references(() => costCentres.id, {
      onDelete: "set null",
    }),
    memo: text("memo"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("journal_lines_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.entryId, table.schoolId],
      foreignColumns: [journalEntries.id, journalEntries.schoolId],
      name: "journal_lines_entry_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.accountId, table.schoolId],
      foreignColumns: [accounts.id, accounts.schoolId],
      name: "journal_lines_account_school_fk",
    }),
    check(
      "journal_lines_debit_credit_check",
      sql`${table.debit} >= 0 AND ${table.credit} >= 0 AND NOT (${table.debit} > 0 AND ${table.credit} > 0) AND (${table.debit} > 0 OR ${table.credit} > 0)`,
    ),
    index("journal_lines_school_account_idx").on(
      table.schoolId,
      table.accountId,
      table.costCentreId,
    ),
    index("journal_lines_entry_idx").on(table.entryId),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    fiscalYearId: uuid("fiscal_year_id")
      .notNull()
      .references(() => fiscalYears.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    notes: text("notes"),
    status: budgetStatusEnum("status").notNull().default("DRAFT"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("budgets_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.fiscalYearId, table.schoolId],
      foreignColumns: [fiscalYears.id, fiscalYears.schoolId],
      name: "budgets_year_school_fk",
    }).onDelete("cascade"),
    index("budgets_school_year_idx").on(table.schoolId, table.fiscalYearId),
  ],
);

export const budgetLines = pgTable(
  "budget_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    budgetId: uuid("budget_id")
      .notNull()
      .references(() => budgets.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id),
    costCentreId: uuid("cost_centre_id")
      .notNull()
      .references(() => costCentres.id),
    periodId: uuid("period_id").references(() => fiscalPeriods.id, {
      onDelete: "set null",
    }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.budgetId, table.schoolId],
      foreignColumns: [budgets.id, budgets.schoolId],
      name: "budget_lines_budget_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.accountId, table.schoolId],
      foreignColumns: [accounts.id, accounts.schoolId],
      name: "budget_lines_account_school_fk",
    }),
    foreignKey({
      columns: [table.costCentreId, table.schoolId],
      foreignColumns: [costCentres.id, costCentres.schoolId],
      name: "budget_lines_cost_centre_school_fk",
    }),
    check("budget_lines_amount_check", sql`${table.amount} >= 0`),
    index("budget_lines_school_budget_idx").on(table.schoolId, table.budgetId),
  ],
);

export const bankAccounts = pgTable(
  "bank_accounts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: bankAccountTypeEnum("type").notNull(),
    accountNumber: text("account_number"),
    bankName: text("bank_name"),
    paybillOrTill: text("paybill_or_till"),
    ledgerAccountId: uuid("ledger_account_id")
      .notNull()
      .references(() => accounts.id),
    openingBalance: numeric("opening_balance", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("bank_accounts_id_school_unique").on(table.id, table.schoolId),
    foreignKey({
      columns: [table.ledgerAccountId, table.schoolId],
      foreignColumns: [accounts.id, accounts.schoolId],
      name: "bank_accounts_ledger_school_fk",
    }),
    index("bank_accounts_school_type_idx").on(table.schoolId, table.type),
  ],
);

export const bankStatementLines = pgTable(
  "bank_statement_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    bankAccountId: uuid("bank_account_id")
      .notNull()
      .references(() => bankAccounts.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    description: text("description").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    reference: text("reference"),
    matchedJournalLineId: uuid("matched_journal_line_id").references(
      () => journalLines.id,
      { onDelete: "set null" },
    ),
    status: bankStatementLineStatusEnum("status")
      .notNull()
      .default("UNMATCHED"),
    matchedById: uuid("matched_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    matchedAt: timestamp("matched_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.bankAccountId, table.schoolId],
      foreignColumns: [bankAccounts.id, bankAccounts.schoolId],
      name: "bank_statement_lines_bank_school_fk",
    }).onDelete("cascade"),
    index("bank_statement_lines_school_bank_status_idx").on(
      table.schoolId,
      table.bankAccountId,
      table.status,
    ),
  ],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    contactPerson: text("contact_person"),
    phone: text("phone"),
    email: text("email"),
    kraPin: text("kra_pin"),
    category: text("category"),
    paymentTerms: text("payment_terms").default("Net 30"),
    bankName: text("bank_name"),
    bankBranch: text("bank_branch"),
    bankAccountName: text("bank_account_name"),
    bankAccountEncrypted: text("bank_account_encrypted"),
    bankAccountLast4: text("bank_account_last4"),
    mpesaPaybill: text("mpesa_paybill"),
    status: supplierStatusEnum("status").notNull().default("ACTIVE"),
    blockReason: text("block_reason"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("suppliers_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("suppliers_school_code_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.code}))`,
    ),
    index("suppliers_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    expenseNo: text("expense_no").notNull(),
    date: date("date").notNull(),
    payeeName: text("payee_name").notNull(),
    supplierId: uuid("supplier_id").references(() => suppliers.id, {
      onDelete: "set null",
    }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id),
    costCentreId: uuid("cost_centre_id")
      .notNull()
      .references(() => costCentres.id),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    taxAmount: numeric("tax_amount", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    paymentMethod: expensePaymentMethodEnum("payment_method").notNull(),
    bankAccountId: uuid("bank_account_id").references(() => bankAccounts.id, {
      onDelete: "set null",
    }),
    reference: text("reference"),
    receiptUrl: text("receipt_url"),
    description: text("description").notNull(),
    status: expenseStatusEnum("status").notNull().default("DRAFT"),
    rejectionReason: text("rejection_reason"),
    submittedById: uuid("submitted_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    paidById: uuid("paid_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("expenses_school_no_unique").on(table.schoolId, table.expenseNo),
    foreignKey({
      columns: [table.accountId, table.schoolId],
      foreignColumns: [accounts.id, accounts.schoolId],
      name: "expenses_account_school_fk",
    }),
    foreignKey({
      columns: [table.costCentreId, table.schoolId],
      foreignColumns: [costCentres.id, costCentres.schoolId],
      name: "expenses_cost_centre_school_fk",
    }),
    check("expenses_amount_positive_check", sql`${table.amount} > 0`),
    index("expenses_school_status_date_idx").on(
      table.schoolId,
      table.status,
      table.date,
    ),
  ],
);

export const pettyCashFloats = pgTable(
  "petty_cash_floats",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    custodianStaffId: uuid("custodian_staff_id")
      .notNull()
      .references(() => staffProfiles.id),
    ledgerAccountId: uuid("ledger_account_id")
      .notNull()
      .references(() => accounts.id),
    bankAccountId: uuid("bank_account_id").references(() => bankAccounts.id, {
      onDelete: "set null",
    }),
    imprestAmount: numeric("imprest_amount", {
      precision: 14,
      scale: 2,
    }).notNull(),
    currentBalance: numeric("current_balance", {
      precision: 14,
      scale: 2,
    }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("petty_cash_floats_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.custodianStaffId, table.schoolId],
      foreignColumns: [staffProfiles.id, staffProfiles.schoolId],
      name: "petty_cash_floats_custodian_school_fk",
    }),
    index("petty_cash_floats_school_idx").on(table.schoolId),
  ],
);

export const pettyCashVouchers = pgTable(
  "petty_cash_vouchers",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    floatId: uuid("float_id")
      .notNull()
      .references(() => pettyCashFloats.id, { onDelete: "cascade" }),
    voucherNo: text("voucher_no").notNull(),
    date: date("date").notNull(),
    type: text("type").notNull().default("DISBURSEMENT"),
    payeeName: text("payee_name").notNull(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id),
    costCentreId: uuid("cost_centre_id").references(() => costCentres.id, {
      onDelete: "set null",
    }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    purpose: text("purpose").notNull(),
    receiptUrl: text("receipt_url"),
    status: text("status").notNull().default("POSTED"),
    requestedById: uuid("requested_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.floatId, table.schoolId],
      foreignColumns: [pettyCashFloats.id, pettyCashFloats.schoolId],
      name: "petty_cash_vouchers_float_school_fk",
    }).onDelete("cascade"),
    index("petty_cash_vouchers_school_float_idx").on(
      table.schoolId,
      table.floatId,
    ),
  ],
);

export const stores = pgTable(
  "stores",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    location: text("location"),
    custodianStaffId: uuid("custodian_staff_id").references(
      () => staffProfiles.id,
      { onDelete: "set null" },
    ),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stores_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("stores_school_code_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.code}))`,
    ),
    index("stores_school_idx").on(table.schoolId),
  ],
);

export const itemCategories = pgTable(
  "item_categories",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    defaultExpenseAccountId: uuid("default_expense_account_id").references(
      () => accounts.id,
      { onDelete: "set null" },
    ),
    defaultInventoryAccountId: uuid("default_inventory_account_id").references(
      () => accounts.id,
      { onDelete: "set null" },
    ),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("item_categories_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("item_categories_school_name_unique").on(
      table.schoolId,
      sql`lower(btrim(${table.name}))`,
    ),
    index("item_categories_school_idx").on(table.schoolId),
  ],
);

export const items = pgTable(
  "inventory_items",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => itemCategories.id),
    type: itemTypeEnum("type").notNull().default("CONSUMABLE"),
    unit: text("unit").notNull().default("PCS"),
    reorderLevel: numeric("reorder_level", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    standardCost: numeric("standard_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    sellingPrice: numeric("selling_price", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("inventory_items_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("inventory_items_school_sku_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.sku}))`,
    ),
    foreignKey({
      columns: [table.categoryId, table.schoolId],
      foreignColumns: [itemCategories.id, itemCategories.schoolId],
      name: "inventory_items_category_school_fk",
    }),
    index("inventory_items_school_type_idx").on(table.schoolId, table.type),
  ],
);

export const stockBalances = pgTable(
  "stock_balances",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    quantityOnHand: numeric("quantity_on_hand", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    averageCost: numeric("average_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stock_balances_school_store_item_unique").on(
      table.schoolId,
      table.storeId,
      table.itemId,
    ),
    foreignKey({
      columns: [table.storeId, table.schoolId],
      foreignColumns: [stores.id, stores.schoolId],
      name: "stock_balances_store_school_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.itemId, table.schoolId],
      foreignColumns: [items.id, items.schoolId],
      name: "stock_balances_item_school_fk",
    }).onDelete("cascade"),
  ],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    type: stockMovementTypeEnum("type").notNull(),
    quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull(),
    unitCost: numeric("unit_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    totalCost: numeric("total_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    referenceType: text("reference_type"),
    referenceId: text("reference_id"),
    costCentreId: uuid("cost_centre_id").references(() => costCentres.id, {
      onDelete: "set null",
    }),
    performedById: uuid("performed_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("stock_movements_school_item_date_idx").on(
      table.schoolId,
      table.itemId,
      table.createdAt,
    ),
    index("stock_movements_school_store_idx").on(table.schoolId, table.storeId),
  ],
);

export const requisitions = pgTable(
  "requisitions",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    reqNo: text("req_no").notNull(),
    costCentreId: uuid("cost_centre_id")
      .notNull()
      .references(() => costCentres.id),
    requestedByStaffId: uuid("requested_by_staff_id").references(
      () => staffProfiles.id,
      { onDelete: "set null" },
    ),
    requestedById: uuid("requested_by_id")
      .notNull()
      .references(() => users.id),
    requiredDate: date("required_date"),
    justification: text("justification").notNull(),
    totalEstimate: numeric("total_estimate", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    status: requisitionStatusEnum("status").notNull().default("DRAFT"),
    hodApprovedById: uuid("hod_approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    hodApprovedAt: timestamp("hod_approved_at", { withTimezone: true }),
    financeApprovedById: uuid("finance_approved_by_id").references(
      () => users.id,
      { onDelete: "set null" },
    ),
    financeApprovedAt: timestamp("finance_approved_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    budgetWarning: text("budget_warning"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("requisitions_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("requisitions_school_no_unique").on(table.schoolId, table.reqNo),
    foreignKey({
      columns: [table.costCentreId, table.schoolId],
      foreignColumns: [costCentres.id, costCentres.schoolId],
      name: "requisitions_cost_centre_school_fk",
    }),
    index("requisitions_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const requisitionLines = pgTable(
  "requisition_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    requisitionId: uuid("requisition_id")
      .notNull()
      .references(() => requisitions.id, { onDelete: "cascade" }),
    itemId: uuid("item_id").references(() => items.id, {
      onDelete: "set null",
    }),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull(),
    unit: text("unit").notNull().default("PCS"),
    estimatedUnitCost: numeric("estimated_unit_cost", {
      precision: 14,
      scale: 2,
    }).notNull(),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
  },
  (table) => [
    foreignKey({
      columns: [table.requisitionId, table.schoolId],
      foreignColumns: [requisitions.id, requisitions.schoolId],
      name: "requisition_lines_req_school_fk",
    }).onDelete("cascade"),
    index("requisition_lines_req_idx").on(table.requisitionId),
  ],
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    poNo: text("po_no").notNull(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    requisitionId: uuid("requisition_id").references(() => requisitions.id, {
      onDelete: "set null",
    }),
    costCentreId: uuid("cost_centre_id").references(() => costCentres.id, {
      onDelete: "set null",
    }),
    orderDate: date("order_date").notNull(),
    expectedDate: date("expected_date"),
    status: purchaseOrderStatusEnum("status").notNull().default("DRAFT"),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    quotationRef: text("quotation_ref"),
    quotationNotes: text("quotation_notes"),
    quotationUrl: text("quotation_url"),
    terms: text("terms"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("purchase_orders_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("purchase_orders_school_no_unique").on(
      table.schoolId,
      table.poNo,
    ),
    foreignKey({
      columns: [table.supplierId, table.schoolId],
      foreignColumns: [suppliers.id, suppliers.schoolId],
      name: "purchase_orders_supplier_school_fk",
    }),
    index("purchase_orders_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const purchaseOrderLines = pgTable(
  "purchase_order_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    poId: uuid("po_id")
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: "cascade" }),
    itemId: uuid("item_id").references(() => items.id, {
      onDelete: "set null",
    }),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull(),
    receivedQty: numeric("received_qty", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    unitCost: numeric("unit_cost", { precision: 14, scale: 2 }).notNull(),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("purchase_order_lines_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    foreignKey({
      columns: [table.poId, table.schoolId],
      foreignColumns: [purchaseOrders.id, purchaseOrders.schoolId],
      name: "purchase_order_lines_po_school_fk",
    }).onDelete("cascade"),
    index("purchase_order_lines_po_idx").on(table.poId),
  ],
);

export const goodsReceipts = pgTable(
  "goods_receipts",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    grnNo: text("grn_no").notNull(),
    poId: uuid("po_id")
      .notNull()
      .references(() => purchaseOrders.id),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id),
    receivedDate: date("received_date").notNull(),
    deliveryNoteNo: text("delivery_note_no"),
    notes: text("notes"),
    receivedById: uuid("received_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("goods_receipts_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("goods_receipts_school_no_unique").on(
      table.schoolId,
      table.grnNo,
    ),
    foreignKey({
      columns: [table.poId, table.schoolId],
      foreignColumns: [purchaseOrders.id, purchaseOrders.schoolId],
      name: "goods_receipts_po_school_fk",
    }),
    foreignKey({
      columns: [table.storeId, table.schoolId],
      foreignColumns: [stores.id, stores.schoolId],
      name: "goods_receipts_store_school_fk",
    }),
    index("goods_receipts_school_po_idx").on(table.schoolId, table.poId),
  ],
);

export const goodsReceiptLines = pgTable(
  "goods_receipt_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    grnId: uuid("grn_id")
      .notNull()
      .references(() => goodsReceipts.id, { onDelete: "cascade" }),
    poLineId: uuid("po_line_id")
      .notNull()
      .references(() => purchaseOrderLines.id),
    itemId: uuid("item_id").references(() => items.id, {
      onDelete: "set null",
    }),
    description: text("description").notNull(),
    qtyReceived: numeric("qty_received", { precision: 14, scale: 2 }).notNull(),
    qtyRejected: numeric("qty_rejected", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    unitCost: numeric("unit_cost", { precision: 14, scale: 2 }).notNull(),
    rejectionReason: text("rejection_reason"),
  },
  (table) => [
    foreignKey({
      columns: [table.grnId, table.schoolId],
      foreignColumns: [goodsReceipts.id, goodsReceipts.schoolId],
      name: "goods_receipt_lines_grn_school_fk",
    }).onDelete("cascade"),
    index("goods_receipt_lines_grn_idx").on(table.grnId),
  ],
);

export const supplierInvoices = pgTable(
  "supplier_invoices",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    invoiceNo: text("invoice_no").notNull(),
    supplierInvoiceNo: text("supplier_invoice_no").notNull(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    poId: uuid("po_id").references(() => purchaseOrders.id, {
      onDelete: "set null",
    }),
    grnId: uuid("grn_id").references(() => goodsReceipts.id, {
      onDelete: "set null",
    }),
    invoiceDate: date("invoice_date").notNull(),
    dueDate: date("due_date").notNull(),
    subtotalAmount: numeric("subtotal_amount", {
      precision: 14,
      scale: 2,
    }).notNull(),
    vatAmount: numeric("vat_amount", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    withholdingTaxAmount: numeric("withholding_tax_amount", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull(),
    amountPaid: numeric("amount_paid", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    status: supplierInvoiceStatusEnum("status").notNull().default("UNPAID"),
    matchStatus: threeWayMatchStatusEnum("match_status")
      .notNull()
      .default("PENDING"),
    matchNotes: text("match_notes"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedById: uuid("approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("supplier_invoices_id_school_unique").on(
      table.id,
      table.schoolId,
    ),
    uniqueIndex("supplier_invoices_school_no_unique").on(
      table.schoolId,
      table.invoiceNo,
    ),
    foreignKey({
      columns: [table.supplierId, table.schoolId],
      foreignColumns: [suppliers.id, suppliers.schoolId],
      name: "supplier_invoices_supplier_school_fk",
    }),
    index("supplier_invoices_school_status_due_idx").on(
      table.schoolId,
      table.status,
      table.dueDate,
    ),
  ],
);

export const supplierPayments = pgTable(
  "supplier_payments",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    paymentNo: text("payment_no").notNull(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    supplierInvoiceId: uuid("supplier_invoice_id").references(
      () => supplierInvoices.id,
      { onDelete: "set null" },
    ),
    bankAccountId: uuid("bank_account_id")
      .notNull()
      .references(() => bankAccounts.id),
    paymentDate: date("payment_date").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    method: expensePaymentMethodEnum("method").notNull(),
    reference: text("reference"),
    status: supplierPaymentStatusEnum("status")
      .notNull()
      .default("PENDING_RELEASE"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    releasedById: uuid("released_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("supplier_payments_school_no_unique").on(
      table.schoolId,
      table.paymentNo,
    ),
    foreignKey({
      columns: [table.supplierId, table.schoolId],
      foreignColumns: [suppliers.id, suppliers.schoolId],
      name: "supplier_payments_supplier_school_fk",
    }),
    check("supplier_payments_amount_positive_check", sql`${table.amount} > 0`),
    index("supplier_payments_school_status_idx").on(
      table.schoolId,
      table.status,
    ),
  ],
);

export const stockIssues = pgTable(
  "stock_issues",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    issueNo: text("issue_no").notNull(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id),
    issuedToType: stockIssueRecipientTypeEnum("issued_to_type").notNull(),
    costCentreId: uuid("cost_centre_id").references(() => costCentres.id, {
      onDelete: "set null",
    }),
    staffId: uuid("staff_id").references(() => staffProfiles.id, {
      onDelete: "set null",
    }),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "set null",
    }),
    date: date("date").notNull(),
    notes: text("notes"),
    issuedById: uuid("issued_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stock_issues_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("stock_issues_school_no_unique").on(
      table.schoolId,
      table.issueNo,
    ),
    index("stock_issues_school_date_idx").on(table.schoolId, table.date),
  ],
);

export const stockIssueLines = pgTable(
  "stock_issue_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => stockIssues.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull(),
    unitCost: numeric("unit_cost", { precision: 14, scale: 2 }).notNull(),
    totalCost: numeric("total_cost", { precision: 14, scale: 2 }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.issueId, table.schoolId],
      foreignColumns: [stockIssues.id, stockIssues.schoolId],
      name: "stock_issue_lines_issue_school_fk",
    }).onDelete("cascade"),
  ],
);

export const stockSales = pgTable(
  "stock_sales",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    saleNo: text("sale_no").notNull(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    invoiceId: uuid("invoice_id").references(() => invoices.id, {
      onDelete: "set null",
    }),
    date: date("date").notNull(),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull(),
    totalCost: numeric("total_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    notes: text("notes"),
    soldById: uuid("sold_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stock_sales_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("stock_sales_school_no_unique").on(table.schoolId, table.saleNo),
    index("stock_sales_school_student_idx").on(table.schoolId, table.studentId),
  ],
);

export const stockSaleLines = pgTable(
  "stock_sale_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => stockSales.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
    unitCost: numeric("unit_cost", { precision: 14, scale: 2 }).notNull(),
    lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.saleId, table.schoolId],
      foreignColumns: [stockSales.id, stockSales.schoolId],
      name: "stock_sale_lines_sale_school_fk",
    }).onDelete("cascade"),
  ],
);

export const stocktakes = pgTable(
  "stocktakes",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    stocktakeNo: text("stocktake_no").notNull(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id),
    date: date("date").notNull(),
    status: stocktakeStatusEnum("status").notNull().default("OPEN"),
    notes: text("notes"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    postedById: uuid("posted_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntries.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stocktakes_id_school_unique").on(table.id, table.schoolId),
    uniqueIndex("stocktakes_school_no_unique").on(
      table.schoolId,
      table.stocktakeNo,
    ),
    index("stocktakes_school_status_idx").on(table.schoolId, table.status),
  ],
);

export const stocktakeLines = pgTable(
  "stocktake_lines",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    stocktakeId: uuid("stocktake_id")
      .notNull()
      .references(() => stocktakes.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    systemQty: numeric("system_qty", { precision: 14, scale: 2 }).notNull(),
    countedQty: numeric("counted_qty", { precision: 14, scale: 2 }),
    varianceQty: numeric("variance_qty", { precision: 14, scale: 2 }),
    unitCost: numeric("unit_cost", { precision: 14, scale: 2 }).notNull(),
    varianceValue: numeric("variance_value", { precision: 14, scale: 2 }),
    notes: text("notes"),
  },
  (table) => [
    foreignKey({
      columns: [table.stocktakeId, table.schoolId],
      foreignColumns: [stocktakes.id, stocktakes.schoolId],
      name: "stocktake_lines_stocktake_school_fk",
    }).onDelete("cascade"),
  ],
);

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    assetTag: text("asset_tag").notNull(),
    name: text("name").notNull(),
    itemId: uuid("item_id").references(() => items.id, {
      onDelete: "set null",
    }),
    categoryId: uuid("category_id").references(() => itemCategories.id, {
      onDelete: "set null",
    }),
    serialNo: text("serial_no"),
    purchaseDate: date("purchase_date"),
    purchaseCost: numeric("purchase_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0.00"),
    location: text("location"),
    assignedToStaffId: uuid("assigned_to_staff_id").references(
      () => staffProfiles.id,
      { onDelete: "set null" },
    ),
    costCentreId: uuid("cost_centre_id").references(() => costCentres.id, {
      onDelete: "set null",
    }),
    status: assetStatusEnum("status").notNull().default("IN_USE"),
    condition: text("condition").default("Good"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("assets_school_tag_unique").on(
      table.schoolId,
      sql`upper(btrim(${table.assetTag}))`,
    ),
    index("assets_school_status_idx").on(table.schoolId, table.status),
  ],
);

