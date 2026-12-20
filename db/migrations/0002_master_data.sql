CREATE TABLE "asset_status_events" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid,
	"trailer_id" uuid,
	"driver_id" uuid,
	"kind" text NOT NULL,
	"from_value" text,
	"to_value" text,
	"reason" text,
	"source_type" text NOT NULL,
	"source_id" text,
	"actor_user_id" uuid,
	"event_time" timestamp with time zone NOT NULL,
	"received_time" timestamp with time zone DEFAULT now() NOT NULL,
	"idempotency_key" text NOT NULL,
	CONSTRAINT "asset_status_events_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "asset_status_events_org_key" UNIQUE("organisation_id","idempotency_key"),
	CONSTRAINT "asset_status_events_one_subject" CHECK (num_nonnulls("asset_status_events"."vehicle_id", "asset_status_events"."trailer_id", "asset_status_events"."driver_id") = 1),
	CONSTRAINT "asset_status_events_kind_valid" CHECK ("asset_status_events"."kind" in ('availability_changed', 'archived', 'restored')),
	CONSTRAINT "asset_status_events_source_valid" CHECK ("asset_status_events"."source_type" in ('web', 'import', 'driver_app', 'system'))
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"account_code" text,
	"vat_number" text,
	"billing_address" text,
	"contact_name" text,
	"phone" text,
	"email" text,
	"notes" text,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "customers_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "customers_name_length" CHECK (char_length("customers"."name") between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "document_types" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"key" text,
	"name" text NOT NULL,
	"applies_to" text NOT NULL,
	"has_number" boolean DEFAULT true NOT NULL,
	"blocks_dispatch_when_expired" boolean DEFAULT false NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "document_types_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "document_types_org_key" UNIQUE("organisation_id","key"),
	CONSTRAINT "document_types_org_id_subject" UNIQUE("organisation_id","id","applies_to"),
	CONSTRAINT "document_types_subject_valid" CHECK ("document_types"."applies_to" in ('driver', 'vehicle', 'trailer')),
	CONSTRAINT "document_types_name_length" CHECK (char_length("document_types"."name") between 1 and 80)
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"document_type_id" uuid NOT NULL,
	"subject_kind" text NOT NULL,
	"vehicle_id" uuid,
	"trailer_id" uuid,
	"driver_id" uuid,
	"number" text,
	"issued_on" date,
	"expires_on" date,
	"notes" text,
	"superseded_by_id" uuid,
	"superseded_at" timestamp with time zone,
	"file_key" text,
	"file_name" text,
	"file_content_type" text,
	"file_size_bytes" integer,
	"created_by" uuid,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "documents_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "documents_file_key" UNIQUE("file_key"),
	CONSTRAINT "documents_one_subject" CHECK (("documents"."subject_kind" = 'vehicle' and "documents"."vehicle_id" is not null and "documents"."trailer_id" is null and "documents"."driver_id" is null)
        or ("documents"."subject_kind" = 'trailer' and "documents"."trailer_id" is not null and "documents"."vehicle_id" is null and "documents"."driver_id" is null)
        or ("documents"."subject_kind" = 'driver' and "documents"."driver_id" is not null and "documents"."vehicle_id" is null and "documents"."trailer_id" is null)),
	CONSTRAINT "documents_dates" CHECK ("documents"."issued_on" is null or "documents"."expires_on" is null or "documents"."issued_on" <= "documents"."expires_on"),
	CONSTRAINT "documents_superseded" CHECK (("documents"."superseded_by_id" is null) = ("documents"."superseded_at" is null)),
	CONSTRAINT "documents_file" CHECK (("documents"."file_key" is null) = ("documents"."file_name" is null)
        and ("documents"."file_key" is null) = ("documents"."file_size_bytes" is null)
        and ("documents"."file_key" is null) = ("documents"."file_content_type" is null))
);
--> statement-breakpoint
CREATE TABLE "drivers" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"driver_code" text NOT NULL,
	"phone" text,
	"email" text,
	"employment" text DEFAULT 'employee' NOT NULL,
	"subcontractor_id" uuid,
	"home_depot_id" uuid,
	"notes" text,
	"import_batch_id" uuid,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "drivers_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "drivers_code_format" CHECK ("drivers"."driver_code" ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'),
	CONSTRAINT "drivers_name_length" CHECK (char_length("drivers"."full_name") between 1 and 120),
	CONSTRAINT "drivers_employment_valid" CHECK ("drivers"."employment" in ('employee', 'contractor', 'subcontractor')),
	CONSTRAINT "drivers_subcontractor" CHECK (("drivers"."employment" = 'subcontractor') = ("drivers"."subcontractor_id" is not null)),
	CONSTRAINT "drivers_phone_e164" CHECK ("drivers"."phone" is null or "drivers"."phone" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "drivers_email_lower" CHECK ("drivers"."email" is null or "drivers"."email" = lower("drivers"."email"))
);
--> statement-breakpoint
CREATE TABLE "import_batches" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"file_name" text NOT NULL,
	"total_rows" integer NOT NULL,
	"imported_rows" integer NOT NULL,
	"skipped_rows" integer NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_batches_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "import_batches_org_key" UNIQUE("organisation_id","idempotency_key"),
	CONSTRAINT "import_batches_kind_valid" CHECK ("import_batches"."kind" in ('vehicles', 'trailers', 'drivers')),
	CONSTRAINT "import_batches_counts" CHECK ("import_batches"."imported_rows" >= 0 and "import_batches"."skipped_rows" >= 0 and "import_batches"."imported_rows" + "import_batches"."skipped_rows" = "import_batches"."total_rows")
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"address_line1" text,
	"address_line2" text,
	"suburb" text,
	"city" text,
	"province" text,
	"country" text DEFAULT 'ZA' NOT NULL,
	"postal_code" text,
	"latitude" numeric(9, 6),
	"longitude" numeric(9, 6),
	"customer_id" uuid,
	"starter_key" text,
	"notes" text,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "locations_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "locations_org_starter_key" UNIQUE("organisation_id","starter_key"),
	CONSTRAINT "locations_kind_valid" CHECK ("locations"."kind" in ('depot', 'terminal', 'empty_depot', 'customer_site', 'border_post', 'weighbridge')),
	CONSTRAINT "locations_province_valid" CHECK ("locations"."province" is null or "locations"."province" in ('EC', 'FS', 'GP', 'KZN', 'LP', 'MP', 'NC', 'NW', 'WC')),
	CONSTRAINT "locations_country_valid" CHECK ("locations"."country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "locations_name_length" CHECK (char_length("locations"."name") between 1 and 120),
	CONSTRAINT "locations_customer_site" CHECK (("locations"."kind" = 'customer_site') = ("locations"."customer_id" is not null)),
	CONSTRAINT "locations_coordinates" CHECK (("locations"."latitude" is null) = ("locations"."longitude" is null)
        and ("locations"."latitude" is null or "locations"."latitude" between -90 and 90)
        and ("locations"."longitude" is null or "locations"."longitude" between -180 and 180))
);
--> statement-breakpoint
CREATE TABLE "odometer_readings" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"reading_km" integer NOT NULL,
	"read_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text,
	"actor_user_id" uuid,
	"idempotency_key" text NOT NULL,
	"rollback_reason" text,
	"corrects_id" uuid,
	"note" text,
	"is_sample" boolean DEFAULT false NOT NULL,
	CONSTRAINT "odometer_readings_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "odometer_readings_org_key" UNIQUE("organisation_id","idempotency_key"),
	CONSTRAINT "odometer_readings_km" CHECK ("odometer_readings"."reading_km" between 0 and 9999999),
	CONSTRAINT "odometer_readings_source_valid" CHECK ("odometer_readings"."source_type" in ('web', 'import', 'driver_app', 'system')),
	CONSTRAINT "odometer_readings_reason_valid" CHECK ("odometer_readings"."rollback_reason" is null or "odometer_readings"."rollback_reason" in ('meter_replaced', 'meter_reset'))
);
--> statement-breakpoint
CREATE TABLE "subcontractors" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"company_number" text,
	"vat_number" text,
	"contact_name" text,
	"phone" text,
	"email" text,
	"notes" text,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "subcontractors_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "subcontractors_name_length" CHECK (char_length("subcontractors"."name") between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "trailers" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"registration" text NOT NULL,
	"registration_key" text NOT NULL,
	"fleet_number" text,
	"make" text,
	"model" text,
	"year" smallint,
	"colour" text,
	"vin" text,
	"ownership" text DEFAULT 'owned' NOT NULL,
	"subcontractor_id" uuid,
	"home_depot_id" uuid,
	"payload_kg" integer,
	"notes" text,
	"availability" text DEFAULT 'available' NOT NULL,
	"import_batch_id" uuid,
	"trailer_type" text NOT NULL,
	"axles" smallint,
	"tare_kg" integer,
	"container_fits" text[] DEFAULT '{}'::text[] NOT NULL,
	"reefer_power" boolean DEFAULT false NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "trailers_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "trailers_type_valid" CHECK ("trailers"."trailer_type" in ('tri_axle', 'skeletal_20', 'skeletal_40', 'skeletal_combo', 'interlink', 'superlink', 'tautliner', 'reefer', 'flat_deck', 'other')),
	CONSTRAINT "trailers_ownership_valid" CHECK ("trailers"."ownership" in ('owned', 'leased', 'subcontracted')),
	CONSTRAINT "trailers_availability_valid" CHECK ("trailers"."availability" in ('available', 'in_maintenance', 'out_of_service')),
	CONSTRAINT "trailers_registration_key" CHECK ("trailers"."registration_key" ~ '^[A-Z0-9]{1,20}$'),
	CONSTRAINT "trailers_subcontractor" CHECK (("trailers"."ownership" = 'subcontracted') = ("trailers"."subcontractor_id" is not null)),
	CONSTRAINT "trailers_year" CHECK ("trailers"."year" is null or "trailers"."year" between 1950 and 2100),
	CONSTRAINT "trailers_axles" CHECK ("trailers"."axles" is null or "trailers"."axles" between 1 and 6),
	CONSTRAINT "trailers_masses" CHECK (("trailers"."tare_kg" is null or "trailers"."tare_kg" between 1 and 100000) and ("trailers"."payload_kg" is null or "trailers"."payload_kg" between 1 and 200000)),
	CONSTRAINT "trailers_container_fits" CHECK ("trailers"."container_fits" <@ array['1x20', '2x20', '1x40', '1x45']::text[])
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"organisation_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"registration" text NOT NULL,
	"registration_key" text NOT NULL,
	"fleet_number" text,
	"make" text,
	"model" text,
	"year" smallint,
	"colour" text,
	"vin" text,
	"ownership" text DEFAULT 'owned' NOT NULL,
	"subcontractor_id" uuid,
	"home_depot_id" uuid,
	"payload_kg" integer,
	"notes" text,
	"availability" text DEFAULT 'available' NOT NULL,
	"import_batch_id" uuid,
	"kind" text NOT NULL,
	"gvm_kg" integer,
	"tracker_reference" text,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" uuid,
	"archive_reason" text,
	CONSTRAINT "vehicles_organisation_id_id_pk" PRIMARY KEY("organisation_id","id"),
	CONSTRAINT "vehicles_kind_valid" CHECK ("vehicles"."kind" in ('truck_tractor', 'rigid')),
	CONSTRAINT "vehicles_ownership_valid" CHECK ("vehicles"."ownership" in ('owned', 'leased', 'subcontracted')),
	CONSTRAINT "vehicles_availability_valid" CHECK ("vehicles"."availability" in ('available', 'in_maintenance', 'out_of_service')),
	CONSTRAINT "vehicles_registration_key" CHECK ("vehicles"."registration_key" ~ '^[A-Z0-9]{1,20}$'),
	CONSTRAINT "vehicles_subcontractor" CHECK (("vehicles"."ownership" = 'subcontracted') = ("vehicles"."subcontractor_id" is not null)),
	CONSTRAINT "vehicles_year" CHECK ("vehicles"."year" is null or "vehicles"."year" between 1950 and 2100),
	CONSTRAINT "vehicles_masses" CHECK (("vehicles"."gvm_kg" is null or "vehicles"."gvm_kg" between 1 and 200000) and ("vehicles"."payload_kg" is null or "vehicles"."payload_kg" between 1 and 200000))
);
--> statement-breakpoint
ALTER TABLE "organisations" ADD COLUMN "expiry_warning_days" smallint DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "asset_status_events" ADD CONSTRAINT "asset_status_events_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_status_events" ADD CONSTRAINT "asset_status_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_status_events" ADD CONSTRAINT "asset_status_events_organisation_id_vehicle_id_vehicles_organisation_id_id_fk" FOREIGN KEY ("organisation_id","vehicle_id") REFERENCES "public"."vehicles"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_status_events" ADD CONSTRAINT "asset_status_events_organisation_id_trailer_id_trailers_organisation_id_id_fk" FOREIGN KEY ("organisation_id","trailer_id") REFERENCES "public"."trailers"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_status_events" ADD CONSTRAINT "asset_status_events_organisation_id_driver_id_drivers_organisation_id_id_fk" FOREIGN KEY ("organisation_id","driver_id") REFERENCES "public"."drivers"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_types" ADD CONSTRAINT "document_types_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_types" ADD CONSTRAINT "document_types_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisation_id_document_type_id_subject_kind_document_types_organisation_id_id_applies_to_fk" FOREIGN KEY ("organisation_id","document_type_id","subject_kind") REFERENCES "public"."document_types"("organisation_id","id","applies_to") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisation_id_vehicle_id_vehicles_organisation_id_id_fk" FOREIGN KEY ("organisation_id","vehicle_id") REFERENCES "public"."vehicles"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisation_id_trailer_id_trailers_organisation_id_id_fk" FOREIGN KEY ("organisation_id","trailer_id") REFERENCES "public"."trailers"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisation_id_driver_id_drivers_organisation_id_id_fk" FOREIGN KEY ("organisation_id","driver_id") REFERENCES "public"."drivers"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisation_id_superseded_by_id_documents_organisation_id_id_fk" FOREIGN KEY ("organisation_id","superseded_by_id") REFERENCES "public"."documents"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_organisation_id_subcontractor_id_subcontractors_organisation_id_id_fk" FOREIGN KEY ("organisation_id","subcontractor_id") REFERENCES "public"."subcontractors"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_organisation_id_home_depot_id_locations_organisation_id_id_fk" FOREIGN KEY ("organisation_id","home_depot_id") REFERENCES "public"."locations"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_organisation_id_import_batch_id_import_batches_organisation_id_id_fk" FOREIGN KEY ("organisation_id","import_batch_id") REFERENCES "public"."import_batches"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_organisation_id_customer_id_customers_organisation_id_id_fk" FOREIGN KEY ("organisation_id","customer_id") REFERENCES "public"."customers"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_organisation_id_vehicle_id_vehicles_organisation_id_id_fk" FOREIGN KEY ("organisation_id","vehicle_id") REFERENCES "public"."vehicles"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_organisation_id_corrects_id_odometer_readings_organisation_id_id_fk" FOREIGN KEY ("organisation_id","corrects_id") REFERENCES "public"."odometer_readings"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractors" ADD CONSTRAINT "subcontractors_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractors" ADD CONSTRAINT "subcontractors_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trailers" ADD CONSTRAINT "trailers_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trailers" ADD CONSTRAINT "trailers_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trailers" ADD CONSTRAINT "trailers_organisation_id_subcontractor_id_subcontractors_organisation_id_id_fk" FOREIGN KEY ("organisation_id","subcontractor_id") REFERENCES "public"."subcontractors"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trailers" ADD CONSTRAINT "trailers_organisation_id_home_depot_id_locations_organisation_id_id_fk" FOREIGN KEY ("organisation_id","home_depot_id") REFERENCES "public"."locations"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trailers" ADD CONSTRAINT "trailers_organisation_id_import_batch_id_import_batches_organisation_id_id_fk" FOREIGN KEY ("organisation_id","import_batch_id") REFERENCES "public"."import_batches"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_organisation_id_subcontractor_id_subcontractors_organisation_id_id_fk" FOREIGN KEY ("organisation_id","subcontractor_id") REFERENCES "public"."subcontractors"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_organisation_id_home_depot_id_locations_organisation_id_id_fk" FOREIGN KEY ("organisation_id","home_depot_id") REFERENCES "public"."locations"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_organisation_id_import_batch_id_import_batches_organisation_id_id_fk" FOREIGN KEY ("organisation_id","import_batch_id") REFERENCES "public"."import_batches"("organisation_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asset_status_events_vehicle_idx" ON "asset_status_events" USING btree ("organisation_id","vehicle_id","event_time");--> statement-breakpoint
CREATE INDEX "asset_status_events_trailer_idx" ON "asset_status_events" USING btree ("organisation_id","trailer_id","event_time");--> statement-breakpoint
CREATE INDEX "asset_status_events_driver_idx" ON "asset_status_events" USING btree ("organisation_id","driver_id","event_time");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_org_name" ON "customers" USING btree ("organisation_id",lower("name")) WHERE "customers"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "customers_org_account_code" ON "customers" USING btree ("organisation_id",lower("account_code")) WHERE "customers"."archived_at" is null and "customers"."account_code" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "document_types_org_name" ON "document_types" USING btree ("organisation_id","applies_to",lower("name")) WHERE "document_types"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "documents_org_expires_idx" ON "documents" USING btree ("organisation_id","expires_on");--> statement-breakpoint
CREATE INDEX "documents_org_vehicle_idx" ON "documents" USING btree ("organisation_id","vehicle_id");--> statement-breakpoint
CREATE INDEX "documents_org_trailer_idx" ON "documents" USING btree ("organisation_id","trailer_id");--> statement-breakpoint
CREATE INDEX "documents_org_driver_idx" ON "documents" USING btree ("organisation_id","driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "drivers_org_code" ON "drivers" USING btree ("organisation_id","driver_code") WHERE "drivers"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "locations_org_kind_name" ON "locations" USING btree ("organisation_id","kind",lower("name")) WHERE "locations"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "locations_org_customer_idx" ON "locations" USING btree ("organisation_id","customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "odometer_readings_corrects_once" ON "odometer_readings" USING btree ("organisation_id","corrects_id") WHERE "odometer_readings"."corrects_id" is not null;--> statement-breakpoint
CREATE INDEX "odometer_readings_vehicle_idx" ON "odometer_readings" USING btree ("organisation_id","vehicle_id","read_at");--> statement-breakpoint
CREATE UNIQUE INDEX "subcontractors_org_name" ON "subcontractors" USING btree ("organisation_id",lower("name")) WHERE "subcontractors"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "trailers_org_registration" ON "trailers" USING btree ("organisation_id","registration_key") WHERE "trailers"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "trailers_org_fleet_number" ON "trailers" USING btree ("organisation_id",lower("fleet_number")) WHERE "trailers"."archived_at" is null and "trailers"."fleet_number" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_org_registration" ON "vehicles" USING btree ("organisation_id","registration_key") WHERE "vehicles"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_org_fleet_number" ON "vehicles" USING btree ("organisation_id",lower("fleet_number")) WHERE "vehicles"."archived_at" is null and "vehicles"."fleet_number" is not null;--> statement-breakpoint
ALTER TABLE "organisations" ADD CONSTRAINT "organisations_expiry_warning_days" CHECK ("organisations"."expiry_warning_days" between 1 and 180);--> statement-breakpoint

-- ===== Row-level security and history rules (ADR 0002, M2 plan). Hand-written; keep in this migration. =====
ALTER TABLE subcontractors ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE subcontractors FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON subcontractors
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE customers FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON customers
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE locations FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON locations
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE import_batches ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE import_batches FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON import_batches
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE vehicles FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON vehicles
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE trailers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE trailers FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON trailers
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE drivers FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON drivers
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE document_types ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE document_types FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON document_types
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE documents FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON documents
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE odometer_readings ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE odometer_readings FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON odometer_readings
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
ALTER TABLE asset_status_events ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE asset_status_events FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant ON asset_status_events
  USING (organisation_id = app.current_org_id()) WITH CHECK (organisation_id = app.current_org_id());
--> statement-breakpoint
-- Nothing in master data is deleted: records are archived (rule: history is kept).
REVOKE DELETE, TRUNCATE ON subcontractors, customers, locations, import_batches, vehicles, trailers, drivers, document_types, documents, odometer_readings, asset_status_events FROM app_rw, app_worker;
--> statement-breakpoint
-- Append-only history: no UPDATE either, and a statement-level trigger stops anyone else (as audit_events).
REVOKE UPDATE ON import_batches, odometer_readings, asset_status_events FROM app_rw, app_worker;
--> statement-breakpoint
CREATE TRIGGER import_batches_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON import_batches
  FOR EACH STATEMENT EXECUTE FUNCTION app.forbid_change();
--> statement-breakpoint
CREATE TRIGGER odometer_readings_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON odometer_readings
  FOR EACH STATEMENT EXECUTE FUNCTION app.forbid_change();
--> statement-breakpoint
CREATE TRIGGER asset_status_events_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON asset_status_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.forbid_change();
