ALTER TYPE "public"."StaffModule" ADD VALUE IF NOT EXISTS 'STUDENT_TRANSITIONS';--> statement-breakpoint
ALTER TYPE "public"."StudentLifecycleStatus" ADD VALUE IF NOT EXISTS 'SUSPENDED';--> statement-breakpoint
ALTER TYPE "public"."StudentLifecycleStatus" ADD VALUE IF NOT EXISTS 'TRANSFERRED_OUT';--> statement-breakpoint
ALTER TYPE "public"."StudentLifecycleStatus" ADD VALUE IF NOT EXISTS 'EXPELLED';--> statement-breakpoint
CREATE TYPE "public"."ExitClearanceDepartment" AS ENUM('FEES', 'LIBRARY', 'STORES', 'BOARDING', 'TEXTBOOKS', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."ExitClearanceStatus" AS ENUM('PENDING', 'CLEARED', 'WAIVED');--> statement-breakpoint
CREATE TYPE "public"."PromotionDecision" AS ENUM('PROMOTE', 'REPEAT', 'GRADUATE', 'HOLD', 'EXCLUDE');--> statement-breakpoint
CREATE TYPE "public"."PromotionRunStatus" AS ENUM('DRAFT', 'APPROVED', 'EXECUTED', 'ROLLED_BACK');--> statement-breakpoint
CREATE TYPE "public"."TransitionEventType" AS ENUM('PROMOTION', 'REPETITION', 'SUSPENSION', 'EXPULSION', 'WITHDRAWAL', 'TRANSFER_OUT', 'TRANSFER_IN', 'GRADUATION', 'REINSTATEMENT', 'RE_ADMISSION', 'REVERSAL');--> statement-breakpoint
CREATE TYPE "public"."TransitionFeePolicy" AS ENUM('WARN', 'BLOCK', 'IGNORE');--> statement-breakpoint
ALTER TABLE "class_levels" ADD COLUMN IF NOT EXISTS "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "class_levels" ADD COLUMN IF NOT EXISTS "is_final" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "school_settings" ADD COLUMN IF NOT EXISTS "final_class_level_id" uuid;--> statement-breakpoint
ALTER TABLE "school_settings" ADD COLUMN IF NOT EXISTS "transition_fee_policy" "TransitionFeePolicy" DEFAULT 'WARN' NOT NULL;--> statement-breakpoint
ALTER TABLE "school_settings" ADD COLUMN IF NOT EXISTS "promotion_rollback_window_hours" integer DEFAULT 72 NOT NULL;--> statement-breakpoint
ALTER TABLE "school_settings" ADD CONSTRAINT "school_settings_final_class_level_id_class_levels_id_fk" FOREIGN KEY ("final_class_level_id") REFERENCES "public"."class_levels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_settings" ADD CONSTRAINT "school_settings_rollback_window_check" CHECK ("school_settings"."promotion_rollback_window_hours" >= 0 AND "school_settings"."promotion_rollback_window_hours" <= 720);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "is_repeating" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "term_id" uuid;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "is_repeating" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "promotion_run_id" uuid;--> statement-breakpoint
DROP INDEX IF EXISTS "enrollments_student_year_unique";--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "enrollments_active_student_term_unique" ON "enrollments" USING btree ("student_id","term_id") WHERE "enrollments"."status" = 'ACTIVE' AND "enrollments"."term_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "enrollments_active_student_year_unique" ON "enrollments" USING btree ("student_id","academic_year_id") WHERE "enrollments"."status" = 'ACTIVE' AND "enrollments"."term_id" IS NULL;--> statement-breakpoint
CREATE INDEX "enrollments_student_status_idx" ON "enrollments" USING btree ("school_id","student_id","status");--> statement-breakpoint
CREATE TABLE "student_status_changes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"type" "TransitionEventType" NOT NULL,
	"from_status" "StudentLifecycleStatus" NOT NULL,
	"to_status" "StudentLifecycleStatus" NOT NULL,
	"effective_date" date NOT NULL,
	"term_id" uuid,
	"academic_year_id" uuid,
	"reason" text NOT NULL,
	"reference_no" text,
	"approved_by" uuid,
	"document_url" text,
	"metadata" jsonb,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suspensions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status_change_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"conditions" text,
	"auto_reinstate" boolean DEFAULT true NOT NULL,
	"reinstated_at" timestamp with time zone,
	"reinstated_by" uuid,
	"reinstate_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suspensions_date_range_check" CHECK ("suspensions"."end_date" >= "suspensions"."start_date")
);
--> statement-breakpoint
CREATE TABLE "transfers_out" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status_change_id" uuid,
	"destination_school" text NOT NULL,
	"reason" text NOT NULL,
	"effective_date" date NOT NULL,
	"status" text DEFAULT 'REQUESTED' NOT NULL,
	"transfer_letter_no" text,
	"issued_at" timestamp with time zone,
	"documents_released" boolean DEFAULT false NOT NULL,
	"documents_released_at" timestamp with time zone,
	"requested_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transfers_in" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid,
	"admission_application_id" uuid,
	"previous_school" text NOT NULL,
	"previous_class" text NOT NULL,
	"previous_admission_no" text,
	"previous_results_summary" text,
	"documents_received" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"placement_class_level_id" uuid NOT NULL,
	"placement_stream_id" uuid,
	"academic_year_id" uuid,
	"term_id" uuid,
	"status" text DEFAULT 'PENDING_APPROVAL' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"status_change_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exit_clearances" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status_change_id" uuid,
	"transfer_out_id" uuid,
	"exit_type" text NOT NULL,
	"status" "ExitClearanceStatus" DEFAULT 'PENDING' NOT NULL,
	"fee_balance_snapshot" numeric(12, 2) DEFAULT '0' NOT NULL,
	"waive_reason" text,
	"waived_by" uuid,
	"completed_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exit_clearance_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"clearance_id" uuid NOT NULL,
	"department" "ExitClearanceDepartment" NOT NULL,
	"is_cleared" boolean DEFAULT false NOT NULL,
	"cleared_by" uuid,
	"cleared_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "promotion_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"class_level_id" uuid NOT NULL,
	"min_average" numeric(5, 2) DEFAULT '50.00' NOT NULL,
	"required_subjects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"require_fee_clearance" boolean DEFAULT false NOT NULL,
	"auto_graduate_final_class" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "promotion_rules_min_average_range_check" CHECK ("promotion_rules"."min_average" >= 0 AND "promotion_rules"."min_average" <= 100)
);
--> statement-breakpoint
CREATE TABLE "promotion_runs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"from_academic_year_id" uuid NOT NULL,
	"to_academic_year_id" uuid NOT NULL,
	"to_term_id" uuid,
	"status" "PromotionRunStatus" DEFAULT 'DRAFT' NOT NULL,
	"stream_mode" text DEFAULT 'KEEP' NOT NULL,
	"notes" text,
	"created_by" uuid NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"executed_by" uuid,
	"executed_at" timestamp with time zone,
	"rolled_back_by" uuid,
	"rolled_back_at" timestamp with time zone,
	"rollback_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promotion_run_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"from_class_level_id" uuid NOT NULL,
	"from_stream_id" uuid NOT NULL,
	"from_enrollment_id" uuid NOT NULL,
	"average_score" numeric(5, 2),
	"fee_arrears" numeric(12, 2) DEFAULT '0' NOT NULL,
	"fee_clearance_flag" boolean DEFAULT false NOT NULL,
	"proposed_decision" "PromotionDecision" NOT NULL,
	"decision" "PromotionDecision" NOT NULL,
	"to_class_level_id" uuid,
	"to_stream_id" uuid,
	"reason" text,
	"overridden_by" uuid,
	"overridden_at" timestamp with time zone,
	"created_enrollment_id" uuid,
	"executed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "graduation_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"class_level_id" uuid,
	"certificate_no" text NOT NULL,
	"ceremony_date" date NOT NULL,
	"final_results_ref" text,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status_change_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "student_status_changes_id_school_unique" ON "student_status_changes" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "student_status_changes_school_student_created_idx" ON "student_status_changes" USING btree ("school_id","student_id","created_at");--> statement-breakpoint
