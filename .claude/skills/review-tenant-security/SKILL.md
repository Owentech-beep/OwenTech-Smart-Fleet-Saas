---
name: review-tenant-security
description: Review a SmartFleet change for cross-tenant data exposure, missing permission checks and POPIA problems.
argument-hint: "[path, branch or 'staged'; default: uncommitted changes]"
disable-model-invocation: true
---

Review for tenant isolation and privacy: **$ARGUMENTS** (default: `git diff` plus untracked files).

Load the `tenant-security` skill. For every changed file, check and report each item as pass, fail or not applicable, with file:line for failures:

1. Database access only via `src/server/data` inside `withTenant(ctx, …)`. No raw client imports elsewhere.
2. Organisation ID never read from the request. Cross-tenant IDs return 404.
3. Permission check by permission string on every server action, route handler and data function that mutates or reads sensitive data. Drivers and customer viewers scoped correctly.
4. New tenant tables: `organisation_id`, composite FKs, forced RLS and policies in the same migration.
5. Lists, search, exports and pagination cursors can't leak another tenant's rows.
6. Files: permission check before issuing a signed URL; short expiry; no public bucket.
7. Jobs: one org per job; context set per job.
8. Customer-facing or shared views: whitelisted fields only; no driver contact, location history or costs.
9. AI prompts: tenant-scoped retrieval, minimal personal data, user text treated as untrusted.
10. Audit events for sensitive reads and admin changes.
11. Tests: a matching isolation test exists or was added in `tests/isolation`.

End with a verdict (safe to merge / needs fixes), the list of fixes, and run the isolation suite if it exists, quoting its result.
