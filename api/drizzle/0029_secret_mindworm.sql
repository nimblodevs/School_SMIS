ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_occasion" text;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_callback_token_hash" text;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_query_status" text;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_query_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_callback_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_result_code" integer;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status_description" text;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "transaction_status" text;--> statement-breakpoint
CREATE UNIQUE INDEX "mpesa_stk_requests_status_occasion_unique" ON "mpesa_stk_requests" USING btree ("transaction_status_occasion");--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD CONSTRAINT "mpesa_stk_requests_transaction_status_query_status_check" CHECK ("mpesa_stk_requests"."transaction_status_query_status" is null OR "mpesa_stk_requests"."transaction_status_query_status" in ('INITIATING', 'PENDING', 'COMPLETED', 'FAILED'));