---
name: test-billing
description: Test SmartFleet payment webhooks, subscription transitions, entitlement boundaries and credit metering in sandbox mode.
disable-model-invocation: true
---

Test billing, entitlements and metering.

Load `billing-entitlements` and `ai-cost-routing`. Use payment-provider **sandbox credentials only**; refuse to run against live keys.

Run and report each:

1. Subscribe to every plan in sandbox; check entitlements match the plan version.
2. Upgrade, downgrade (including over-limit downgrade), cancel, renew.
3. Failed payment through the full grace policy timeline (use a clock override), confirming no data is deleted and in-flight trips and POD keep working when suspended.
4. Webhooks: valid, bad signature, replayed event, out-of-order events, provider says success but re-fetch says failed.
5. Limits at, one below and one above each boundary via direct API calls.
6. Catalogue price change leaves existing subscriptions on their version.
7. Invoices: immutable, VAT rounding (once Q9 is settled), credit note path.
8. Metering: Review 03 §4.5 worked examples, retry without double charge, allowance exhaustion, concurrent requests against the last credits.
9. The 10-org reconciliation: reproduce the 10-org example in the pricing spec §6.1 to §6.3 (a private, local-only file). Keep the expected figures in a git-ignored fixture, not in the public repository.

Report a pass/fail table with commands and quoted failures.
