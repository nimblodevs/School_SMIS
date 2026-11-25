CREATE TYPE "public"."TimetablePeriodType" AS ENUM('LESSON', 'BREAK', 'LUNCH', 'ASSEMBLY', 'GAMES');--> statement-breakpoint
CREATE TYPE "public"."TimetableRoomType" AS ENUM('CLASSROOM', 'LAB', 'HALL', 'FIELD', 'LIBRARY', 'ICT');--> statement-breakpoint
CREATE TYPE "public"."TeacherAvailabilityStatus" AS ENUM('AVAILABLE', 'UNAVAILABLE', 'PREFERRED_OFF');--> statement-breakpoint
CREATE TYPE "public"."TeacherAvailabilityApprovalStatus" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."TimetableVersionStatus" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."SubstitutionStatus" AS ENUM('PENDING', 'ASSIGNED', 'NO_COVER_NEEDED');--> statement-breakpoint
CREATE TYPE "public"."TimetableChangeAction" AS ENUM('CREATED', 'UPDATED', 'MOVED', 'SWAPPED', 'DELETED', 'LOCKED', 'UNLOCKED', 'PUBLISHED', 'ARCHIVED');--> statement-breakpoint
CREATE TABLE "timetable_settings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"days_of_week" jsonb DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY"]'::jsonb NOT NULL,
	"default_periods_per_day" integer DEFAULT 8 NOT NULL,
	"allow_double_periods" boolean DEFAULT true NOT NULL,
	"max_consecutive_lessons_per_teacher" integer DEFAULT 3 NOT NULL,
	"max_lessons_per_teacher_per_day" integer DEFAULT 6 NOT NULL,
	"require_lab_for_practical" boolean DEFAULT true NOT NULL,
	"updated_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timetable_settings_bounds_check" CHECK ("timetable_settings"."default_periods_per_day" >= 1 AND "timetable_settings"."default_periods_per_day" <= 16 AND "timetable_settings"."max_consecutive_lessons_per_teacher" >= 1 AND "timetable_settings"."max_consecutive_lessons_per_teacher" <= 12 AND "timetable_settings"."max_lessons_per_teacher_per_day" >= 1 AND "timetable_settings"."max_lessons_per_teacher_per_day" <= 16)
);--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_settings_school_unique" ON "timetable_settings" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "timetable_settings" ADD CONSTRAINT "timetable_settings_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_settings" ADD CONSTRAINT "timetable_settings_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "timetable_periods" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"type" "TimetablePeriodType" DEFAULT 'LESSON' NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL,
	"day_of_week" "Weekday",
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timetable_periods_time_range_check" CHECK ("timetable_periods"."end_time" > "timetable_periods"."start_time")
);--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_periods_id_school_unique" ON "timetable_periods" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "timetable_periods_school_order_idx" ON "timetable_periods" USING btree ("school_id","sort_order");--> statement-breakpoint
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "timetable_rooms" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"branch_id" uuid,
	"name" text NOT NULL,
	"code" text,
	"type" "TimetableRoomType" DEFAULT 'CLASSROOM' NOT NULL,
	"capacity" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timetable_rooms_capacity_positive_check" CHECK ("timetable_rooms"."capacity" IS NULL OR "timetable_rooms"."capacity" > 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_rooms_id_school_unique" ON "timetable_rooms" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_rooms_school_name_unique" ON "timetable_rooms" USING btree ("school_id",upper(btrim("name")));--> statement-breakpoint
