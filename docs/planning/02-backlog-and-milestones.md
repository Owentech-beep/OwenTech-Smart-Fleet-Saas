# 02. MVP backlog and milestones

Ordered by dependency first, then business value. Each milestone ends with a working, tested slice. Acceptance criteria are written as Given/When/Then in [Review 03 §5.2](reviews/03-qa-financial-ai-cost-review.md). The exit criteria below are the short version the lead agent checks before closing a milestone.

**Rules for every milestone** (PRD §21 definition of done):

- User story and acceptance criteria written before code (`/plan-feature`)
- Tenant scoping and permissions reviewed (`/review-tenant-security`)
- Loading, empty, error, offline and permission-denied states handled
- Tests pass: unit, integration against a real Postgres, and the tenant-isolation suite
- Docs and `CLAUDE.md` updated, with no secrets and no unlabelled sample data

## Milestones

### M0. Foundations

Scaffold the Next.js and TypeScript app and the worker entry point. Set up lint, format and type-check. Add embedded Postgres for local development and tests (no Docker needed), Drizzle with migrations, and the three database roles (`migrator`, `app_rw`, `app_worker`). Build the RLS harness: `withTenant(ctx, fn)` opens a transaction and sets `app.org_id`. Set up CI on GitHub Actions with a Postgres service, and the empty tenant-isolation test suite with its RLS meta-test.

**Exit:** `npm test` runs against a real Postgres. The meta-test fails when a table with `organisation_id` lacks forced RLS. CI is green.

### M1. Tenancy, authentication, roles and audit

Organisation sign-up, invitations, memberships, permission bundles for the 9 roles, MFA (TOTP) for owners and admins, step-up re-authentication, sessions, and an append-only audit log.

**Exit:** a new company can sign up and invite users. A user from Company A gets 404 on every Company B identifier. Role checks are enforced in the server data layer, not only in the UI.

### M2. Master data

Locations (depot, terminal, empty depot, customer site, with an editable starter list of SA terminals), customers, subcontractors, vehicles, trailers and drivers. Includes documents and credentials with expiry dates, odometer history, archive (never hard delete), CSV import for vehicles and drivers, and ISO 6346 validation.

**Exit:** an authorised user can create, edit and archive vehicles and drivers. Imports report row-level errors. Expiring documents appear in a list.

### M3. Orders, legs, trips and dispatch

Orders with units, legs generated from the order type (import, export, domestic), trips and stops, the append-only event log, and the dispatch screen with conflict checks (overlap, critical defect, expired credential, maintenance, equipment fit) and audited overrides. Order status is rolled up from legs.

**Exit:** a dispatcher can create an order, build a trip, assign a combination and driver, and dispatch. Conflicts are blocked or overridden with a reason. Every status change records actor, source, event time and received time.

### M4. Driver app

PIN sign-in, My work, trip and stop screens, pre-trip and interchange inspections from versioned templates, defects with their own lifecycle, per-drop POD with signature and photos, the offline outbox with idempotency keys, and dispatcher entry on a driver's behalf (flagged).

**Exit:** the tap counts in Review 01 §4.3 are met on a 360 px screen. Submitting the same POD twice, or replaying the outbox after reconnecting, creates exactly one record. A critical defect raises an alert and applies the company's dispatch policy.

### M5. Containers and readings

Container master records, load, custody and condition fields, holds and free-time deadlines, the 3D container view (with the 2D drawing as fallback), manual readings with freshness windows, and excursion detection with start time and duration.

**Exit:** a manual reading always shows "manual", who entered it and when. A reading older than the freshness window shows "stale". An out-of-range reading raises one alert, not one per refresh. No screen can show a reading that wasn't recorded.

### M6. Overview dashboard and alerts

Exception strip, KPI tiles that open the filtered records behind them, activity feed, the 3D terrain map (planned route, stops, last known vehicle positions) with a 2D stop list as fallback, the alert engine with deduplication keys and acknowledgement, and email notifications.

**Exit:** every KPI matches a SQL query in its test. Each KPI shows its definition. The dashboard works with the map provider disabled and with WebGL unavailable. The map never shows a position that wasn't recorded. On a mid-range Android phone the overview is usable within 3 seconds, before the 3D finishes loading.

### M7. Maintenance, documents and costs

Service schedules by date and odometer, work records, downtime, fuel transactions and other expenses with receipt uploads.

**Exit:** cost per kilometre is shown only when both cost and distance data are complete for the period. Otherwise a data-completeness warning is shown.

### M8. Reports and exports

The eight PRD §5.13 reports with date and depot filters and CSV export. Finance exports leave out driver-monitoring columns.

