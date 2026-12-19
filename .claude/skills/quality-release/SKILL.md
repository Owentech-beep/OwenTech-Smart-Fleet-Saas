---
name: quality-release
description: SmartFleet testing and release practice - test pyramid, real-Postgres tests on Windows without Docker, tenant-isolation suite, Playwright workflows, migration checks, edge cases (timezone, ZAR rounding, plan boundaries, offline duplicates), and release readiness. Use when writing tests, closing a milestone, changing migrations, or preparing a deploy.
---

# Quality and release

Acceptance criteria per milestone and the edge-case list: Review 03 §5. Definition of done: PRD §21 (summarised in `docs/planning/02-backlog-and-milestones.md`).

## Test layers

| Layer | Tool | What |
|---|---|---|
| Unit | Vitest | Pure domain code: status machines, KPI formulas, entitlement checks, metering, money, ISO 6346 |
| Integration | Vitest + embedded Postgres (local) / Postgres service (CI) | Data layer with RLS on, migrations, jobs, webhooks |
| Isolation | Vitest, `tests/isolation` | The 15 tenant tests from Review 02 §1.3. CI-blocking from M0 |
| End to end | Playwright | Dispatch, driver offline POD, billing upgrade, on desktop and a 360 px phone viewport |

Never mock Postgres for anything involving RLS, transactions or constraints.

## Edge cases that always need a test

- Times across midnight SAST and month ends; stored UTC, displayed `Africa/Johannesburg`
- ZAR cents rounding and VAT once per invoice
- Plan limit exactly at, one under and one over the boundary, via direct API call
- The same offline submission sent twice; outbox replayed out of order
- Two dispatchers assigning the same truck at the same moment
- Reading exactly at the freshness boundary
- A Company A user requesting Company B's ID, file, export, search result and AI context

## Migrations

One agent writes migrations at a time. Each migration: forward-only, reviewed by the lead agent, RLS policies included for new tenant tables, tested on a copy of realistic data, with a written rollback or forward-fix plan.

## Release readiness

Run `/release-check`. A release needs: green CI including isolation and billing suites, migrations applied to staging, environment variables documented with placeholders only, backups verified and a restore tested in the last 30 days, error tracking and alerts live, and a rollback plan written down.
