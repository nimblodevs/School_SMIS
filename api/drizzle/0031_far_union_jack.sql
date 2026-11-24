CREATE TYPE "public"."ActivityEventLevel" AS ENUM('INTRA_SCHOOL', 'INTER_SCHOOL', 'COUNTY', 'NATIONAL');--> statement-breakpoint
CREATE TYPE "public"."ActivityEventType" AS ENUM('MATCH', 'COMPETITION', 'TRIP', 'PERFORMANCE');--> statement-breakpoint
CREATE TYPE "public"."ActivityMemberRole" AS ENUM('MEMBER', 'CAPTAIN', 'OFFICIAL');--> statement-breakpoint
CREATE TYPE "public"."ActivityMembershipStatus" AS ENUM('ACTIVE', 'WITHDRAWN');--> statement-breakpoint
CREATE TYPE "public"."ActivitySessionAttendanceStatus" AS ENUM('PRESENT', 'ABSENT', 'EXCUSED');--> statement-breakpoint
CREATE TYPE "public"."ActivityStaffRole" AS ENUM('PATRON', 'COACH', 'ASSISTANT');--> statement-breakpoint
CREATE TYPE "public"."ActivityStatus" AS ENUM('ACTIVE', 'INACTIVE');--> statement-breakpoint
CREATE TYPE "public"."ActivityType" AS ENUM('CLUB', 'SPORT', 'ARTS', 'OTHER');--> statement-breakpoint
ALTER TYPE "public"."StaffModule" ADD VALUE 'COCURRICULAR';--> statement-breakpoint
CREATE TABLE "achievements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid,
	"activity_id" uuid,
	"event_id" uuid,
	"term_id" uuid,
	"title" text NOT NULL,
	"level" "ActivityEventLevel" DEFAULT 'INTRA_SCHOOL' NOT NULL,
	"position" text,
	"date" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "achievements_recipient_check" CHECK ("achievements"."student_id" IS NOT NULL OR "achievements"."activity_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" "ActivityType" NOT NULL,
	"description" text,
	"status" "ActivityStatus" DEFAULT 'ACTIVE' NOT NULL,
	"max_members" integer,
	"min_class_level_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_max_members_positive_check" CHECK ("activities"."max_members" IS NULL OR "activities"."max_members" > 0)
);
--> statement-breakpoint
CREATE TABLE "activity_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"term_id" uuid,
	"title" text NOT NULL,
	"type" "ActivityEventType" NOT NULL,
	"date" date NOT NULL,
	"venue" text NOT NULL,
	"opponent_or_host" text,
	"level" "ActivityEventLevel" DEFAULT 'INTRA_SCHOOL' NOT NULL,
	"result" text,
	"notes" text,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_memberships" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"term_id" uuid NOT NULL,
	"role" "ActivityMemberRole" DEFAULT 'MEMBER' NOT NULL,
	"status" "ActivityMembershipStatus" DEFAULT 'ACTIVE' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "activity_session_attendance" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" "ActivitySessionAttendanceStatus" NOT NULL,
	"marked_by_id" uuid,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"term_id" uuid,
	"date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"venue" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_sessions_time_range_check" CHECK ("activity_sessions"."end_time" > "activity_sessions"."start_time")
);
--> statement-breakpoint
CREATE TABLE "activity_staff" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"teacher_id" uuid,
	"staff_id" uuid,
	"role" "ActivityStaffRole" DEFAULT 'PATRON' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_staff_single_employee_check" CHECK ((CASE WHEN "activity_staff"."teacher_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "activity_staff"."staff_id" IS NULL THEN 0 ELSE 1 END) = 1)
);
--> statement-breakpoint
CREATE TABLE "activity_terms" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"term_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_participants" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"role_or_position" text,
	"guardian_consent" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_activity_school_fk" FOREIGN KEY ("activity_id","school_id") REFERENCES "public"."activities"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_event_school_fk" FOREIGN KEY ("event_id","school_id") REFERENCES "public"."activity_events"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_min_class_level_school_fk" FOREIGN KEY ("min_class_level_id","school_id") REFERENCES "public"."class_levels"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_activity_school_fk" FOREIGN KEY ("activity_id","school_id") REFERENCES "public"."activities"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_memberships" ADD CONSTRAINT "activity_memberships_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_memberships" ADD CONSTRAINT "activity_memberships_activity_school_fk" FOREIGN KEY ("activity_id","school_id") REFERENCES "public"."activities"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_memberships" ADD CONSTRAINT "activity_memberships_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_memberships" ADD CONSTRAINT "activity_memberships_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_session_attendance" ADD CONSTRAINT "activity_session_attendance_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_session_attendance" ADD CONSTRAINT "activity_session_attendance_marked_by_id_users_id_fk" FOREIGN KEY ("marked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_session_attendance" ADD CONSTRAINT "activity_session_attendance_session_school_fk" FOREIGN KEY ("session_id","school_id") REFERENCES "public"."activity_sessions"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_session_attendance" ADD CONSTRAINT "activity_session_attendance_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_activity_school_fk" FOREIGN KEY ("activity_id","school_id") REFERENCES "public"."activities"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_staff" ADD CONSTRAINT "activity_staff_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_staff" ADD CONSTRAINT "activity_staff_activity_school_fk" FOREIGN KEY ("activity_id","school_id") REFERENCES "public"."activities"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_staff" ADD CONSTRAINT "activity_staff_teacher_school_fk" FOREIGN KEY ("teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_staff" ADD CONSTRAINT "activity_staff_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_terms" ADD CONSTRAINT "activity_terms_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_terms" ADD CONSTRAINT "activity_terms_activity_school_fk" FOREIGN KEY ("activity_id","school_id") REFERENCES "public"."activities"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_terms" ADD CONSTRAINT "activity_terms_academic_year_school_fk" FOREIGN KEY ("academic_year_id","school_id") REFERENCES "public"."academic_years"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_terms" ADD CONSTRAINT "activity_terms_term_school_fk" FOREIGN KEY ("term_id","school_id") REFERENCES "public"."terms"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_participants" ADD CONSTRAINT "event_participants_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_participants" ADD CONSTRAINT "event_participants_event_school_fk" FOREIGN KEY ("event_id","school_id") REFERENCES "public"."activity_events"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_participants" ADD CONSTRAINT "event_participants_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "achievements_school_student_date_idx" ON "achievements" USING btree ("school_id","student_id","date");--> statement-breakpoint
CREATE INDEX "achievements_school_activity_idx" ON "achievements" USING btree ("school_id","activity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activities_id_school_unique" ON "activities" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activities_school_name_unique" ON "activities" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "activities_school_type_status_idx" ON "activities" USING btree ("school_id","type","status");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_events_id_school_unique" ON "activity_events" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "activity_events_school_activity_date_idx" ON "activity_events" USING btree ("school_id","activity_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_memberships_activity_student_term_unique" ON "activity_memberships" USING btree ("activity_id","student_id","term_id");--> statement-breakpoint
CREATE INDEX "activity_memberships_school_activity_term_idx" ON "activity_memberships" USING btree ("school_id","activity_id","term_id");--> statement-breakpoint
CREATE INDEX "activity_memberships_school_student_idx" ON "activity_memberships" USING btree ("school_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_session_attendance_session_student_unique" ON "activity_session_attendance" USING btree ("session_id","student_id");--> statement-breakpoint
CREATE INDEX "activity_session_attendance_school_student_idx" ON "activity_session_attendance" USING btree ("school_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_sessions_id_school_unique" ON "activity_sessions" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "activity_sessions_school_activity_date_idx" ON "activity_sessions" USING btree ("school_id","activity_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_staff_teacher_unique" ON "activity_staff" USING btree ("activity_id","teacher_id") WHERE "activity_staff"."teacher_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "activity_staff_staff_unique" ON "activity_staff" USING btree ("activity_id","staff_id") WHERE "activity_staff"."staff_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "activity_staff_school_activity_idx" ON "activity_staff" USING btree ("school_id","activity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_terms_activity_term_unique" ON "activity_terms" USING btree ("activity_id","term_id");--> statement-breakpoint
CREATE INDEX "activity_terms_school_term_idx" ON "activity_terms" USING btree ("school_id","term_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_participants_event_student_unique" ON "event_participants" USING btree ("event_id","student_id");--> statement-breakpoint
CREATE INDEX "event_participants_school_student_idx" ON "event_participants" USING btree ("school_id","student_id");--> statement-breakpoint
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activities FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activities_tenant_read ON public.activities FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activities_tenant_write ON public.activities FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.activity_terms ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activity_terms FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activity_terms_tenant_read ON public.activity_terms FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activity_terms_tenant_write ON public.activity_terms FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.activity_staff ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activity_staff FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activity_staff_tenant_read ON public.activity_staff FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activity_staff_tenant_write ON public.activity_staff FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.activity_memberships ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activity_memberships FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activity_memberships_tenant_read ON public.activity_memberships FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activity_memberships_tenant_write ON public.activity_memberships FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.activity_sessions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activity_sessions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activity_sessions_tenant_read ON public.activity_sessions FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activity_sessions_tenant_write ON public.activity_sessions FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.activity_session_attendance ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activity_session_attendance FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activity_session_attendance_tenant_read ON public.activity_session_attendance FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activity_session_attendance_tenant_write ON public.activity_session_attendance FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.activity_events FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY activity_events_tenant_read ON public.activity_events FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY activity_events_tenant_write ON public.activity_events FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.event_participants FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY event_participants_tenant_read ON public.event_participants FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY event_participants_tenant_write ON public.event_participants FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.achievements FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY achievements_tenant_read ON public.achievements FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY achievements_tenant_write ON public.achievements FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);