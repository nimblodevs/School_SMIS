CREATE TYPE "public"."LibraryBookCopyStatus" AS ENUM('AVAILABLE', 'ISSUED', 'RESERVED', 'LOST', 'DAMAGED', 'MAINTENANCE');--> statement-breakpoint
CREATE TYPE "public"."LibraryBorrowerType" AS ENUM('STUDENT', 'TEACHER', 'STAFF');--> statement-breakpoint
CREATE TYPE "public"."LibraryLoanStatus" AS ENUM('ISSUED', 'RETURNED', 'OVERDUE', 'LOST');--> statement-breakpoint
ALTER TYPE "public"."StaffModule" ADD VALUE 'LIBRARY';--> statement-breakpoint
CREATE TABLE "library_book_copies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"book_id" uuid NOT NULL,
	"branch_id" uuid,
	"accession_number" text NOT NULL,
	"barcode" text,
	"status" "LibraryBookCopyStatus" DEFAULT 'AVAILABLE' NOT NULL,
	"condition_note" text,
	"acquired_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_books" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"branch_id" uuid,
	"category_id" uuid,
	"title" text NOT NULL,
	"subtitle" text,
	"author" text NOT NULL,
	"isbn" text,
	"publisher" text,
	"publication_year" integer,
	"edition" text,
	"subject_area" text,
	"grade_level" text,
	"shelf_location" text,
	"total_copies" integer DEFAULT 1 NOT NULL,
	"available_copies" integer DEFAULT 1 NOT NULL,
	"daily_fine_amount" numeric(10, 2) DEFAULT '20.00' NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_books_copies_non_negative_check" CHECK ("library_books"."total_copies" >= 0 AND "library_books"."available_copies" >= 0 AND "library_books"."available_copies" <= "library_books"."total_copies"),
	CONSTRAINT "library_books_daily_fine_non_negative_check" CHECK ("library_books"."daily_fine_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "library_categories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_loans" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"branch_id" uuid,
	"book_id" uuid NOT NULL,
	"copy_id" uuid NOT NULL,
	"borrower_type" "LibraryBorrowerType" NOT NULL,
	"student_id" uuid,
	"teacher_id" uuid,
	"staff_id" uuid,
	"issued_by_id" uuid NOT NULL,
	"returned_by_id" uuid,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"due_date" date NOT NULL,
	"returned_at" timestamp with time zone,
	"renewals_count" integer DEFAULT 0 NOT NULL,
	"status" "LibraryLoanStatus" DEFAULT 'ISSUED' NOT NULL,
	"fine_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"fine_paid" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_loans_single_borrower_check" CHECK ((CASE WHEN "library_loans"."student_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "library_loans"."teacher_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "library_loans"."staff_id" IS NULL THEN 0 ELSE 1 END) = 1),
	CONSTRAINT "library_loans_amounts_non_negative_check" CHECK ("library_loans"."fine_amount" >= 0 AND "library_loans"."renewals_count" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "library_book_copies_id_school_unique" ON "library_book_copies" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_book_copies_school_accession_unique" ON "library_book_copies" USING btree ("school_id","accession_number");--> statement-breakpoint
CREATE INDEX "library_book_copies_school_book_status_idx" ON "library_book_copies" USING btree ("school_id","book_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "library_books_id_school_unique" ON "library_books" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_books_school_isbn_unique" ON "library_books" USING btree ("school_id","isbn") WHERE "library_books"."isbn" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "library_books_school_title_idx" ON "library_books" USING btree ("school_id","title");--> statement-breakpoint
CREATE INDEX "library_books_school_category_idx" ON "library_books" USING btree ("school_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_categories_id_school_unique" ON "library_categories" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_categories_school_name_unique" ON "library_categories" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "library_categories_school_active_idx" ON "library_categories" USING btree ("school_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "library_loans_active_copy_unique" ON "library_loans" USING btree ("copy_id") WHERE "library_loans"."status" IN ('ISSUED', 'OVERDUE');--> statement-breakpoint
CREATE INDEX "library_loans_school_status_due_idx" ON "library_loans" USING btree ("school_id","status","due_date");--> statement-breakpoint
CREATE INDEX "library_loans_school_student_idx" ON "library_loans" USING btree ("school_id","student_id");--> statement-breakpoint
CREATE INDEX "library_loans_school_teacher_idx" ON "library_loans" USING btree ("school_id","teacher_id");--> statement-breakpoint
ALTER TABLE "library_book_copies" ADD CONSTRAINT "library_book_copies_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_book_copies" ADD CONSTRAINT "library_book_copies_book_school_fk" FOREIGN KEY ("book_id","school_id") REFERENCES "public"."library_books"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_book_copies" ADD CONSTRAINT "library_book_copies_branch_school_fk" FOREIGN KEY ("branch_id","school_id") REFERENCES "public"."school_branches"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_branch_school_fk" FOREIGN KEY ("branch_id","school_id") REFERENCES "public"."school_branches"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_category_school_fk" FOREIGN KEY ("category_id","school_id") REFERENCES "public"."library_categories"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_categories" ADD CONSTRAINT "library_categories_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_issued_by_id_users_id_fk" FOREIGN KEY ("issued_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_returned_by_id_users_id_fk" FOREIGN KEY ("returned_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_branch_school_fk" FOREIGN KEY ("branch_id","school_id") REFERENCES "public"."school_branches"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_book_school_fk" FOREIGN KEY ("book_id","school_id") REFERENCES "public"."library_books"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_copy_school_fk" FOREIGN KEY ("copy_id","school_id") REFERENCES "public"."library_book_copies"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_student_school_fk" FOREIGN KEY ("student_id","school_id") REFERENCES "public"."students"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_teacher_school_fk" FOREIGN KEY ("teacher_id","school_id") REFERENCES "public"."teachers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_staff_school_fk" FOREIGN KEY ("staff_id","school_id") REFERENCES "public"."staff"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE public.library_categories ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.library_categories FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY library_categories_tenant_read ON public.library_categories FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY library_categories_tenant_write ON public.library_categories FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.library_books ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.library_books FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY library_books_tenant_read ON public.library_books FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY library_books_tenant_write ON public.library_books FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.library_book_copies ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.library_book_copies FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY library_book_copies_tenant_read ON public.library_book_copies FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY library_book_copies_tenant_write ON public.library_book_copies FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.library_loans ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.library_loans FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY library_loans_tenant_read ON public.library_loans FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY library_loans_tenant_write ON public.library_loans FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);