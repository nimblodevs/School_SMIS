ALTER TYPE "public"."AttendanceStatus" ADD VALUE IF NOT EXISTS 'SUSPENDED';--> statement-breakpoint
ALTER TYPE "public"."AttendanceStatus" ADD VALUE IF NOT EXISTS 'NOT_ENROLLED';--> statement-breakpoint
CREATE TYPE "public"."AttendanceSessionType" AS ENUM('DAILY', 'LESSON');--> statement-breakpoint
CREATE TYPE "public"."AttendanceSessionStatus" AS ENUM('OPEN', 'SUBMITTED', 'LOCKED');--> statement-breakpoint
CREATE TYPE "public"."AttendanceRecordStatus" AS ENUM('UNMARKED', 'PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'LEFT_EARLY', 'SUSPENDED', 'NOT_ENROLLED');--> statement-breakpoint
CREATE TYPE "public"."AbsenceRequestStatus" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."AttendanceCorrectionStatus" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."StaffAttendanceStatus" AS ENUM('PRESENT', 'ABSENT', 'LATE', 'ON_LEAVE');--> statement-breakpoint
CREATE TYPE "public"."AttendanceAlertType" AS ENUM('UNSUBMITTED_SESSION', 'CONSECUTIVE_ABSENCE', 'CHRONIC_ABSENCE');--> statement-breakpoint
CREATE TYPE "public"."AttendanceAlertStatus" AS ENUM('OPEN', 'ACKNOWLEDGED', 'RESOLVED');--> statement-breakpoint
CREATE TYPE "public"."SchoolClosureType" AS ENUM('HOLIDAY', 'CLOSURE', 'MIDTERM_BREAK');--> statement-breakpoint
CREATE TABLE "attendance_policies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"late_after_time" time DEFAULT '08:15:00' NOT NULL,
	"min_present_percent" integer DEFAULT 85 NOT NULL,
	"consecutive_absence_alert" integer DEFAULT 3 NOT NULL,
	"chronic_absence_threshold" integer DEFAULT 80 NOT NULL,
	"lock_after_days" integer DEFAULT 2 NOT NULL,
	"lesson_attendance_enabled" boolean DEFAULT false NOT NULL,
	"excused_counts_as_present" boolean DEFAULT true NOT NULL,
	"notify_parents_on_absence" boolean DEFAULT true NOT NULL,
	"notify_only_after_submit" boolean DEFAULT true NOT NULL,
	"updated_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_policies_thresholds_check" CHECK ("attendance_policies"."min_present_percent" >= 0 AND "attendance_policies"."min_present_percent" <= 100 AND "attendance_policies"."chronic_absence_threshold" >= 0 AND "attendance_policies"."chronic_absence_threshold" <= 100 AND "attendance_policies"."consecutive_absence_alert" >= 1 AND "attendance_policies"."lock_after_days" >= 0 AND "attendance_policies"."lock_after_days" <= 90)
);--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_policies_school_unique" ON "attendance_policies" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD CONSTRAINT "attendance_policies_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD CONSTRAINT "attendance_policies_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "school_closures" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"date" date NOT NULL,
	"end_date" date,
	"title" text NOT NULL,
	"type" "SchoolClosureType" DEFAULT 'CLOSURE' NOT NULL,
	"notes" text,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_closures_date_range_check" CHECK ("school_closures"."end_date" IS NULL OR "school_closures"."end_date" >= "school_closures"."date")
);--> statement-breakpoint
CREATE UNIQUE INDEX "school_closures_id_school_unique" ON "school_closures" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "school_closures_school_date_title_unique" ON "school_closures" USING btree ("school_id","date","title");--> statement-breakpoint
CREATE INDEX "school_closures_school_date_idx" ON "school_closures" USING btree ("school_id","date");--> statement-breakpoint
ALTER TABLE "school_closures" ADD CONSTRAINT "school_closures_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_closures" ADD CONSTRAINT "school_closures_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "absence_reasons" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"is_excusing" boolean DEFAULT true NOT NULL,
	"is_sensitive" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "absence_reasons_id_school_unique" ON "absence_reasons" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "absence_reasons_school_code_unique" ON "absence_reasons" USING btree ("school_id","code");--> statement-breakpoint
