CREATE TABLE "transport_drivers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"license_number" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transport_routes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"vehicle_id" uuid NOT NULL,
	"shift_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transport_shifts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transport_shifts_time_order" CHECK ("transport_shifts"."start_time" < "transport_shifts"."end_time")
);
--> statement-breakpoint
CREATE TABLE "transport_vehicles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"school_id" uuid NOT NULL,
	"registration" text NOT NULL,
	"make" text,
	"model" text,
	"capacity" integer NOT NULL,
	"driver_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transport_vehicles_capacity_positive" CHECK ("transport_vehicles"."capacity" > 0)
);
--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD COLUMN "route_id" uuid;--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD COLUMN "vehicle_id" uuid;--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD COLUMN "driver_id" uuid;--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD COLUMN "shift_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "transport_drivers_id_school_unique" ON "transport_drivers" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_routes_id_school_unique" ON "transport_routes" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_shifts_id_school_unique" ON "transport_shifts" USING btree ("id","school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_vehicles_id_school_unique" ON "transport_vehicles" USING btree ("id","school_id");--> statement-breakpoint
ALTER TABLE "transport_drivers" ADD CONSTRAINT "transport_drivers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_vehicle_school_fk" FOREIGN KEY ("vehicle_id","school_id") REFERENCES "public"."transport_vehicles"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_shift_school_fk" FOREIGN KEY ("shift_id","school_id") REFERENCES "public"."transport_shifts"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_shifts" ADD CONSTRAINT "transport_shifts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_driver_school_fk" FOREIGN KEY ("driver_id","school_id") REFERENCES "public"."transport_drivers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transport_drivers_school_license_unique" ON "transport_drivers" USING btree ("school_id","license_number");--> statement-breakpoint
CREATE INDEX "transport_drivers_school_active_idx" ON "transport_drivers" USING btree ("school_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_routes_school_name_unique" ON "transport_routes" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "transport_routes_school_active_idx" ON "transport_routes" USING btree ("school_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_shifts_school_name_unique" ON "transport_shifts" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "transport_shifts_school_active_idx" ON "transport_shifts" USING btree ("school_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "transport_vehicles_school_registration_unique" ON "transport_vehicles" USING btree ("school_id","registration");--> statement-breakpoint
CREATE INDEX "transport_vehicles_school_active_idx" ON "transport_vehicles" USING btree ("school_id","is_active");--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_route_school_fk" FOREIGN KEY ("route_id","school_id") REFERENCES "public"."transport_routes"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_vehicle_school_fk" FOREIGN KEY ("vehicle_id","school_id") REFERENCES "public"."transport_vehicles"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_driver_school_fk" FOREIGN KEY ("driver_id","school_id") REFERENCES "public"."transport_drivers"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_shift_school_fk" FOREIGN KEY ("shift_id","school_id") REFERENCES "public"."transport_shifts"("id","school_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE public.transport_drivers ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.transport_drivers FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY transport_drivers_tenant_read ON public.transport_drivers FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY transport_drivers_tenant_write ON public.transport_drivers FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.transport_vehicles ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.transport_vehicles FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY transport_vehicles_tenant_read ON public.transport_vehicles FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY transport_vehicles_tenant_write ON public.transport_vehicles FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.transport_shifts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.transport_shifts FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY transport_shifts_tenant_read ON public.transport_shifts FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY transport_shifts_tenant_write ON public.transport_shifts FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
ALTER TABLE public.transport_routes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.transport_routes FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY transport_routes_tenant_read ON public.transport_routes FOR SELECT USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
CREATE POLICY transport_routes_tenant_write ON public.transport_routes FOR ALL USING (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
) WITH CHECK (
  school_id = public.app_current_school_id()
  OR public.app_is_super_admin()
  OR public.app_auth_operation()
);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.transport_drivers,
  public.transport_vehicles,
  public.transport_shifts,
  public.transport_routes
TO school_smis_app;