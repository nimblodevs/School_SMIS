ALTER TABLE "students" ADD COLUMN "is_suspended" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "suspension_reason" text;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "suspended_by" uuid;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_suspended_by_users_id_fk" FOREIGN KEY ("suspended_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;