---
name: review-ai-costs
description: Review SmartFleet AI usage and cost controls - routing, metering accuracy, caps, retries, idempotency and data safety - for a change or for the live ledger.
argument-hint: "[path, or 'ledger' to review recorded usage]"
disable-model-invocation: true
---

Review AI cost controls: **$ARGUMENTS**

Load the `ai-cost-routing` skill.

**For a code change**, check pass/fail with file:line:

1. Model choice follows routing rules; no Opus on standard plans; Haiku prompts capped below the long-context threshold.
2. Hold before the call, settle after, atomic; refusal when the allowance is exhausted.
3. Idempotency key per operation; bounded retries; per-operation and daily caps.
4. Every request row stores the fields listed in the skill; integer arithmetic; one ceiling per request.
5. The four worked examples in Review 03 §4.5 pass as unit tests.
6. No AI calls in hot paths (GPS pings, readings, page loads, status changes).
7. Tenant-scoped context, minimal personal data, keys server-side only.
8. Outage shows "unavailable"; non-AI features unaffected at 100% allowance.

**For `ledger`**: summarise spend by model, operation type and organisation for the current period; compare to allowances and the global budget; list abnormal spikes, failed-request cost and retry rates; and compare against the provider's usage and cost report if access exists. Never show one tenant's prompts to anyone outside that tenant.

If model prices changed, re-verify them on the official pricing page and record the date before updating the price table.
