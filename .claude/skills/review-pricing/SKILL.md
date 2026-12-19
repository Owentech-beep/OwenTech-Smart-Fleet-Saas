---
name: review-pricing
description: Review a proposed SmartFleet pricing or plan change and recalculate unit economics at 1, 5, 10, 25 and 50 organisations.
argument-hint: "<the proposed change, e.g. 'Starter to R2,799'>"
disable-model-invocation: true
---

Review this pricing change: **$ARGUMENTS**

Load the `billing-entitlements` skill and read `docs/planning/04-pricing-entitlements-and-ai-cost.md`.

1. State the change precisely: which plan version, which fields, effective date.
2. Check consistency: does any limit, allowance or add-on contradict another plan or the specs? Does it reprice existing customers? (It must not, without notice.)
3. Recalculate with a short script (integer cents, no floats) the contribution table at 1, 5, 10, 25 and 50 organisations, using the assumptions in doc 04 (plan mix, stepped platform cost, support reserves, payment fees), for both the full and 40% AI-use cases. Show before and after side by side.
4. Reconcile: the unchanged 10-org baseline must still reproduce the 10-org example in the pricing spec §6.1 to §6.3 (a private, local-only file).
5. Flag what needs fresh evidence (competitor prices, provider fees, FX) and whether those sources were rechecked today.
6. Label contribution as an estimate, never profit. Recommend, and list what Owen must decide.

Don't edit plan data or docs unless Owen approves the change.
