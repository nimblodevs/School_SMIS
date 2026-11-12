CREATE TABLE "mpesa_stk_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"created_by_id" uuid,
	"payment_id" uuid,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"phone_number" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"callback_token_hash" text NOT NULL,
	"merchant_request_id" text,
	"checkout_request_id" text,
	"receipt_number" text,
	"status" text DEFAULT 'INITIATING' NOT NULL,
	"result_code" integer,
	"result_description" text,
	"callback_received_at" timestamp with time zone,
	"last_status_checked_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mpesa_stk_requests_amount_integer_positive" CHECK ("mpesa_stk_requests"."amount" >= 1 AND "mpesa_stk_requests"."amount" = trunc("mpesa_stk_requests"."amount")),
	CONSTRAINT "mpesa_stk_requests_status_check" CHECK ("mpesa_stk_requests"."status" in ('INITIATING', 'PENDING', 'COMPLETED', 'FAILED'))
);
--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD CONSTRAINT "mpesa_stk_requests_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD CONSTRAINT "mpesa_stk_requests_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD CONSTRAINT "mpesa_stk_requests_invoice_school_fk" FOREIGN KEY ("invoice_id","school_id") REFERENCES "public"."invoices"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD CONSTRAINT "mpesa_stk_requests_payment_school_fk" FOREIGN KEY ("payment_id","school_id") REFERENCES "public"."payments"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "mpesa_stk_requests_id_school_unique" ON "mpesa_stk_requests" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mpesa_stk_requests_school_idempotency_unique" ON "mpesa_stk_requests" USING btree ("school_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "mpesa_stk_requests_checkout_unique" ON "mpesa_stk_requests" USING btree ("checkout_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mpesa_stk_requests_school_receipt_unique" ON "mpesa_stk_requests" USING btree ("school_id","receipt_number");--> statement-breakpoint
CREATE INDEX "mpesa_stk_requests_school_status_created_idx" ON "mpesa_stk_requests" USING btree ("school_id","status","created_at");