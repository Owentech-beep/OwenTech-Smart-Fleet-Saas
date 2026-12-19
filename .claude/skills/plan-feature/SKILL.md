---
name: plan-feature
description: Turn a SmartFleet feature or milestone request into scope, acceptance criteria, dependencies, risks and a test plan before any code is written.
argument-hint: "<feature or milestone, e.g. M3 dispatch>"
disable-model-invocation: true
---

Plan this SmartFleet feature: **$ARGUMENTS**

1. Read `CLAUDE.md`, `docs/planning/README.md` (open questions) and the milestone in `docs/planning/02-backlog-and-milestones.md`. Load the relevant skills (`smartfleet-domain`, `tenant-security`, `billing-entitlements`, `ai-cost-routing`, `logistics-integrations`).
2. Check the request against the MVP boundary. If it belongs to Phase 2 or 3, say so and stop.
3. Write `docs/planning/features/<milestone>-<slug>.md` with:
   - **User stories** by role, in plain operational language.
   - **Acceptance criteria** as Given/When/Then. Reuse Review 03 §5.2 for this milestone and add what's missing.
   - **Data changes:** tables, columns, events, RLS policies, migration order.
   - **Permissions:** which permission strings, checked where. Update doc 03's matrix if it changes.
   - **States:** loading, empty, error, offline, permission denied.
   - **Entitlements and billing impact**, if any.
   - **Risks and open questions.** Anything that needs Owen goes in a clearly marked list.
   - **Test plan:** unit, integration (real Postgres), isolation tests touched, end to end.
   - **Work split:** if parallel agents are worth it, at most 3 with non-overlapping files, and which one owns migrations.
4. Show Owen a short summary and the open questions. Do not start building until the plan is accepted.