CREATE INDEX "timetable_rooms_school_type_active_idx" ON "timetable_rooms" USING btree ("school_id","type","is_active");--> statement-breakpoint
ALTER TABLE "timetable_rooms" ADD CONSTRAINT "timetable_rooms_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_rooms" ADD CONSTRAINT "timetable_rooms_branch_id_school_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."school_branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_rooms" ADD CONSTRAINT "timetable_rooms_branch_school_fk" FOREIGN KEY ("branch_id","school_id") REFERENCES "public"."school_branches"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "subject_allocations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"academic_year_id" uuid,
	"term_id" uuid NOT NULL,
	"class_level_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"teacher_id" uuid NOT NULL,
	"lessons_per_week" integer DEFAULT 4 NOT NULL,
	"requires_double" boolean DEFAULT false NOT NULL,
	"preferred_room_type" "TimetableRoomType",
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subject_allocations_lessons_positive_check" CHECK ("subject_allocations"."lessons_per_week" >= 1 AND "subject_allocations"."lessons_per_week" <= 25)
);--> statement-breakpoint
CREATE UNIQUE INDEX "subject_allocations_id_school_unique" ON "subject_allocations" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subject_allocations_term_stream_subject_unique" ON "subject_allocations" USING btree ("school_id","term_id","stream_id","subject_id");--> statement-breakpoint
CREATE INDEX "subject_allocations_school_term_stream_idx" ON "subject_allocations" USING btree ("school_id","term_id","stream_id");--> statement-breakpoint
CREATE INDEX "subject_allocations_school_teacher_idx" ON "subject_allocations" USING btree ("school_id","teacher_id");--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_class_level_id_class_levels_id_fk" FOREIGN KEY ("class_level_id") REFERENCES "public"."class_levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_class_level_school_fk" FOREIGN KEY ("class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_stream_school_fk" FOREIGN KEY ("stream_id","school_id") REFERENCES "public"."streams"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_subject_school_fk" FOREIGN KEY ("subject_id","school_id") REFERENCES "public"."subjects"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_teacher_school_fk" FOREIGN KEY ("teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "teacher_availabilities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"teacher_id" uuid NOT NULL,
	"term_id" uuid NOT NULL,
	"day_of_week" "Weekday" NOT NULL,
	"period_id" uuid NOT NULL,
	"availability" "TeacherAvailabilityStatus" DEFAULT 'AVAILABLE' NOT NULL,
	"reason" text,
	"approval_status" "TeacherAvailabilityApprovalStatus" DEFAULT 'APPROVED' NOT NULL,
	"requested_by_id" uuid,
	"reviewed_by_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_availabilities_id_school_unique" ON "teacher_availabilities" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_availabilities_teacher_slot_unique" ON "teacher_availabilities" USING btree ("school_id","teacher_id","term_id","day_of_week","period_id");--> statement-breakpoint
CREATE INDEX "teacher_availabilities_school_term_status_idx" ON "teacher_availabilities" USING btree ("school_id","term_id","approval_status");--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_teacher_school_fk" FOREIGN KEY ("teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_period_id_timetable_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."timetable_periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_period_school_fk" FOREIGN KEY ("period_id","school_id") REFERENCES "public"."timetable_periods"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_requested_by_id_users_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_reviewed_by_id_users_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "timetable_versions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"academic_year_id" uuid,
	"term_id" uuid NOT NULL,
	"name" text NOT NULL,
	"version_number" integer DEFAULT 1 NOT NULL,
	"status" "TimetableVersionStatus" DEFAULT 'DRAFT' NOT NULL,
	"cloned_from_id" uuid,
	"published_at" timestamp with time zone,
	"published_by_id" uuid,
	"override_reason" text,
	"notes" text,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_versions_id_school_unique" ON "timetable_versions" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_versions_one_published_per_term_unique" ON "timetable_versions" USING btree ("school_id","term_id") WHERE "timetable_versions"."status" = 'PUBLISHED';--> statement-breakpoint