CREATE INDEX "student_status_changes_school_type_date_idx" ON "student_status_changes" USING btree ("school_id","type","effective_date");--> statement-breakpoint
CREATE UNIQUE INDEX "suspensions_id_school_unique" ON "suspensions" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "suspensions_status_change_unique" ON "suspensions" USING btree ("status_change_id");--> statement-breakpoint
CREATE INDEX "suspensions_school_active_end_idx" ON "suspensions" USING btree ("school_id","reinstated_at","end_date");--> statement-breakpoint
CREATE UNIQUE INDEX "transfers_out_id_school_unique" ON "transfers_out" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transfers_out_school_letter_unique" ON "transfers_out" USING btree ("school_id","transfer_letter_no") WHERE "transfers_out"."transfer_letter_no" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "transfers_out_school_student_idx" ON "transfers_out" USING btree ("school_id","student_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "transfers_in_id_school_unique" ON "transfers_in" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "transfers_in_school_status_idx" ON "transfers_in" USING btree ("school_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "exit_clearances_id_school_unique" ON "exit_clearances" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "exit_clearances_school_student_status_idx" ON "exit_clearances" USING btree ("school_id","student_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "exit_clearance_items_clearance_dept_unique" ON "exit_clearance_items" USING btree ("clearance_id","department");--> statement-breakpoint
CREATE INDEX "exit_clearance_items_school_clearance_idx" ON "exit_clearance_items" USING btree ("school_id","clearance_id");--> statement-breakpoint
CREATE UNIQUE INDEX "promotion_rules_id_school_unique" ON "promotion_rules" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "promotion_rules_school_class_unique" ON "promotion_rules" USING btree ("school_id","class_level_id");--> statement-breakpoint
CREATE UNIQUE INDEX "promotion_runs_id_school_unique" ON "promotion_runs" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "promotion_runs_school_status_idx" ON "promotion_runs" USING btree ("school_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "promotion_run_items_run_student_unique" ON "promotion_run_items" USING btree ("run_id","student_id");--> statement-breakpoint
CREATE INDEX "promotion_run_items_school_run_idx" ON "promotion_run_items" USING btree ("school_id","run_id");--> statement-breakpoint
CREATE UNIQUE INDEX "graduation_records_school_student_year_unique" ON "graduation_records" USING btree ("school_id","student_id","academic_year_id");--> statement-breakpoint
CREATE UNIQUE INDEX "graduation_records_school_cert_unique" ON "graduation_records" USING btree ("school_id","certificate_no");--> statement-breakpoint
CREATE INDEX "graduation_records_school_year_idx" ON "graduation_records" USING btree ("school_id","academic_year_id");--> statement-breakpoint
ALTER TABLE "student_status_changes" ADD CONSTRAINT "student_status_changes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_status_changes" ADD CONSTRAINT "student_status_changes_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_status_changes" ADD CONSTRAINT "student_status_changes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_status_changes" ADD CONSTRAINT "student_status_changes_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_status_changes" ADD CONSTRAINT "student_status_changes_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_status_changes" ADD CONSTRAINT "student_status_changes_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suspensions" ADD CONSTRAINT "suspensions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suspensions" ADD CONSTRAINT "suspensions_reinstated_by_users_id_fk" FOREIGN KEY ("reinstated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suspensions" ADD CONSTRAINT "suspensions_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suspensions" ADD CONSTRAINT "suspensions_status_change_school_fk" FOREIGN KEY ("status_change_id","school_id") REFERENCES "public"."student_status_changes"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_out" ADD CONSTRAINT "transfers_out_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_out" ADD CONSTRAINT "transfers_out_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_out" ADD CONSTRAINT "transfers_out_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_out" ADD CONSTRAINT "transfers_out_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_out" ADD CONSTRAINT "transfers_out_status_change_school_fk" FOREIGN KEY ("status_change_id","school_id") REFERENCES "public"."student_status_changes"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_application_school_fk" FOREIGN KEY ("admission_application_id","school_id") REFERENCES "public"."admission_applications"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_class_level_school_fk" FOREIGN KEY ("placement_class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_stream_school_fk" FOREIGN KEY ("placement_stream_id","school_id") REFERENCES "public"."streams"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers_in" ADD CONSTRAINT "transfers_in_status_change_school_fk" FOREIGN KEY ("status_change_id","school_id") REFERENCES "public"."student_status_changes"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearances" ADD CONSTRAINT "exit_clearances_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearances" ADD CONSTRAINT "exit_clearances_waived_by_users_id_fk" FOREIGN KEY ("waived_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearances" ADD CONSTRAINT "exit_clearances_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearances" ADD CONSTRAINT "exit_clearances_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearances" ADD CONSTRAINT "exit_clearances_status_change_school_fk" FOREIGN KEY ("status_change_id","school_id") REFERENCES "public"."student_status_changes"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearances" ADD CONSTRAINT "exit_clearances_transfer_out_school_fk" FOREIGN KEY ("transfer_out_id","school_id") REFERENCES "public"."transfers_out"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearance_items" ADD CONSTRAINT "exit_clearance_items_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearance_items" ADD CONSTRAINT "exit_clearance_items_cleared_by_users_id_fk" FOREIGN KEY ("cleared_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearance_items" ADD CONSTRAINT "exit_clearance_items_clearance_school_fk" FOREIGN KEY ("clearance_id","school_id") REFERENCES "public"."exit_clearances"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_rules" ADD CONSTRAINT "promotion_rules_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_rules" ADD CONSTRAINT "promotion_rules_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_rules" ADD CONSTRAINT "promotion_rules_class_level_school_fk" FOREIGN KEY ("class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_executed_by_users_id_fk" FOREIGN KEY ("executed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_rolled_back_by_users_id_fk" FOREIGN KEY ("rolled_back_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_from_year_school_fk" FOREIGN KEY ("from_academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_to_year_school_fk" FOREIGN KEY ("to_academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_runs" ADD CONSTRAINT "promotion_runs_to_term_school_fk" FOREIGN KEY ("to_term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_overridden_by_users_id_fk" FOREIGN KEY ("overridden_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_run_school_fk" FOREIGN KEY ("run_id","school_id") REFERENCES "public"."promotion_runs"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_from_class_school_fk" FOREIGN KEY ("from_class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_from_stream_school_fk" FOREIGN KEY ("from_stream_id","school_id") REFERENCES "public"."streams"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_from_enrollment_school_fk" FOREIGN KEY ("from_enrollment_id","school_id") REFERENCES "public"."enrollments"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_to_class_school_fk" FOREIGN KEY ("to_class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_run_items" ADD CONSTRAINT "promotion_run_items_to_stream_school_fk" FOREIGN KEY ("to_stream_id","school_id") REFERENCES "public"."streams"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_class_school_fk" FOREIGN KEY ("class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_status_change_school_fk" FOREIGN KEY ("status_change_id","school_id") REFERENCES "public"."student_status_changes"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE public.student_status_changes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.student_status_changes FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY student_status_changes_tenant_read ON public.student_status_changes FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY student_status_changes_tenant_write ON public.student_status_changes FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.suspensions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.suspensions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY suspensions_tenant_read ON public.suspensions FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY suspensions_tenant_write ON public.suspensions FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.transfers_out ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.transfers_out FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY transfers_out_tenant_read ON public.transfers_out FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY transfers_out_tenant_write ON public.transfers_out FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.transfers_in ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.transfers_in FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY transfers_in_tenant_read ON public.transfers_in FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY transfers_in_tenant_write ON public.transfers_in FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.exit_clearances ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.exit_clearances FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY exit_clearances_tenant_read ON public.exit_clearances FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY exit_clearances_tenant_write ON public.exit_clearances FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.exit_clearance_items ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.exit_clearance_items FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY exit_clearance_items_tenant_read ON public.exit_clearance_items FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY exit_clearance_items_tenant_write ON public.exit_clearance_items FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.promotion_rules ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.promotion_rules FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY promotion_rules_tenant_read ON public.promotion_rules FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY promotion_rules_tenant_write ON public.promotion_rules FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.promotion_runs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.promotion_runs FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY promotion_runs_tenant_read ON public.promotion_runs FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY promotion_runs_tenant_write ON public.promotion_runs FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.promotion_run_items ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.promotion_run_items FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY promotion_run_items_tenant_read ON public.promotion_run_items FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY promotion_run_items_tenant_write ON public.promotion_run_items FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.graduation_records ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.graduation_records FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY graduation_records_tenant_read ON public.graduation_records FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY graduation_records_tenant_write ON public.graduation_records FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);
