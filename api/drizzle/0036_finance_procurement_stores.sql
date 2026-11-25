ALTER TYPE "public"."StaffModule" ADD VALUE IF NOT EXISTS 'FINANCE';--> statement-breakpoint
ALTER TYPE "public"."StaffModule" ADD VALUE IF NOT EXISTS 'PROCUREMENT';--> statement-breakpoint
ALTER TYPE "public"."StaffModule" ADD VALUE IF NOT EXISTS 'STORES';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'JOURNAL_POSTED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'JOURNAL_REVERSED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'PERIOD_LOCKED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'BUDGET_APPROVED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'EXPENSE_DECISION';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'SUPPLIER_BANK_CHANGE';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'REQUISITION_DECISION';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'PO_APPROVED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'GOODS_RECEIVED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'SUPPLIER_INVOICE_POSTED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'SUPPLIER_PAYMENT_RELEASED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'STOCK_MOVEMENT';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'STOCKTAKE_POSTED';--> statement-breakpoint
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'ASSET_CHANGE';--> statement-breakpoint
CREATE TYPE "public"."FiscalYearStatus" AS ENUM('OPEN', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."FiscalPeriodStatus" AS ENUM('OPEN', 'LOCKED');--> statement-breakpoint
CREATE TYPE "public"."AccountType" AS ENUM('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');--> statement-breakpoint
CREATE TYPE "public"."JournalSourceType" AS ENUM('MANUAL', 'FEE_INVOICE', 'FEE_PAYMENT', 'EXPENSE', 'PETTY_CASH', 'GOODS_RECEIPT', 'SUPPLIER_INVOICE', 'SUPPLIER_PAYMENT', 'STOCK_ISSUE', 'STOCK_SALE', 'STOCKTAKE', 'WRITE_OFF', 'ADJUSTMENT');--> statement-breakpoint
CREATE TYPE "public"."JournalStatus" AS ENUM('POSTED', 'REVERSED');--> statement-breakpoint
CREATE TYPE "public"."BudgetStatus" AS ENUM('DRAFT', 'APPROVED', 'LOCKED');--> statement-breakpoint
CREATE TYPE "public"."ExpenseStatus" AS ENUM('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID');--> statement-breakpoint
CREATE TYPE "public"."ExpensePaymentMethod" AS ENUM('CASH', 'MPESA', 'BANK', 'CHEQUE');--> statement-breakpoint
CREATE TYPE "public"."BankAccountType" AS ENUM('BANK', 'MPESA', 'CASH');--> statement-breakpoint
CREATE TYPE "public"."BankStatementLineStatus" AS ENUM('UNMATCHED', 'MATCHED', 'IGNORED');--> statement-breakpoint
CREATE TYPE "public"."SupplierStatus" AS ENUM('ACTIVE', 'BLOCKED');--> statement-breakpoint
CREATE TYPE "public"."RequisitionStatus" AS ENUM('DRAFT', 'SUBMITTED', 'HOD_APPROVED', 'APPROVED', 'REJECTED', 'ORDERED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."PurchaseOrderStatus" AS ENUM('DRAFT', 'APPROVED', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."SupplierInvoiceStatus" AS ENUM('UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."ThreeWayMatchStatus" AS ENUM('MATCHED', 'MISMATCH', 'PENDING');--> statement-breakpoint
CREATE TYPE "public"."SupplierPaymentStatus" AS ENUM('PENDING_RELEASE', 'RELEASED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."ItemType" AS ENUM('CONSUMABLE', 'SALEABLE', 'ASSET');--> statement-breakpoint
CREATE TYPE "public"."StockMovementType" AS ENUM('RECEIPT', 'ISSUE', 'SALE', 'TRANSFER_IN', 'TRANSFER_OUT', 'ADJUSTMENT', 'WRITE_OFF', 'RETURN');--> statement-breakpoint
CREATE TYPE "public"."StockIssueRecipientType" AS ENUM('DEPARTMENT', 'STAFF', 'STUDENT');--> statement-breakpoint
CREATE TYPE "public"."StocktakeStatus" AS ENUM('OPEN', 'COUNTED', 'POSTED');--> statement-breakpoint
CREATE TYPE "public"."AssetStatus" AS ENUM('IN_USE', 'STORED', 'UNDER_REPAIR', 'DISPOSED');--> statement-breakpoint
CREATE TABLE "finance_settings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"bursar_approval_limit" numeric(14, 2) DEFAULT '50000.00' NOT NULL,
	"principal_approval_limit" numeric(14, 2) DEFAULT '250000.00' NOT NULL,
	"strict_budget_enforcement" boolean DEFAULT false NOT NULL,
	"allow_negative_stock" boolean DEFAULT false NOT NULL,
	"require_two_person_payment_release" boolean DEFAULT true NOT NULL,
	"auto_post_fees_to_ledger" boolean DEFAULT true NOT NULL,
	"next_journal_seq" integer DEFAULT 1 NOT NULL,
	"next_expense_seq" integer DEFAULT 1 NOT NULL,
	"next_req_seq" integer DEFAULT 1 NOT NULL,
	"next_po_seq" integer DEFAULT 1 NOT NULL,
	"next_grn_seq" integer DEFAULT 1 NOT NULL,
	"next_supplier_inv_seq" integer DEFAULT 1 NOT NULL,
	"next_supplier_pay_seq" integer DEFAULT 1 NOT NULL,
	"next_issue_seq" integer DEFAULT 1 NOT NULL,
	"next_sale_seq" integer DEFAULT 1 NOT NULL,
	"next_stocktake_seq" integer DEFAULT 1 NOT NULL,
	"next_asset_seq" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "finance_settings_school_unique" ON "finance_settings" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "fiscal_years" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" "FiscalYearStatus" DEFAULT 'OPEN' NOT NULL,
	"closed_by_id" uuid,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fiscal_years_dates_check" CHECK ("fiscal_years"."end_date" >= "fiscal_years"."start_date")
);--> statement-breakpoint
CREATE UNIQUE INDEX "fiscal_years_id_school_unique" ON "fiscal_years" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fiscal_years_school_name_unique" ON "fiscal_years" USING btree ("school_id", lower(btrim("name")));--> statement-breakpoint
CREATE INDEX "fiscal_years_school_status_idx" ON "fiscal_years" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_closed_by_id_users_id_fk" FOREIGN KEY ("closed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "fiscal_periods" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"fiscal_year_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"term_id" uuid,
	"status" "FiscalPeriodStatus" DEFAULT 'OPEN' NOT NULL,
	"locked_by_id" uuid,
	"locked_at" timestamp with time zone,
	"checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fiscal_periods_dates_check" CHECK ("fiscal_periods"."end_date" >= "fiscal_periods"."start_date")
);--> statement-breakpoint
CREATE UNIQUE INDEX "fiscal_periods_id_school_unique" ON "fiscal_periods" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "fiscal_periods_school_year_idx" ON "fiscal_periods" USING btree ("school_id","fiscal_year_id","status");--> statement-breakpoint
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_year_school_fk" FOREIGN KEY ("fiscal_year_id","school_id") REFERENCES "public"."fiscal_years"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_locked_by_id_users_id_fk" FOREIGN KEY ("locked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "gl_accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"type" "AccountType" NOT NULL,
	"parent_id" uuid,
	"is_postable" boolean DEFAULT true NOT NULL,
	"normal_balance" "LedgerDirection" NOT NULL,
	"system_key" text,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "gl_accounts_id_school_unique" ON "gl_accounts" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "gl_accounts_school_code_unique" ON "gl_accounts" USING btree ("school_id", upper(btrim("code")));--> statement-breakpoint
CREATE UNIQUE INDEX "gl_accounts_school_system_key_unique" ON "gl_accounts" USING btree ("school_id","system_key") WHERE "gl_accounts"."system_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "gl_accounts_school_type_idx" ON "gl_accounts" USING btree ("school_id","type");--> statement-breakpoint
ALTER TABLE "gl_accounts" ADD CONSTRAINT "gl_accounts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "cost_centres" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"department_id" uuid,
	"head_staff_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "cost_centres_id_school_unique" ON "cost_centres" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cost_centres_school_name_unique" ON "cost_centres" USING btree ("school_id", lower(btrim("name")));--> statement-breakpoint
CREATE INDEX "cost_centres_school_active_idx" ON "cost_centres" USING btree ("school_id","is_active");--> statement-breakpoint
ALTER TABLE "cost_centres" ADD CONSTRAINT "cost_centres_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cost_centres" ADD CONSTRAINT "cost_centres_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cost_centres" ADD CONSTRAINT "cost_centres_head_staff_id_staff_profiles_id_fk" FOREIGN KEY ("head_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cost_centres" ADD CONSTRAINT "cost_centres_head_staff_school_fk" FOREIGN KEY ("head_staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"entry_no" text NOT NULL,
	"date" date NOT NULL,
	"period_id" uuid NOT NULL,
	"source_type" "JournalSourceType" NOT NULL,
	"source_id" text,
	"description" text NOT NULL,
	"status" "JournalStatus" DEFAULT 'POSTED' NOT NULL,
	"reversed_by_entry_id" uuid,
	"reverses_entry_id" uuid,
	"created_by_id" uuid,
	"approved_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_id_school_unique" ON "journal_entries" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_school_entry_no_unique" ON "journal_entries" USING btree ("school_id","entry_no");--> statement-breakpoint
CREATE INDEX "journal_entries_school_date_idx" ON "journal_entries" USING btree ("school_id","date","source_type");--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_period_id_fiscal_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."fiscal_periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_period_school_fk" FOREIGN KEY ("period_id","school_id") REFERENCES "public"."fiscal_periods"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "journal_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"debit" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"credit" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"cost_centre_id" uuid,
	"memo" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_lines_debit_credit_check" CHECK ("journal_lines"."debit" >= 0 AND "journal_lines"."credit" >= 0 AND NOT ("journal_lines"."debit" > 0 AND "journal_lines"."credit" > 0) AND ("journal_lines"."debit" > 0 OR "journal_lines"."credit" > 0))
);--> statement-breakpoint
CREATE UNIQUE INDEX "journal_lines_id_school_unique" ON "journal_lines" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "journal_lines_school_account_idx" ON "journal_lines" USING btree ("school_id","account_id","cost_centre_id");--> statement-breakpoint
CREATE INDEX "journal_lines_entry_idx" ON "journal_lines" USING btree ("entry_id");--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entry_id_journal_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entry_school_fk" FOREIGN KEY ("entry_id","school_id") REFERENCES "public"."journal_entries"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_id_gl_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_school_fk" FOREIGN KEY ("account_id","school_id") REFERENCES "public"."gl_accounts"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "budgets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"fiscal_year_id" uuid NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"status" "BudgetStatus" DEFAULT 'DRAFT' NOT NULL,
	"created_by_id" uuid,
	"approved_by_id" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "budgets_id_school_unique" ON "budgets" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "budgets_school_year_idx" ON "budgets" USING btree ("school_id","fiscal_year_id");--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_year_school_fk" FOREIGN KEY ("fiscal_year_id","school_id") REFERENCES "public"."fiscal_years"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "budget_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"budget_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"cost_centre_id" uuid NOT NULL,
	"period_id" uuid,
	"amount" numeric(14, 2) NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_lines_amount_check" CHECK ("budget_lines"."amount" >= 0)
);--> statement-breakpoint
CREATE INDEX "budget_lines_school_budget_idx" ON "budget_lines" USING btree ("school_id","budget_id");--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_budget_school_fk" FOREIGN KEY ("budget_id","school_id") REFERENCES "public"."budgets"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_account_id_gl_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_account_school_fk" FOREIGN KEY ("account_id","school_id") REFERENCES "public"."gl_accounts"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_cost_centre_school_fk" FOREIGN KEY ("cost_centre_id","school_id") REFERENCES "public"."cost_centres"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_period_id_fiscal_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."fiscal_periods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "bank_accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" "BankAccountType" NOT NULL,
	"account_number" text,
	"bank_name" text,
	"paybill_or_till" text,
	"ledger_account_id" uuid NOT NULL,
	"opening_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "bank_accounts_id_school_unique" ON "bank_accounts" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "bank_accounts_school_type_idx" ON "bank_accounts" USING btree ("school_id","type");--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_ledger_account_id_gl_accounts_id_fk" FOREIGN KEY ("ledger_account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_ledger_school_fk" FOREIGN KEY ("ledger_account_id","school_id") REFERENCES "public"."gl_accounts"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "bank_statement_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"date" date NOT NULL,
	"description" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"reference" text,
	"matched_journal_line_id" uuid,
	"status" "BankStatementLineStatus" DEFAULT 'UNMATCHED' NOT NULL,
	"matched_by_id" uuid,
	"matched_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "bank_statement_lines_school_bank_status_idx" ON "bank_statement_lines" USING btree ("school_id","bank_account_id","status");--> statement-breakpoint
ALTER TABLE "bank_statement_lines" ADD CONSTRAINT "bank_statement_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statement_lines" ADD CONSTRAINT "bank_statement_lines_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statement_lines" ADD CONSTRAINT "bank_statement_lines_bank_school_fk" FOREIGN KEY ("bank_account_id","school_id") REFERENCES "public"."bank_accounts"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statement_lines" ADD CONSTRAINT "bank_statement_lines_matched_journal_line_id_journal_lines_id_fk" FOREIGN KEY ("matched_journal_line_id") REFERENCES "public"."journal_lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statement_lines" ADD CONSTRAINT "bank_statement_lines_matched_by_id_users_id_fk" FOREIGN KEY ("matched_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"contact_person" text,
	"phone" text,
	"email" text,
	"kra_pin" text,
	"category" text,
	"payment_terms" text DEFAULT 'Net 30',
	"bank_name" text,
	"bank_branch" text,
	"bank_account_name" text,
	"bank_account_encrypted" text,
	"bank_account_last4" text,
	"mpesa_paybill" text,
	"status" "SupplierStatus" DEFAULT 'ACTIVE' NOT NULL,
	"block_reason" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "suppliers_id_school_unique" ON "suppliers" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "suppliers_school_code_unique" ON "suppliers" USING btree ("school_id", upper(btrim("code")));--> statement-breakpoint
CREATE INDEX "suppliers_school_status_idx" ON "suppliers" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"expense_no" text NOT NULL,
	"date" date NOT NULL,
	"payee_name" text NOT NULL,
	"supplier_id" uuid,
	"account_id" uuid NOT NULL,
	"cost_centre_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"tax_amount" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"payment_method" "ExpensePaymentMethod" NOT NULL,
	"bank_account_id" uuid,
	"reference" text,
	"receipt_url" text,
	"description" text NOT NULL,
	"status" "ExpenseStatus" DEFAULT 'DRAFT' NOT NULL,
	"rejection_reason" text,
	"submitted_by_id" uuid,
	"approved_by_id" uuid,
	"approved_at" timestamp with time zone,
	"paid_by_id" uuid,
	"paid_at" timestamp with time zone,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_amount_positive_check" CHECK ("expenses"."amount" > 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX "expenses_school_no_unique" ON "expenses" USING btree ("school_id","expense_no");--> statement-breakpoint
CREATE INDEX "expenses_school_status_date_idx" ON "expenses" USING btree ("school_id","status","date");--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_account_id_gl_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_account_school_fk" FOREIGN KEY ("account_id","school_id") REFERENCES "public"."gl_accounts"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_cost_centre_school_fk" FOREIGN KEY ("cost_centre_id","school_id") REFERENCES "public"."cost_centres"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_submitted_by_id_users_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_paid_by_id_users_id_fk" FOREIGN KEY ("paid_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "petty_cash_floats" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"custodian_staff_id" uuid NOT NULL,
	"ledger_account_id" uuid NOT NULL,
	"bank_account_id" uuid,
	"imprest_amount" numeric(14, 2) NOT NULL,
	"current_balance" numeric(14, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "petty_cash_floats_id_school_unique" ON "petty_cash_floats" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "petty_cash_floats_school_idx" ON "petty_cash_floats" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "petty_cash_floats" ADD CONSTRAINT "petty_cash_floats_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_floats" ADD CONSTRAINT "petty_cash_floats_custodian_staff_id_staff_profiles_id_fk" FOREIGN KEY ("custodian_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_floats" ADD CONSTRAINT "petty_cash_floats_custodian_school_fk" FOREIGN KEY ("custodian_staff_id","school_id") REFERENCES "public"."staff_profiles"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_floats" ADD CONSTRAINT "petty_cash_floats_ledger_account_id_gl_accounts_id_fk" FOREIGN KEY ("ledger_account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_floats" ADD CONSTRAINT "petty_cash_floats_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "petty_cash_vouchers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"float_id" uuid NOT NULL,
	"voucher_no" text NOT NULL,
	"date" date NOT NULL,
	"type" text DEFAULT 'DISBURSEMENT' NOT NULL,
	"payee_name" text NOT NULL,
	"account_id" uuid NOT NULL,
	"cost_centre_id" uuid,
	"amount" numeric(14, 2) NOT NULL,
	"purpose" text NOT NULL,
	"receipt_url" text,
	"status" text DEFAULT 'POSTED' NOT NULL,
	"requested_by_id" uuid,
	"approved_by_id" uuid,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "petty_cash_vouchers_school_float_idx" ON "petty_cash_vouchers" USING btree ("school_id","float_id");--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_float_id_petty_cash_floats_id_fk" FOREIGN KEY ("float_id") REFERENCES "public"."petty_cash_floats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_float_school_fk" FOREIGN KEY ("float_id","school_id") REFERENCES "public"."petty_cash_floats"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_account_id_gl_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_requested_by_id_users_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stores" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"location" text,
	"custodian_staff_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "stores_id_school_unique" ON "stores" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stores_school_code_unique" ON "stores" USING btree ("school_id", upper(btrim("code")));--> statement-breakpoint
CREATE INDEX "stores_school_idx" ON "stores" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_custodian_staff_id_staff_profiles_id_fk" FOREIGN KEY ("custodian_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "item_categories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"default_expense_account_id" uuid,
	"default_inventory_account_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "item_categories_id_school_unique" ON "item_categories" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "item_categories_school_name_unique" ON "item_categories" USING btree ("school_id", lower(btrim("name")));--> statement-breakpoint
CREATE INDEX "item_categories_school_idx" ON "item_categories" USING btree ("school_id");--> statement-breakpoint
ALTER TABLE "item_categories" ADD CONSTRAINT "item_categories_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_categories" ADD CONSTRAINT "item_categories_default_expense_account_id_gl_accounts_id_fk" FOREIGN KEY ("default_expense_account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_categories" ADD CONSTRAINT "item_categories_default_inventory_account_id_gl_accounts_id_fk" FOREIGN KEY ("default_inventory_account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "inventory_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"category_id" uuid NOT NULL,
	"type" "ItemType" DEFAULT 'CONSUMABLE' NOT NULL,
	"unit" text DEFAULT 'PCS' NOT NULL,
	"reorder_level" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"standard_cost" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"selling_price" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_items_id_school_unique" ON "inventory_items" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_items_school_sku_unique" ON "inventory_items" USING btree ("school_id", upper(btrim("sku")));--> statement-breakpoint
CREATE INDEX "inventory_items_school_type_idx" ON "inventory_items" USING btree ("school_id","type");--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_category_id_item_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."item_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_category_school_fk" FOREIGN KEY ("category_id","school_id") REFERENCES "public"."item_categories"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stock_balances" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"quantity_on_hand" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"average_cost" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "stock_balances_school_store_item_unique" ON "stock_balances" USING btree ("school_id","store_id","item_id");--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_store_school_fk" FOREIGN KEY ("store_id","school_id") REFERENCES "public"."stores"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_item_school_fk" FOREIGN KEY ("item_id","school_id") REFERENCES "public"."inventory_items"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"type" "StockMovementType" NOT NULL,
	"quantity" numeric(14, 2) NOT NULL,
	"unit_cost" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"total_cost" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"reference_type" text,
	"reference_id" text,
	"cost_centre_id" uuid,
	"performed_by_id" uuid,
	"notes" text,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "stock_movements_school_item_date_idx" ON "stock_movements" USING btree ("school_id","item_id","created_at");--> statement-breakpoint
CREATE INDEX "stock_movements_school_store_idx" ON "stock_movements" USING btree ("school_id","store_id");--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_performed_by_id_users_id_fk" FOREIGN KEY ("performed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "requisitions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"req_no" text NOT NULL,
	"cost_centre_id" uuid NOT NULL,
	"requested_by_staff_id" uuid,
	"requested_by_id" uuid NOT NULL,
	"required_date" date,
	"justification" text NOT NULL,
	"total_estimate" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"status" "RequisitionStatus" DEFAULT 'DRAFT' NOT NULL,
	"hod_approved_by_id" uuid,
	"hod_approved_at" timestamp with time zone,
	"finance_approved_by_id" uuid,
	"finance_approved_at" timestamp with time zone,
	"rejection_reason" text,
	"budget_warning" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "requisitions_id_school_unique" ON "requisitions" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "requisitions_school_no_unique" ON "requisitions" USING btree ("school_id","req_no");--> statement-breakpoint
CREATE INDEX "requisitions_school_status_idx" ON "requisitions" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_cost_centre_school_fk" FOREIGN KEY ("cost_centre_id","school_id") REFERENCES "public"."cost_centres"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_requested_by_staff_id_staff_profiles_id_fk" FOREIGN KEY ("requested_by_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_requested_by_id_users_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_hod_approved_by_id_users_id_fk" FOREIGN KEY ("hod_approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_finance_approved_by_id_users_id_fk" FOREIGN KEY ("finance_approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "requisition_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"requisition_id" uuid NOT NULL,
	"item_id" uuid,
	"description" text NOT NULL,
	"quantity" numeric(14, 2) NOT NULL,
	"unit" text DEFAULT 'PCS' NOT NULL,
	"estimated_unit_cost" numeric(14, 2) NOT NULL,
	"account_id" uuid,
	"notes" text
);--> statement-breakpoint
CREATE INDEX "requisition_lines_req_idx" ON "requisition_lines" USING btree ("requisition_id");--> statement-breakpoint
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_requisition_id_requisitions_id_fk" FOREIGN KEY ("requisition_id") REFERENCES "public"."requisitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_req_school_fk" FOREIGN KEY ("requisition_id","school_id") REFERENCES "public"."requisitions"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_account_id_gl_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "purchase_orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"po_no" text NOT NULL,
	"supplier_id" uuid NOT NULL,
	"requisition_id" uuid,
	"cost_centre_id" uuid,
	"order_date" date NOT NULL,
	"expected_date" date,
	"status" "PurchaseOrderStatus" DEFAULT 'DRAFT' NOT NULL,
	"total_amount" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"quotation_ref" text,
	"quotation_notes" text,
	"quotation_url" text,
	"terms" text,
	"created_by_id" uuid,
	"approved_by_id" uuid,
	"approved_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_orders_id_school_unique" ON "purchase_orders" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_orders_school_no_unique" ON "purchase_orders" USING btree ("school_id","po_no");--> statement-breakpoint
CREATE INDEX "purchase_orders_school_status_idx" ON "purchase_orders" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_school_fk" FOREIGN KEY ("supplier_id","school_id") REFERENCES "public"."suppliers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_requisition_id_requisitions_id_fk" FOREIGN KEY ("requisition_id") REFERENCES "public"."requisitions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "purchase_order_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"po_id" uuid NOT NULL,
	"item_id" uuid,
	"description" text NOT NULL,
	"quantity" numeric(14, 2) NOT NULL,
	"received_qty" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"unit_cost" numeric(14, 2) NOT NULL,
	"account_id" uuid
);--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_order_lines_id_school_unique" ON "purchase_order_lines" USING btree ("id","school_id");--> statement-breakpoint
CREATE INDEX "purchase_order_lines_po_idx" ON "purchase_order_lines" USING btree ("po_id");--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_po_id_purchase_orders_id_fk" FOREIGN KEY ("po_id") REFERENCES "public"."purchase_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_po_school_fk" FOREIGN KEY ("po_id","school_id") REFERENCES "public"."purchase_orders"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_account_id_gl_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."gl_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "goods_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"grn_no" text NOT NULL,
	"po_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"received_date" date NOT NULL,
	"delivery_note_no" text,
	"notes" text,
	"received_by_id" uuid,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "goods_receipts_id_school_unique" ON "goods_receipts" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "goods_receipts_school_no_unique" ON "goods_receipts" USING btree ("school_id","grn_no");--> statement-breakpoint
CREATE INDEX "goods_receipts_school_po_idx" ON "goods_receipts" USING btree ("school_id","po_id");--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_po_id_purchase_orders_id_fk" FOREIGN KEY ("po_id") REFERENCES "public"."purchase_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_po_school_fk" FOREIGN KEY ("po_id","school_id") REFERENCES "public"."purchase_orders"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_store_school_fk" FOREIGN KEY ("store_id","school_id") REFERENCES "public"."stores"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_received_by_id_users_id_fk" FOREIGN KEY ("received_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "goods_receipt_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"grn_id" uuid NOT NULL,
	"po_line_id" uuid NOT NULL,
	"item_id" uuid,
	"description" text NOT NULL,
	"qty_received" numeric(14, 2) NOT NULL,
	"qty_rejected" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"unit_cost" numeric(14, 2) NOT NULL,
	"rejection_reason" text
);--> statement-breakpoint
CREATE INDEX "goods_receipt_lines_grn_idx" ON "goods_receipt_lines" USING btree ("grn_id");--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_grn_id_goods_receipts_id_fk" FOREIGN KEY ("grn_id") REFERENCES "public"."goods_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_grn_school_fk" FOREIGN KEY ("grn_id","school_id") REFERENCES "public"."goods_receipts"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_po_line_id_purchase_order_lines_id_fk" FOREIGN KEY ("po_line_id") REFERENCES "public"."purchase_order_lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "supplier_invoices" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"invoice_no" text NOT NULL,
	"supplier_invoice_no" text NOT NULL,
	"supplier_id" uuid NOT NULL,
	"po_id" uuid,
	"grn_id" uuid,
	"invoice_date" date NOT NULL,
	"due_date" date NOT NULL,
	"subtotal_amount" numeric(14, 2) NOT NULL,
	"vat_amount" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"withholding_tax_amount" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"total_amount" numeric(14, 2) NOT NULL,
	"amount_paid" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"status" "SupplierInvoiceStatus" DEFAULT 'UNPAID' NOT NULL,
	"match_status" "ThreeWayMatchStatus" DEFAULT 'PENDING' NOT NULL,
	"match_notes" text,
	"created_by_id" uuid,
	"approved_by_id" uuid,
	"approved_at" timestamp with time zone,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "supplier_invoices_id_school_unique" ON "supplier_invoices" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "supplier_invoices_school_no_unique" ON "supplier_invoices" USING btree ("school_id","invoice_no");--> statement-breakpoint
CREATE INDEX "supplier_invoices_school_status_due_idx" ON "supplier_invoices" USING btree ("school_id","status","due_date");--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_supplier_school_fk" FOREIGN KEY ("supplier_id","school_id") REFERENCES "public"."suppliers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_po_id_purchase_orders_id_fk" FOREIGN KEY ("po_id") REFERENCES "public"."purchase_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_grn_id_goods_receipts_id_fk" FOREIGN KEY ("grn_id") REFERENCES "public"."goods_receipts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "supplier_payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"payment_no" text NOT NULL,
	"supplier_id" uuid NOT NULL,
	"supplier_invoice_id" uuid,
	"bank_account_id" uuid NOT NULL,
	"payment_date" date NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"method" "ExpensePaymentMethod" NOT NULL,
	"reference" text,
	"status" "SupplierPaymentStatus" DEFAULT 'PENDING_RELEASE' NOT NULL,
	"created_by_id" uuid,
	"released_by_id" uuid,
	"released_at" timestamp with time zone,
	"journal_entry_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_payments_amount_positive_check" CHECK ("supplier_payments"."amount" > 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX "supplier_payments_school_no_unique" ON "supplier_payments" USING btree ("school_id","payment_no");--> statement-breakpoint
CREATE INDEX "supplier_payments_school_status_idx" ON "supplier_payments" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_supplier_school_fk" FOREIGN KEY ("supplier_id","school_id") REFERENCES "public"."suppliers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_supplier_invoice_id_supplier_invoices_id_fk" FOREIGN KEY ("supplier_invoice_id") REFERENCES "public"."supplier_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_released_by_id_users_id_fk" FOREIGN KEY ("released_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stock_issues" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"issue_no" text NOT NULL,
	"store_id" uuid NOT NULL,
	"issued_to_type" "StockIssueRecipientType" NOT NULL,
	"cost_centre_id" uuid,
	"staff_id" uuid,
	"student_id" uuid,
	"date" date NOT NULL,
	"notes" text,
	"issued_by_id" uuid,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "stock_issues_id_school_unique" ON "stock_issues" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_issues_school_no_unique" ON "stock_issues" USING btree ("school_id","issue_no");--> statement-breakpoint
CREATE INDEX "stock_issues_school_date_idx" ON "stock_issues" USING btree ("school_id","date");--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_staff_id_staff_profiles_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_issued_by_id_users_id_fk" FOREIGN KEY ("issued_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issues" ADD CONSTRAINT "stock_issues_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stock_issue_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"quantity" numeric(14, 2) NOT NULL,
	"unit_cost" numeric(14, 2) NOT NULL,
	"total_cost" numeric(14, 2) NOT NULL
);--> statement-breakpoint
ALTER TABLE "stock_issue_lines" ADD CONSTRAINT "stock_issue_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issue_lines" ADD CONSTRAINT "stock_issue_lines_issue_id_stock_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."stock_issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issue_lines" ADD CONSTRAINT "stock_issue_lines_issue_school_fk" FOREIGN KEY ("issue_id","school_id") REFERENCES "public"."stock_issues"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_issue_lines" ADD CONSTRAINT "stock_issue_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stock_sales" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"sale_no" text NOT NULL,
	"store_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"invoice_id" uuid,
	"date" date NOT NULL,
	"total_amount" numeric(14, 2) NOT NULL,
	"total_cost" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"notes" text,
	"sold_by_id" uuid,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "stock_sales_id_school_unique" ON "stock_sales" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_sales_school_no_unique" ON "stock_sales" USING btree ("school_id","sale_no");--> statement-breakpoint
CREATE INDEX "stock_sales_school_student_idx" ON "stock_sales" USING btree ("school_id","student_id");--> statement-breakpoint
ALTER TABLE "stock_sales" ADD CONSTRAINT "stock_sales_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sales" ADD CONSTRAINT "stock_sales_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sales" ADD CONSTRAINT "stock_sales_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sales" ADD CONSTRAINT "stock_sales_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sales" ADD CONSTRAINT "stock_sales_sold_by_id_users_id_fk" FOREIGN KEY ("sold_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sales" ADD CONSTRAINT "stock_sales_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stock_sale_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"quantity" numeric(14, 2) NOT NULL,
	"unit_price" numeric(14, 2) NOT NULL,
	"unit_cost" numeric(14, 2) NOT NULL,
	"line_total" numeric(14, 2) NOT NULL
);--> statement-breakpoint
ALTER TABLE "stock_sale_lines" ADD CONSTRAINT "stock_sale_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sale_lines" ADD CONSTRAINT "stock_sale_lines_sale_id_stock_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."stock_sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sale_lines" ADD CONSTRAINT "stock_sale_lines_sale_school_fk" FOREIGN KEY ("sale_id","school_id") REFERENCES "public"."stock_sales"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_sale_lines" ADD CONSTRAINT "stock_sale_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stocktakes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"stocktake_no" text NOT NULL,
	"store_id" uuid NOT NULL,
	"date" date NOT NULL,
	"status" "StocktakeStatus" DEFAULT 'OPEN' NOT NULL,
	"notes" text,
	"created_by_id" uuid,
	"posted_by_id" uuid,
	"posted_at" timestamp with time zone,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "stocktakes_id_school_unique" ON "stocktakes" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stocktakes_school_no_unique" ON "stocktakes" USING btree ("school_id","stocktake_no");--> statement-breakpoint
CREATE INDEX "stocktakes_school_status_idx" ON "stocktakes" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_posted_by_id_users_id_fk" FOREIGN KEY ("posted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "stocktake_lines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"stocktake_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"system_qty" numeric(14, 2) NOT NULL,
	"counted_qty" numeric(14, 2),
	"variance_qty" numeric(14, 2),
	"unit_cost" numeric(14, 2) NOT NULL,
	"variance_value" numeric(14, 2),
	"notes" text
);--> statement-breakpoint
ALTER TABLE "stocktake_lines" ADD CONSTRAINT "stocktake_lines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktake_lines" ADD CONSTRAINT "stocktake_lines_stocktake_id_stocktakes_id_fk" FOREIGN KEY ("stocktake_id") REFERENCES "public"."stocktakes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktake_lines" ADD CONSTRAINT "stocktake_lines_stocktake_school_fk" FOREIGN KEY ("stocktake_id","school_id") REFERENCES "public"."stocktakes"("id","school_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stocktake_lines" ADD CONSTRAINT "stocktake_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"asset_tag" text NOT NULL,
	"name" text NOT NULL,
	"item_id" uuid,
	"category_id" uuid,
	"serial_no" text,
	"purchase_date" date,
	"purchase_cost" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"location" text,
	"assigned_to_staff_id" uuid,
	"cost_centre_id" uuid,
	"status" "AssetStatus" DEFAULT 'IN_USE' NOT NULL,
	"condition" text DEFAULT 'Good',
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "assets_school_tag_unique" ON "assets" USING btree ("school_id", upper(btrim("asset_tag")));--> statement-breakpoint
CREATE INDEX "assets_school_status_idx" ON "assets" USING btree ("school_id","status");--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_category_id_item_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."item_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_assigned_to_staff_id_staff_profiles_id_fk" FOREIGN KEY ("assigned_to_staff_id") REFERENCES "public"."staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_cost_centre_id_cost_centres_id_fk" FOREIGN KEY ("cost_centre_id") REFERENCES "public"."cost_centres"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Tenant RLS Policies for Finance Back-Office, Procurement & Stores v1 tables
ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.finance_settings FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY finance_settings_tenant_read ON public.finance_settings FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY finance_settings_tenant_write ON public.finance_settings FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.fiscal_years ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.fiscal_years FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY fiscal_years_tenant_read ON public.fiscal_years FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY fiscal_years_tenant_write ON public.fiscal_years FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.fiscal_periods ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.fiscal_periods FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY fiscal_periods_tenant_read ON public.fiscal_periods FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY fiscal_periods_tenant_write ON public.fiscal_periods FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.gl_accounts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.gl_accounts FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY gl_accounts_tenant_read ON public.gl_accounts FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY gl_accounts_tenant_write ON public.gl_accounts FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.cost_centres ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.cost_centres FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY cost_centres_tenant_read ON public.cost_centres FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY cost_centres_tenant_write ON public.cost_centres FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.journal_entries FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY journal_entries_tenant_read ON public.journal_entries FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY journal_entries_tenant_write ON public.journal_entries FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.journal_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY journal_lines_tenant_read ON public.journal_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY journal_lines_tenant_write ON public.journal_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.budgets FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY budgets_tenant_read ON public.budgets FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY budgets_tenant_write ON public.budgets FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.budget_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.budget_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY budget_lines_tenant_read ON public.budget_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY budget_lines_tenant_write ON public.budget_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.bank_accounts FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY bank_accounts_tenant_read ON public.bank_accounts FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY bank_accounts_tenant_write ON public.bank_accounts FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.bank_statement_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.bank_statement_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY bank_statement_lines_tenant_read ON public.bank_statement_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY bank_statement_lines_tenant_write ON public.bank_statement_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.suppliers FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY suppliers_tenant_read ON public.suppliers FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY suppliers_tenant_write ON public.suppliers FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.expenses FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY expenses_tenant_read ON public.expenses FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY expenses_tenant_write ON public.expenses FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.petty_cash_floats ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.petty_cash_floats FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY petty_cash_floats_tenant_read ON public.petty_cash_floats FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY petty_cash_floats_tenant_write ON public.petty_cash_floats FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.petty_cash_vouchers ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.petty_cash_vouchers FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY petty_cash_vouchers_tenant_read ON public.petty_cash_vouchers FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY petty_cash_vouchers_tenant_write ON public.petty_cash_vouchers FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stores FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stores_tenant_read ON public.stores FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stores_tenant_write ON public.stores FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.item_categories ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.item_categories FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY item_categories_tenant_read ON public.item_categories FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY item_categories_tenant_write ON public.item_categories FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.inventory_items FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY inventory_items_tenant_read ON public.inventory_items FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY inventory_items_tenant_write ON public.inventory_items FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stock_balances ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stock_balances FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stock_balances_tenant_read ON public.stock_balances FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stock_balances_tenant_write ON public.stock_balances FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stock_movements FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stock_movements_tenant_read ON public.stock_movements FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stock_movements_tenant_write ON public.stock_movements FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.requisitions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.requisitions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY requisitions_tenant_read ON public.requisitions FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY requisitions_tenant_write ON public.requisitions FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.requisition_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.requisition_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY requisition_lines_tenant_read ON public.requisition_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY requisition_lines_tenant_write ON public.requisition_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.purchase_orders FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY purchase_orders_tenant_read ON public.purchase_orders FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY purchase_orders_tenant_write ON public.purchase_orders FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.purchase_order_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.purchase_order_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY purchase_order_lines_tenant_read ON public.purchase_order_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY purchase_order_lines_tenant_write ON public.purchase_order_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.goods_receipts FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY goods_receipts_tenant_read ON public.goods_receipts FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY goods_receipts_tenant_write ON public.goods_receipts FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.goods_receipt_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.goods_receipt_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY goods_receipt_lines_tenant_read ON public.goods_receipt_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY goods_receipt_lines_tenant_write ON public.goods_receipt_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.supplier_invoices ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.supplier_invoices FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY supplier_invoices_tenant_read ON public.supplier_invoices FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY supplier_invoices_tenant_write ON public.supplier_invoices FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.supplier_payments FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY supplier_payments_tenant_read ON public.supplier_payments FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY supplier_payments_tenant_write ON public.supplier_payments FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stock_issues ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stock_issues FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stock_issues_tenant_read ON public.stock_issues FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stock_issues_tenant_write ON public.stock_issues FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stock_issue_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stock_issue_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stock_issue_lines_tenant_read ON public.stock_issue_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stock_issue_lines_tenant_write ON public.stock_issue_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stock_sales ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stock_sales FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stock_sales_tenant_read ON public.stock_sales FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stock_sales_tenant_write ON public.stock_sales FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stock_sale_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stock_sale_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stock_sale_lines_tenant_read ON public.stock_sale_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stock_sale_lines_tenant_write ON public.stock_sale_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stocktakes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stocktakes FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stocktakes_tenant_read ON public.stocktakes FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stocktakes_tenant_write ON public.stocktakes FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.stocktake_lines ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.stocktake_lines FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY stocktake_lines_tenant_read ON public.stocktake_lines FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY stocktake_lines_tenant_write ON public.stocktake_lines FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.assets FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY assets_tenant_read ON public.assets FOR SELECT USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());--> statement-breakpoint
CREATE POLICY assets_tenant_write ON public.assets FOR ALL USING (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation()) WITH CHECK (school_id = public.app_current_school_id() OR public.app_is_super_admin() OR public.app_auth_operation());
