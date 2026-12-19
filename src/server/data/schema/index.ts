// Drizzle table definitions. M1 adds the first tenant tables (organisations, users, memberships).
//
// Every tenant table: `organisation_id uuid not null` first in its indexes, composite foreign keys
// on (organisation_id, id), and in the same migration ENABLE + FORCE ROW LEVEL SECURITY with a
// policy on `organisation_id = app.current_org_id()`. The RLS meta-test fails the build otherwise.
export {};
