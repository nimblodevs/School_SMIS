ALTER TYPE "public"."StaffModule" ADD VALUE IF NOT EXISTS 'STAFF_MANAGEMENT';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'STATUTORY_VIEW';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'STAFF_STATUS_CHANGE';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'LEAVE_DECISION';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'CONTRACT_CHANGE';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'ACCOUNT_CHANGE';--> statement-breakpoint
CREATE TYPE "public"."StaffCategory" AS ENUM('TEACHING', 'ADMIN', 'SUPPORT');--> statement-breakpoint
CREATE TYPE "public"."StaffLifecycleStatus" AS ENUM('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'RESIGNED', 'RETIRED', 'TERMINATED', 'DECEASED');--> statement-breakpoint
CREATE TYPE "public"."StaffEmployerType" AS ENUM('TSC', 'BOM', 'PRIVATE', 'CONTRACT', 'VOLUNTEER');--> statement-breakpoint
CREATE TYPE "public"."StaffEmploymentContractType" AS ENUM('PERMANENT', 'FIXED_TERM', 'PART_TIME', 'TEMPORARY');--> statement-breakpoint
CREATE TYPE "public"."StaffQualificationType" AS ENUM('DEGREE', 'DIPLOMA', 'CERTIFICATE', 'PROFESSIONAL');--> statement-breakpoint
CREATE TYPE "public"."StaffSpecializationLevel" AS ENUM('PRIMARY', 'SECONDARY');--> statement-breakpoint
CREATE TYPE "public"."StaffRoleType" AS ENUM('CLASS_TEACHER', 'HOD', 'PATRON', 'COACH', 'BOARDING_MASTER', 'EXAMS_OFFICER', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."StaffDocumentType" AS ENUM('CONTRACT', 'ID_COPY', 'CERTIFICATE', 'APPOINTMENT_LETTER', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."StaffApprovalStatus" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'EXECUTED');--> statement-breakpoint
ALTER TABLE "staff_module_access" ADD COLUMN IF NOT EXISTS "can_view_statutory" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "teachers" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "staff" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN IF NOT EXISTS "code" text;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN IF NOT EXISTS "requires_approval" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN IF NOT EXISTS "is_paid" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN IF NOT EXISTS "allow_carry_over" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN IF NOT EXISTS "max_carry_over_days" numeric(6, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_balances" ADD COLUMN IF NOT EXISTS "staff_profile_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_balances" DROP CONSTRAINT IF EXISTS "leave_balances_exactly_one_employee_check";--> statement-breakpoint
ALTER TABLE "leave_balances" ADD CONSTRAINT "leave_balances_exactly_one_employee_check" CHECK (("leave_balances"."staff_profile_id" IS NOT NULL) OR ((CASE WHEN "leave_balances"."teacher_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "leave_balances"."staff_id" IS NULL THEN 0 ELSE 1 END) = 1));--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "staff_profile_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "cover_staff_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "approval_stage" text DEFAULT 'PENDING_ADMIN' NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "hod_reviewed_by_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "hod_reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "hod_note" text;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "review_note" text;--> statement-breakpoint
ALTER TABLE "leave_requests" DROP CONSTRAINT IF EXISTS "leave_requests_exactly_one_employee_check";--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_exactly_one_employee_check" CHECK (("leave_requests"."staff_profile_id" IS NOT NULL) OR ((CASE WHEN "leave_requests"."teacher_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "leave_requests"."staff_id" IS NULL THEN 0 ELSE 1 END) = 1));--> statement-breakpoint
CREATE TABLE "staff_hr_settings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"retirement_age" integer DEFAULT 60 NOT NULL,
	"two_level_leave_approval" boolean DEFAULT true NOT NULL,
	"public_directory_enabled" boolean DEFAULT false NOT NULL,
	"contract_alert_days" integer DEFAULT 60 NOT NULL,
	"probation_alert_days" integer DEFAULT 30 NOT NULL,
	"document_alert_days" integer DEFAULT 60 NOT NULL,
	"overdue_leave_hours" integer DEFAULT 72 NOT NULL,
	"statutory_retention_years" integer DEFAULT 7 NOT NULL,
	"staff_no_prefix" text DEFAULT 'STF' NOT NULL,
	"next_staff_sequence" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_hr_settings_school_unique" ON "staff_hr_settings" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "staff_hr_settings" ADD CONSTRAINT "staff_hr_settings_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"branch_id" uuid,
	"user_id" uuid,
	"legacy_teacher_id" uuid,
	"legacy_staff_id" uuid,
	"staff_no" text NOT NULL,
	"first_name" text NOT NULL,
	"middle_name" text,
	"last_name" text NOT NULL,
	"gender" "Gender",
	"date_of_birth" date,
	"national_id" text,
	"passport_number" text,
	"phone" text,
	"email" text,
	"address" text,
	"category" "StaffCategory" DEFAULT 'TEACHING' NOT NULL,
	"status" "StaffLifecycleStatus" DEFAULT 'ACTIVE' NOT NULL,
	"photo_url" text,
	"date_joined" date DEFAULT now() NOT NULL,
	"date_left" date,
	"onboarding_checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"exit_checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_id_school_unique" ON "staff_profiles" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_school_staff_no_unique" ON "staff_profiles" USING btree ("school_id","staff_no");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_user_id_unique" ON "staff_profiles" USING btree ("user_id") WHERE "staff_profiles"."user_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_legacy_teacher_unique" ON "staff_profiles" USING btree ("legacy_teacher_id") WHERE "staff_profiles"."legacy_teacher_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_legacy_staff_unique" ON "staff_profiles" USING btree ("legacy_staff_id") WHERE "staff_profiles"."legacy_staff_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_school_national_id_unique" ON "staff_profiles" USING btree ("school_id", upper(btrim("national_id"))) WHERE "staff_profiles"."national_id" IS NOT NULL AND btrim("staff_profiles"."national_id") <> '';--> statement-breakpoint
CREATE INDEX "staff_profiles_school_category_status_idx" ON "staff_profiles" USING btree ("school_id","category","status");--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_legacy_teacher_id_teachers_id_fk" FOREIGN KEY ("legacy_teacher_id") REFERENCES "public"."teachers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_legacy_staff_id_staff_id_fk" FOREIGN KEY ("legacy_staff_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_branch_school_fk" FOREIGN KEY ("branch_id","school_id") REFERENCES "public"."school_branches"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"description" text,
	"head_staff_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "departments_id_school_unique" ON "departments" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "departments_school_name_unique" ON "departments" USING btree ("school_id", lower(btrim("name")));--> statement-breakpoint
CREATE INDEX "departments_school_active_idx" ON "departments" USING btree ("school_id","is_active");--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_head_staff_id_staff_profiles_id_fk" FOREIGN KEY ("head_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_head_staff_school_fk" FOREIGN KEY ("head_staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_employments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"employer_type" "StaffEmployerType" DEFAULT 'BOM' NOT NULL,
	"tsc_number" text,
	"job_title" text NOT NULL,
	"department_id" uuid,
	"contract_type" "StaffEmploymentContractType" DEFAULT 'PERMANENT' NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"probation_end_date" date,
	"reports_to_staff_id" uuid,
	"document_url" text,
	"notes" text,
	"is_current" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_employments_dates_check" CHECK ("staff_employments"."end_date" IS NULL OR "staff_employments"."end_date" >= "staff_employments"."start_date")
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_employments_id_school_unique" ON "staff_employments" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_employments_current_staff_unique" ON "staff_employments" USING btree ("staff_id") WHERE "staff_employments"."is_current" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_employments_school_tsc_unique" ON "staff_employments" USING btree ("school_id", upper(btrim("tsc_number"))) WHERE "staff_employments"."tsc_number" IS NOT NULL AND btrim("staff_employments"."tsc_number") <> '';--> statement-breakpoint
CREATE INDEX "staff_employments_school_current_idx" ON "staff_employments" USING btree ("school_id","is_current");--> statement-breakpoint
ALTER TABLE "staff_employments" ADD CONSTRAINT "staff_employments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_employments" ADD CONSTRAINT "staff_employments_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_employments" ADD CONSTRAINT "staff_employments_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_employments" ADD CONSTRAINT "staff_employments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_employments" ADD CONSTRAINT "staff_employments_department_school_fk" FOREIGN KEY ("department_id","school_id") REFERENCES "public"."departments"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_employments" ADD CONSTRAINT "staff_employments_reports_to_staff_id_staff_profiles_id_fk" FOREIGN KEY ("reports_to_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_qualifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"type" "StaffQualificationType" NOT NULL,
	"title" text NOT NULL,
	"institution" text NOT NULL,
	"year_awarded" integer,
	"grade_or_level" text,
	"registration_no" text,
	"document_url" text,
	"expires_at" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "staff_qualifications_school_staff_idx" ON "staff_qualifications" USING btree ("school_id","staff_id");--> statement-breakpoint
ALTER TABLE "staff_qualifications" ADD CONSTRAINT "staff_qualifications_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_qualifications" ADD CONSTRAINT "staff_qualifications_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_qualifications" ADD CONSTRAINT "staff_qualifications_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_subject_specializations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"level" "StaffSpecializationLevel" DEFAULT 'SECONDARY' NOT NULL,
	"is_qualified" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_subject_spec_unique" ON "staff_subject_specializations" USING btree ("staff_id","subject_id","level");--> statement-breakpoint
CREATE INDEX "staff_subject_spec_school_subject_idx" ON "staff_subject_specializations" USING btree ("school_id","subject_id");--> statement-breakpoint
ALTER TABLE "staff_subject_specializations" ADD CONSTRAINT "staff_subject_spec_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_subject_specializations" ADD CONSTRAINT "staff_subject_spec_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_subject_specializations" ADD CONSTRAINT "staff_subject_spec_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_subject_specializations" ADD CONSTRAINT "staff_subject_spec_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_subject_specializations" ADD CONSTRAINT "staff_subject_spec_subject_school_fk" FOREIGN KEY ("subject_id","school_id") REFERENCES "public"."subjects"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_role_assignments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"role" "StaffRoleType" NOT NULL,
	"class_level_id" uuid,
	"stream_id" uuid,
	"department_id" uuid,
	"activity_id" uuid,
	"custom_title" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"rolled_from_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_role_assignments_class_teacher_unique" ON "staff_role_assignments" USING btree ("school_id","academic_year_id","stream_id") WHERE "staff_role_assignments"."role" = 'CLASS_TEACHER' AND "staff_role_assignments"."stream_id" IS NOT NULL AND "staff_role_assignments"."is_active" = true;--> statement-breakpoint
CREATE INDEX "staff_role_assignments_school_year_idx" ON "staff_role_assignments" USING btree ("school_id","academic_year_id");--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_class_level_id_class_levels_id_fk" FOREIGN KEY ("class_level_id") REFERENCES "public"."class_levels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_documents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"type" "StaffDocumentType" NOT NULL,
	"title" text NOT NULL,
	"file_url" text NOT NULL,
	"expires_at" date,
	"notes" text,
	"uploaded_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "staff_documents_school_staff_idx" ON "staff_documents" USING btree ("school_id","staff_id");--> statement-breakpoint
ALTER TABLE "staff_documents" ADD CONSTRAINT "staff_documents_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_documents" ADD CONSTRAINT "staff_documents_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_documents" ADD CONSTRAINT "staff_documents_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_documents" ADD CONSTRAINT "staff_documents_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_emergency_contacts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"name" text NOT NULL,
	"relationship" text NOT NULL,
	"phone" text NOT NULL,
	"alt_phone" text,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "staff_emergency_contacts_school_staff_idx" ON "staff_emergency_contacts" USING btree ("school_id","staff_id");--> statement-breakpoint
ALTER TABLE "staff_emergency_contacts" ADD CONSTRAINT "staff_emergency_contacts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_emergency_contacts" ADD CONSTRAINT "staff_emergency_contacts_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_emergency_contacts" ADD CONSTRAINT "staff_emergency_contacts_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_statutory_info" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"kra_pin_encrypted" text,
	"kra_pin_last4" text,
	"nssf_no_encrypted" text,
	"nssf_no_last4" text,
	"sha_no_encrypted" text,
	"sha_no_last4" text,
	"bank_name" text,
	"bank_branch" text,
	"bank_account_name" text,
	"bank_account_encrypted" text,
	"bank_account_last4" text,
	"pending_bank_change" jsonb,
	"updated_by_id" uuid,
	"approved_by_id" uuid,
	"retention_until" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_statutory_info_staff_unique" ON "staff_statutory_info" USING btree ("staff_id");--> statement-breakpoint
CREATE INDEX "staff_statutory_info_school_idx" ON "staff_statutory_info" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "staff_statutory_info" ADD CONSTRAINT "staff_statutory_info_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_statutory_info" ADD CONSTRAINT "staff_statutory_info_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_statutory_info" ADD CONSTRAINT "staff_statutory_info_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_statutory_info" ADD CONSTRAINT "staff_statutory_info_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_statutory_info" ADD CONSTRAINT "staff_statutory_info_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_status_changes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"from_status" "StaffLifecycleStatus" NOT NULL,
	"to_status" "StaffLifecycleStatus" NOT NULL,
	"effective_date" date NOT NULL,
	"reason" text NOT NULL,
	"approval_status" "StaffApprovalStatus" DEFAULT 'EXECUTED' NOT NULL,
	"requested_by_id" uuid,
	"approved_by_id" uuid,
	"approved_at" timestamp with time zone,
	"exit_checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "staff_status_changes_school_staff_idx" ON "staff_status_changes" USING btree ("school_id","staff_id");--> statement-breakpoint
ALTER TABLE "staff_status_changes" ADD CONSTRAINT "staff_status_changes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_status_changes" ADD CONSTRAINT "staff_status_changes_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_status_changes" ADD CONSTRAINT "staff_status_changes_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_status_changes" ADD CONSTRAINT "staff_status_changes_requested_by_id_users_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_status_changes" ADD CONSTRAINT "staff_status_changes_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Tenant RLS Policies for Staff Management v1 tables
ALTER TABLE public.staff_hr_settings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_hr_settings FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_hr_settings_tenant_read ON public.staff_hr_settings FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_hr_settings_tenant_write ON public.staff_hr_settings FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_profiles FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_profiles_tenant_read ON public.staff_profiles FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_profiles_tenant_write ON public.staff_profiles FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.departments FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY departments_tenant_read ON public.departments FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY departments_tenant_write ON public.departments FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_employments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_employments FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_employments_tenant_read ON public.staff_employments FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_employments_tenant_write ON public.staff_employments FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_qualifications ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_qualifications FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_qualifications_tenant_read ON public.staff_qualifications FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_qualifications_tenant_write ON public.staff_qualifications FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_subject_specializations ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_subject_specializations FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_subject_spec_tenant_read ON public.staff_subject_specializations FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_subject_spec_tenant_write ON public.staff_subject_specializations FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_role_assignments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_role_assignments FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_role_assignments_tenant_read ON public.staff_role_assignments FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_role_assignments_tenant_write ON public.staff_role_assignments FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_documents ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_documents FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_documents_tenant_read ON public.staff_documents FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_documents_tenant_write ON public.staff_documents FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_emergency_contacts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_emergency_contacts FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_emergency_contacts_tenant_read ON public.staff_emergency_contacts FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_emergency_contacts_tenant_write ON public.staff_emergency_contacts FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_statutory_info ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_statutory_info FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_statutory_info_tenant_read ON public.staff_statutory_info FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_statutory_info_tenant_write ON public.staff_statutory_info FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.staff_status_changes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_status_changes FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_status_changes_tenant_read ON public.staff_status_changes FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY staff_status_changes_tenant_write ON public.staff_status_changes FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());
