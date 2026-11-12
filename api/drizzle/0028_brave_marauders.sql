ALTER TABLE "mpesa_stk_requests" DROP CONSTRAINT "mpesa_stk_requests_status_check";--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD COLUMN "payment_response" jsonb;--> statement-breakpoint
ALTER TABLE "mpesa_stk_requests" ADD CONSTRAINT "mpesa_stk_requests_status_check" CHECK ("mpesa_stk_requests"."status" in ('INITIATING', 'PENDING', 'COMPLETED', 'FAILED', 'RECONCILIATION_REQUIRED'));--> statement-breakpoint
ALTER TABLE public.mpesa_stk_requests ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.mpesa_stk_requests FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY mpesa_stk_requests_tenant_read ON public.mpesa_stk_requests FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY mpesa_stk_requests_tenant_write ON public.mpesa_stk_requests FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mpesa_stk_requests TO school_smis_app;