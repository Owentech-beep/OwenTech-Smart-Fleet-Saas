---
name: test-workflow
description: Run the SmartFleet automated and manual checks for a workflow (dispatch, driver offline POD, inspection, container monitoring, billing upgrade) and report results.
argument-hint: "<workflow, e.g. dispatch | driver-pod | inspection | container | billing | all>"
disable-model-invocation: true
---

Test workflow: **$ARGUMENTS**

1. Load `quality-release`. Find the workflow's acceptance criteria (PRD §7 workflows A–D, Review 03 §5.2, and the feature plan in `docs/planning/features/`).
2. Run type-check and lint, then the unit and integration tests for the affected modules, then the isolation suite, then the matching Playwright spec (desktop and 360 px viewport).
3. For driver workflows also run: the same submission twice; offline then reconnect; outbox replayed out of order. Confirm exactly one record each.
4. If a step can't run yet (for example the module doesn't exist), say so; don't skip silently.
5. Report a table: check, command, result (pass/fail/skipped with reason), and quote failing output. Finish with what must be fixed before the workflow counts as done.
