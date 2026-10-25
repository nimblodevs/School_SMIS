CREATE TYPE "public"."BranchAdminTitle" AS ENUM('HEAD_TEACHER', 'PRINCIPAL');--> statement-breakpoint
ALTER TYPE "public"."Role" ADD VALUE 'BRANCH_ADMIN' BEFORE 'MANAGER';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "branch_admin_title" "BranchAdminTitle";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_branch_school_fk" FOREIGN KEY ("branch_id","school_id") REFERENCES "public"."school_branches"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint