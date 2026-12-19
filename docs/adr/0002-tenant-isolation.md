# ADR 0002. Tenant isolation

**Status:** Accepted, 19 Dec 2026. Full design and test list: [Review 02 §1](../planning/reviews/02-security-privacy-billing-review.md).

## Decision

1. **Shared schema.** Every tenant table has `organisation_id uuid not null`, indexed first. Foreign keys between tenant tables are composite `(organisation_id, id)`.
2. **Forced row-level security** on every tenant table: `USING` and `WITH CHECK` on `organisation_id = current_setting('app.org_id', true)::uuid`.
3. **Database roles:** `migrator` owns the schema and runs migrations only. The app connects as `app_rw` and the worker as `app_worker`; neither owns tables or has `BYPASSRLS`.
4. **Tenant context per transaction:** `select set_config('app.org_id', $1, true)`, transaction-local so it can't leak through pooled connections. Missing context matches no rows.
5. **App layer:** data functions require a `ctx` with organisation, user, permissions and scope. Organisation ID comes from the session, never from the URL or body. Resources from another tenant return 404.
6. **Jobs** carry one organisation each. Cross-tenant sweeps enqueue one job per organisation.
7. **Support access** only through a time-limited (at most 4 hours), read-only-by-default, audited grant that the customer can see.
8. **Files** in a private bucket, served by signed URLs of 5 minutes or less after a permission check on the parent record.
9. **Customer viewers and share links** get a whitelisted view model with no driver contact details, location history or costs.

## Consequences

- The 15 isolation tests in Review 02 §1.3 block CI from M0 onward, starting with the RLS meta-test and the pool-leak test.
- Every migration that adds a tenant table must add its policy in the same migration. A hook reminds the agent, and the meta-test enforces it.
- Platform reporting for OwenTech (revenue, AI spend) reads billing and usage tables or aggregate views only, never operational tables.