**Exit:** the report figures match the dashboard figures for the same period. Exports are tenant-scoped and audited.

### M9. Customer access and POD sharing

Customer viewer role, shareable POD records via signed links that expire and can be revoked, and data minimisation in customer-facing views.

**Exit:** a customer viewer sees only their own or explicitly shared orders. No customer view shows driver phone numbers, location history or costs.

### M10. Billing and entitlements

Versioned plan catalogue with effective dates, server-side entitlement checks (vehicles, shipments, depots, integrations), usage counters, the subscription state machine, grace-period jobs, Paystack sandbox with signed and idempotent webhooks, immutable invoices, and the OwenTech platform console: companies and their subscriptions, failed payments and webhooks, failed background jobs and recent errors, alongside the revenue view (Owen, 20 Dec 2026).

**Exit:** each plan can be subscribed to in sandbox mode. Limits hold against direct API calls. A catalogue price change does not reprice existing customers. A failed payment follows the approved grace policy and deletes nothing. Depends on Q1, Q2, Q4, Q8 and Q9.

### M11. AI metering and the first AI feature

Model price table and FX snapshots, the reserve-then-settle credit ledger, per-tenant and global caps, the AI cost dashboard, and the daily operations brief (Haiku, batch where possible). The brief cites the records it summarises. Ships behind a feature flag.

**Exit:** Review 03's four worked examples reproduce exactly in tests. A retried request is never charged twice. At 100% of the allowance AI pauses and everything else still works. Depends on Q5 and Q6.

### M12. Release hardening and pilot readiness

Full security review (including per-IP rate limiting on sign-in and an external review of the M1 auth code), POPIA tooling (organisation export, data-subject request workflow, retention jobs), backups with a tested restore, error tracking, a load test on realistic volumes, `/release-check`, the onboarding guide and the administrator guide.

**Exit:** every PRD §20 acceptance criterion is demonstrated and recorded.

### Operations alerting (Owen, 20 Dec 2026; runs alongside the milestones)

Owen must hear about a breakdown by email before customers who pay for the service do. Alerts go through **n8n**.

- **The app emits alert events; n8n delivers them.** The app posts a signed (HMAC) event to an n8n webhook: kind, severity, time, environment, a short message and record IDs. Never names, phone numbers, locations or other personal data, and never another tenant's details. n8n emails Owen and keeps its own run history.
- **Watchdog from outside.** n8n checks a `/api/health` endpoint (database reachable, worker heartbeat recent) every few minutes and emails if it fails twice in a row. So n8n must not run on the same host as the app, or an outage silences its own alarm.
- **What raises an alert:** health check failing, the worker or a scheduled job failing or overdue, payment webhooks failing or rejected (M10), the migration or RLS check failing on deploy, error spikes from error tracking, and the AI budget reaching its cap (M11). Alerts are deduplicated so one fault sends one email, plus a "resolved" email.
- **When:** the health endpoint, the signed alert hook and the watchdog go live with the first hosted deploy, before any company uses SmartFleet. Payment and AI alerts arrive with M10 and M11. Not left until M12.
- **Needs Owen's approval first** (rule 9): where n8n runs and the email account it sends from (Q12).

## Dependency map

```
M0 ─ M1 ─ M2 ─┬─ M3 ─ M4 ─┐
              ├─ M5 ──────┼─ M6 ─ M8 ─ M12
              └─ M7 ──────┘
M1 ─ M9 (after M4)      M1 ─ M10 ─ M11
```

## Parallel work plan

At most three implementation subagents at a time (PRD §18.6). The lead agent owns migrations and shared files, and merges the work.

| Window | Agent A | Agent B | Agent C |
|---|---|---|---|
| After M2 | M3 orders and dispatch (owns the orders and trips schema) | M5 containers and readings (owns the containers schema) | M7 maintenance and costs |
| After M4 | M6 dashboard and alerts | M9 customer access | M10 billing (owns the billing schema) |

Migrations are written by one agent at a time and reviewed by the lead agent before merging. No two agents edit the same core file at once.

## Backlog beyond the MVP

**Phase 2:**

- One or two GPS or telematics integrations, chosen from what pilot customers already use
- Sensor integration, after hardware and API validation
- Public tracking links
- SMS and WhatsApp alerts
- Outgoing API and webhooks
- Container dwell-time analytics
- Dispatch timeline board with drag and drop

**Phase 3:**

- Delay prediction
- Anomaly detection
- AI recommendations with citations
- Photorealistic 3D models from a 3D artist (glTF) to replace the procedural ones