CREATE INDEX "absence_reasons_school_active_idx" ON "absence_reasons" USING btree ("school_id","is_active");--> statement-breakpoint
ALTER TABLE "absence_reasons" ADD CONSTRAINT "absence_reasons_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "attendance_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"term_id" uuid,
	"class_level_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"date" date NOT NULL,
	"type" "AttendanceSessionType" DEFAULT 'DAILY' NOT NULL,
	"timetable_slot_id" uuid,
	"status" "AttendanceSessionStatus" DEFAULT 'OPEN' NOT NULL,
	"taken_by_id" uuid,
	"submitted_at" timestamp with time zone,
	"locked_at" timestamp with time zone,
	"locked_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_id_school_unique" ON "attendance_sessions" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_daily_unique" ON "attendance_sessions" USING btree ("class_level_id","stream_id","date","type") WHERE "attendance_sessions"."timetable_slot_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_lesson_unique" ON "attendance_sessions" USING btree ("class_level_id","stream_id","date","type","timetable_slot_id") WHERE "attendance_sessions"."timetable_slot_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "attendance_sessions_school_date_idx" ON "attendance_sessions" USING btree ("school_id","date");--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_class_level_id_class_levels_id_fk" FOREIGN KEY ("class_level_id") REFERENCES "public"."class_levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_class_level_school_fk" FOREIGN KEY ("class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_stream_school_fk" FOREIGN KEY ("stream_id","school_id") REFERENCES "public"."streams"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_timetable_slot_id_timetable_slots_id_fk" FOREIGN KEY ("timetable_slot_id") REFERENCES "public"."timetable_slots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_taken_by_id_users_id_fk" FOREIGN KEY ("taken_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_locked_by_id_users_id_fk" FOREIGN KEY ("locked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "attendance_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"enrollment_id" uuid,
	"date" date NOT NULL,
	"status" "AttendanceRecordStatus" DEFAULT 'UNMARKED' NOT NULL,
	"arrival_time" time,
	"departure_time" time,
	"reason_id" uuid,
	"note" text,
	"marked_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_id_school_unique" ON "attendance_records" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_session_student_unique" ON "attendance_records" USING btree ("session_id","student_id");--> statement-breakpoint
CREATE INDEX "attendance_records_school_student_date_idx" ON "attendance_records" USING btree ("school_id","student_id","date");--> statement-breakpoint
CREATE INDEX "attendance_records_school_date_idx" ON "attendance_records" USING btree ("school_id","date");--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_session_id_attendance_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_session_school_fk" FOREIGN KEY ("session_id","school_id") REFERENCES "public"."attendance_sessions"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_enrollment_school_fk" FOREIGN KEY ("enrollment_id","school_id") REFERENCES "public"."enrollments"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_reason_id_absence_reasons_id_fk" FOREIGN KEY ("reason_id") REFERENCES "public"."absence_reasons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_reason_school_fk" FOREIGN KEY ("reason_id","school_id") REFERENCES "public"."absence_reasons"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_marked_by_id_users_id_fk" FOREIGN KEY ("marked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "absence_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"reason_id" uuid NOT NULL,
	"details" text,
	"submitted_by_id" uuid NOT NULL,
	"submitter_role" text DEFAULT 'PARENT' NOT NULL,
	"status" "AbsenceRequestStatus" DEFAULT 'PENDING' NOT NULL,
	"reviewed_by_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"attachment_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "absence_requests_date_range_check" CHECK ("absence_requests"."to_date" >= "absence_requests"."from_date")
);--> statement-breakpoint
CREATE UNIQUE INDEX "absence_requests_id_school_unique" ON "absence_requests" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "absence_requests_school_status_idx" ON "absence_requests" USING btree ("school_id","status","from_date");--> statement-breakpoint
CREATE INDEX "absence_requests_student_dates_idx" ON "absence_requests" USING btree ("student_id","from_date","to_date");--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_reason_id_absence_reasons_id_fk" FOREIGN KEY ("reason_id") REFERENCES "public"."absence_reasons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_reason_school_fk" FOREIGN KEY ("reason_id","school_id") REFERENCES "public"."absence_reasons"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_submitted_by_id_users_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_reviewed_by_id_users_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "attendance_corrections" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	"old_status" "AttendanceRecordStatus" NOT NULL,
	"new_status" "AttendanceRecordStatus" NOT NULL,
	"reason" text NOT NULL,
	"status" "AttendanceCorrectionStatus" DEFAULT 'PENDING' NOT NULL,
	"requested_by_id" uuid NOT NULL,
	"approved_by_id" uuid,
	"review_note" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"corrected_at" timestamp with time zone
);--> statement-breakpoint
CREATE INDEX "attendance_corrections_school_status_idx" ON "attendance_corrections" USING btree ("school_id","status");--> statement-breakpoint
CREATE INDEX "attendance_corrections_record_idx" ON "attendance_corrections" USING btree ("record_id");--> statement-breakpoint
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_record_id_attendance_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."attendance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_record_school_fk" FOREIGN KEY ("record_id","school_id") REFERENCES "public"."attendance_records"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_requested_by_id_users_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "staff_attendance_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"teacher_id" uuid,
	"staff_id" uuid,
	"date" date NOT NULL,
	"status" "StaffAttendanceStatus" DEFAULT 'PRESENT' NOT NULL,
	"check_in" time,
	"check_out" time,
	"note" text,
	"leave_id" uuid,
	"marked_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_attendance_exactly_one_employee_check" CHECK ((CASE WHEN "staff_attendance_records"."teacher_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "staff_attendance_records"."staff_id" IS NULL THEN 0 ELSE 1 END) = 1)
);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_attendance_school_teacher_date_unique" ON "staff_attendance_records" USING btree ("school_id","teacher_id","date") WHERE "staff_attendance_records"."teacher_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_attendance_school_staff_date_unique" ON "staff_attendance_records" USING btree ("school_id","staff_id","date") WHERE "staff_attendance_records"."staff_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "staff_attendance_school_date_idx" ON "staff_attendance_records" USING btree ("school_id","date");--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_teacher_school_fk" FOREIGN KEY ("teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_leave_id_leave_requests_id_fk" FOREIGN KEY ("leave_id") REFERENCES "public"."leave_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_attendance_records" ADD CONSTRAINT "staff_attendance_records_marked_by_id_users_id_fk" FOREIGN KEY ("marked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "attendance_alerts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"type" "AttendanceAlertType" NOT NULL,
	"status" "AttendanceAlertStatus" DEFAULT 'OPEN' NOT NULL,
	"date" date NOT NULL,
	"student_id" uuid,
	"stream_id" uuid,
	"session_id" uuid,
	"metric_value" numeric(8, 2),
	"threshold_value" numeric(8, 2),
	"message" text NOT NULL,
	"notified_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"acknowledged_by_id" uuid,
	"acknowledged_at" timestamp with time zone,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "attendance_alerts_school_status_date_idx" ON "attendance_alerts" USING btree ("school_id","status","date");--> statement-breakpoint
CREATE INDEX "attendance_alerts_student_idx" ON "attendance_alerts" USING btree ("student_id");--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_session_id_attendance_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_acknowledged_by_id_users_id_fk" FOREIGN KEY ("acknowledged_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE public.attendance_policies ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.attendance_policies FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY attendance_policies_tenant_read ON public.attendance_policies FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY attendance_policies_tenant_write ON public.attendance_policies FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.school_closures ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.school_closures FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY school_closures_tenant_read ON public.school_closures FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY school_closures_tenant_write ON public.school_closures FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.absence_reasons ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.absence_reasons FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY absence_reasons_tenant_read ON public.absence_reasons FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY absence_reasons_tenant_write ON public.absence_reasons FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.attendance_sessions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY attendance_sessions_tenant_read ON public.attendance_sessions FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY attendance_sessions_tenant_write ON public.attendance_sessions FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.attendance_records FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY attendance_records_tenant_read ON public.attendance_records FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY attendance_records_tenant_write ON public.attendance_records FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.absence_requests ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.absence_requests FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY absence_requests_tenant_read ON public.absence_requests FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY absence_requests_tenant_write ON public.absence_requests FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.attendance_corrections ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.attendance_corrections FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY attendance_corrections_tenant_read ON public.attendance_corrections FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY attendance_corrections_tenant_write ON public.attendance_corrections FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.staff_attendance_records ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.staff_attendance_records FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY staff_attendance_records_tenant_read ON public.staff_attendance_records FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY staff_attendance_records_tenant_write ON public.staff_attendance_records FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.attendance_alerts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.attendance_alerts FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY attendance_alerts_tenant_read ON public.attendance_alerts FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY attendance_alerts_tenant_write ON public.attendance_alerts FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);
