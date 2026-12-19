---
name: release-check
description: Pre-release commercial, security and operational readiness check for a SmartFleet deploy - migrations, configuration, tests, isolation, billing, monitoring and rollback.
argument-hint: "[staging | production]"
disable-model-invocation: true
---

Release readiness for: **$ARGUMENTS** (default staging)

Load `quality-release`. Check each item and report pass/fail/not applicable with evidence (command output, link or file). A single fail means not ready.

**Code and tests**
1. CI green on the release commit: lint, type-check, unit, integration, isolation suite, end to end.
2. `/test-billing` passed on this commit if billing, entitlements or metering changed since the last release.
3. `/review-tenant-security` run on the diff since the last release.

**Data**
4. Migrations applied cleanly to staging from the previous release's schema; RLS meta-test passes there.
5. Backup taken immediately before deploy; a restore was tested in the last 30 days.

**Configuration**
6. Every required environment variable is documented in `.env.example` with a placeholder and set in the host. No secrets in the repo (run the secret scan).
7. Payment provider in the intended mode (sandbox on staging, live only with Owen's approval). AI global budget and per-tenant caps set.

**Operations**
8. Error tracking, uptime check and alert routing work (trigger a test alert).
9. Rollback plan written: previous build to redeploy, and forward-fix for any irreversible migration.
10. Changelog and customer-facing notes ready; pricing or terms changes reviewed by Owen.

Finish with: ready or not ready, the blocking items, and who must act.
