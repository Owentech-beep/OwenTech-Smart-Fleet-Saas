-- M0 foundations. Runs as migrator, which owns every schema object.
-- The roles app_rw and app_worker are created by provisioning (tools/db), not here.

-- Tenant context helpers. withTenant() sets app.org_id and app.user_id with set_config(..., true),
-- which lasts for one transaction only. When nothing is set these return NULL, so a policy that
-- compares organisation_id with app.current_org_id() matches no rows: the database fails closed.
CREATE SCHEMA app;
--> statement-breakpoint
CREATE FUNCTION app.current_org_id() RETURNS uuid
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.org_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE FUNCTION app.current_user_id() RETURNS uuid
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
--> statement-breakpoint
REVOKE ALL ON SCHEMA app FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO app_rw, app_worker;
--> statement-breakpoint
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO app_rw, app_worker;
--> statement-breakpoint

-- The app roles read and write rows in tables that migrator creates later, but never own them
-- and never create schema objects. Append-only tables (events, audit) revoke UPDATE and DELETE
-- in their own migrations.
GRANT USAGE ON SCHEMA public TO app_rw, app_worker;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw, app_worker;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_rw, app_worker;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO app_rw, app_worker;
