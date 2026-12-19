---
name: build-module
description: Implement one approved SmartFleet module or milestone in small, tested steps, then update docs and tests.
argument-hint: "<approved plan file or milestone>"
disable-model-invocation: true
---

Build: **$ARGUMENTS**

1. Open the approved plan in `docs/planning/features/`. If none exists or it isn't approved, run the `/plan-feature` steps first and stop for approval.
2. Break the work into steps that each end in passing tests. Typical order: migration with RLS → data layer functions with `ctx` → domain logic (pure, unit-tested) → server actions/routes with permission checks → UI with all states → end-to-end test.
3. After each step: run type-check, lint and the tests touched. Fix before moving on.
4. If you use subagents: at most 3, separate modules, no shared core files. Only you (the lead) edit migrations and shared config, or one named agent at a time. Review and merge their work yourself.
5. When the module is complete:
   - Run the full test suite, including `tests/isolation`.
   - Run the `/review-tenant-security` checklist on the diff.
   - Run `/test-billing` if billing, entitlements or metering changed.
   - Update `docs/planning/03` (model, KPIs, permissions) and `CLAUDE.md` if anything there changed. Remove anything now outdated.
6. Report to Owen: what was built, test results with counts, anything skipped and why, and the next step. Don't claim anything you didn't run.
