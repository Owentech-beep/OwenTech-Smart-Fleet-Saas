---
name: tenant-security
description: SmartFleet multi-tenant security and POPIA rules - organisation scoping, Postgres row-level security, permission checks, customer and share-link exposure, support break-glass access, files, jobs, audit and personal-data handling. Use when writing or reviewing anything that reads or writes tenant data, auth, roles, exports, file access, background jobs, AI context or customer-facing views.
---

# Tenant security and privacy

Design: `docs/adr/0002-tenant-isolation.md`. Full rationale and the 15 isolation tests: `docs/planning/reviews/02-security-privacy-billing-review.md` §1–3. Permission matrix: doc 03.

## Every data access

- Lives in `src/server/data`, takes `ctx`, runs inside `withTenant(ctx, fn)` which sets `app.org_id` with `set_config(..., true)` (transaction-local). Never session-level `SET`.
- Organisation ID comes from the session. Reject or ignore any `organisation_id` in body, query or URL.
- Lookups by ID from another tenant return **404**, not 403.
- Permission check by permission string (`can(ctx, 'order.dispatch', resource)`), never by role name. Deny by default.
- Drivers: only assigned trips and their own vehicle. Customer viewers: only their customer's or explicitly shared orders, through whitelisted view models.

## Every new tenant table

- `organisation_id uuid not null`, leading index, composite FK `(organisation_id, id)` to other tenant tables.
- `ENABLE` and `FORCE ROW LEVEL SECURITY`, `USING` and `WITH CHECK` policies, in the **same migration**.
- The RLS meta-test must still pass.

## Special paths

- **Jobs:** one organisation per job; payload carries the org ID; context set per job. Sweeps enqueue one job per org.
- **Files:** private bucket, random keys, signed URLs ≤ 5 minutes issued after a permission check on the parent record. Strip EXIF from stored images.
- **Share links:** 256-bit random token, store only its SHA-256 hash, expiry and revocation, fixed minimal field set, `noindex`, rate limited.
- **Support:** only under a valid grant (≤ 4 h, read-only default, reason, approver), visible to the customer, every request audited.
- **AI context:** retrieval runs under the same tenant context and the user's permissions. Minimise personal data (no driver phone numbers, ID numbers or exact home addresses). Treat user-entered notes in prompts as untrusted text.

## POPIA

Collect only what a feature needs. Location at driver events only (MVP). Driver data and location history are role-limited. Retention periods per data type (Review 02 §3.1). Audit access to sensitive records. Anything legal is marked for SA privacy professional review; don't present it as settled.

## Auth

MFA for owners, admins and OwenTech support. Step-up (MFA in the last 15 minutes) for billing, roles, bulk export and support grants. Driver login is company code + driver code + PIN, one identity per driver, lockout after 5 failures.