CREATE INDEX "timetable_versions_school_term_status_idx" ON "timetable_versions" USING btree ("school_id","term_id","status");--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_published_by_id_users_id_fk" FOREIGN KEY ("published_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_versions" ADD CONSTRAINT "timetable_versions_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "timetable_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"allocation_id" uuid,
	"day_of_week" "Weekday" NOT NULL,
	"period_id" uuid NOT NULL,
	"class_level_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"teacher_id" uuid NOT NULL,
	"room_id" uuid,
	"is_double" boolean DEFAULT false NOT NULL,
	"double_group_id" uuid,
	"locked_by_admin" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_entries_id_school_unique" ON "timetable_entries" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_entries_version_stream_slot_unique" ON "timetable_entries" USING btree ("version_id","day_of_week","period_id","stream_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_entries_version_teacher_slot_unique" ON "timetable_entries" USING btree ("version_id","day_of_week","period_id","teacher_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_entries_version_room_slot_unique" ON "timetable_entries" USING btree ("version_id","day_of_week","period_id","room_id") WHERE "timetable_entries"."room_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "timetable_entries_version_idx" ON "timetable_entries" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "timetable_entries_school_teacher_idx" ON "timetable_entries" USING btree ("school_id","teacher_id");--> statement-breakpoint
CREATE INDEX "timetable_entries_school_stream_idx" ON "timetable_entries" USING btree ("school_id","stream_id");--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_version_id_timetable_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."timetable_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_version_school_fk" FOREIGN KEY ("version_id","school_id") REFERENCES "public"."timetable_versions"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_allocation_id_subject_allocations_id_fk" FOREIGN KEY ("allocation_id") REFERENCES "public"."subject_allocations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_period_id_timetable_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."timetable_periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_period_school_fk" FOREIGN KEY ("period_id","school_id") REFERENCES "public"."timetable_periods"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_class_level_id_class_levels_id_fk" FOREIGN KEY ("class_level_id") REFERENCES "public"."class_levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_class_level_school_fk" FOREIGN KEY ("class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_stream_school_fk" FOREIGN KEY ("stream_id","school_id") REFERENCES "public"."streams"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_subject_school_fk" FOREIGN KEY ("subject_id","school_id") REFERENCES "public"."subjects"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_teacher_school_fk" FOREIGN KEY ("teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_room_id_timetable_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."timetable_rooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_room_school_fk" FOREIGN KEY ("room_id","school_id") REFERENCES "public"."timetable_rooms"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "timetable_substitutions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"date" date NOT NULL,
	"timetable_entry_id" uuid NOT NULL,
	"absent_teacher_id" uuid NOT NULL,
	"cover_teacher_id" uuid,
	"room_id" uuid,
	"status" "SubstitutionStatus" DEFAULT 'PENDING' NOT NULL,
	"reason" text,
	"notes" text,
	"assigned_by_id" uuid,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_substitutions_id_school_unique" ON "timetable_substitutions" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetable_substitutions_school_date_entry_unique" ON "timetable_substitutions" USING btree ("school_id","date","timetable_entry_id");--> statement-breakpoint
CREATE INDEX "timetable_substitutions_school_date_status_idx" ON "timetable_substitutions" USING btree ("school_id","date","status");--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_entry_id_timetable_entries_id_fk" FOREIGN KEY ("timetable_entry_id") REFERENCES "public"."timetable_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_entry_school_fk" FOREIGN KEY ("timetable_entry_id","school_id") REFERENCES "public"."timetable_entries"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_absent_teacher_id_teachers_id_fk" FOREIGN KEY ("absent_teacher_id") REFERENCES "public"."teachers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_absent_teacher_school_fk" FOREIGN KEY ("absent_teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_cover_teacher_id_teachers_id_fk" FOREIGN KEY ("cover_teacher_id") REFERENCES "public"."teachers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_cover_teacher_school_fk" FOREIGN KEY ("cover_teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_room_id_timetable_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."timetable_rooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_room_school_fk" FOREIGN KEY ("room_id","school_id") REFERENCES "public"."timetable_rooms"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_substitutions" ADD CONSTRAINT "timetable_substitutions_assigned_by_id_users_id_fk" FOREIGN KEY ("assigned_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "timetable_change_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"entry_id" uuid,
	"action" "TimetableChangeAction" NOT NULL,
	"reason" text,
	"old_value" jsonb,
	"new_value" jsonb,
	"changed_by_id" uuid,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "timetable_change_logs_school_version_time_idx" ON "timetable_change_logs" USING btree ("school_id","version_id","changed_at");--> statement-breakpoint
ALTER TABLE "timetable_change_logs" ADD CONSTRAINT "timetable_change_logs_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_change_logs" ADD CONSTRAINT "timetable_change_logs_version_id_timetable_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."timetable_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_change_logs" ADD CONSTRAINT "timetable_change_logs_version_school_fk" FOREIGN KEY ("version_id","school_id") REFERENCES "public"."timetable_versions"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_change_logs" ADD CONSTRAINT "timetable_change_logs_changed_by_id_users_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD COLUMN "timetable_entry_id" uuid;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_timetable_entry_id_timetable_entries_id_fk" FOREIGN KEY ("timetable_entry_id") REFERENCES "public"."timetable_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
DROP INDEX IF EXISTS "attendance_sessions_daily_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_daily_unique" ON "attendance_sessions" USING btree ("class_level_id","stream_id","date","type") WHERE "attendance_sessions"."timetable_slot_id" IS NULL AND "attendance_sessions"."timetable_entry_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_timetable_entry_unique" ON "attendance_sessions" USING btree ("class_level_id","stream_id","date","type","timetable_entry_id") WHERE "attendance_sessions"."timetable_entry_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE public.timetable_settings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_settings FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_settings_tenant_read ON public.timetable_settings FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_settings_tenant_write ON public.timetable_settings FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.timetable_periods ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_periods FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_periods_tenant_read ON public.timetable_periods FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_periods_tenant_write ON public.timetable_periods FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.timetable_rooms ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_rooms FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_rooms_tenant_read ON public.timetable_rooms FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_rooms_tenant_write ON public.timetable_rooms FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.subject_allocations ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.subject_allocations FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY subject_allocations_tenant_read ON public.subject_allocations FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY subject_allocations_tenant_write ON public.subject_allocations FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.teacher_availabilities ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.teacher_availabilities FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY teacher_availabilities_tenant_read ON public.teacher_availabilities FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY teacher_availabilities_tenant_write ON public.teacher_availabilities FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.timetable_versions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_versions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_versions_tenant_read ON public.timetable_versions FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_versions_tenant_write ON public.timetable_versions FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_entries FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_entries_tenant_read ON public.timetable_entries FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_entries_tenant_write ON public.timetable_entries FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.timetable_substitutions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_substitutions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_substitutions_tenant_read ON public.timetable_substitutions FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_substitutions_tenant_write ON public.timetable_substitutions FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.timetable_change_logs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.timetable_change_logs FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY timetable_change_logs_tenant_read ON public.timetable_change_logs FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY timetable_change_logs_tenant_write ON public.timetable_change_logs FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);
