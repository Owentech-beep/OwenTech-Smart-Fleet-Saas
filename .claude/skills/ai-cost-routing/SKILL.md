---
name: ai-cost-routing
description: SmartFleet AI usage rules - model selection between Haiku and Sonnet, token metering, credit ledger, FX conversion, reserve-then-settle, retries and idempotency, spend caps, and what AI may and may not do with tenant data. Use when building or changing any feature that calls a language model, or the AI cost dashboard.
---

# AI cost and model routing

Sources: `docs/planning/04-pricing-entitlements-and-ai-cost.md` and Review 03 §1 and §4 (formula, rounding, four worked examples). Re-verify model prices on the official pricing page before changing the price table, and record the date.

## Routing

- Default **Haiku 5.5** (summaries, extraction, classification). **Sonnet 5.5** only for operation types marked as needing multi-step reasoning. Never Opus on standard plans.
- Keep Haiku prompts under about 90k tokens: above 100k the whole request is billed at 5×.
- Non-interactive jobs (daily operations brief) use the Batch API (50% off).
- Cap context and `max_tokens` per operation type.

## Metering

- Price table: integer nano-USD per token, versioned with effective dates. FX snapshot: spot, floor, spread (defaults in doc 04, a private file), source and timestamp.
- `cost_µZAR = ceil(Σ tokens × rate × geo × batch × max(spot, floor) × (1 + spread) / 10^9)`; µcredits = µZAR (1 credit = R1.00).
- Record per request: org, user, operation type, model ID, all token counts, rate version, FX snapshot ID, cost, µcredits, attempt, status, trace ID.
- Round once per request (ceiling to the micro-rand). Display used credits half-up to 2 decimals and the remaining balance floored.

## Spend safety

1. Atomic **hold** of the worst-case cost before the call; refuse if unavailable. **Settle** to actual cost after.
2. One `operation_id` per user action; unique ledger key `(org_id, operation_id, attempt_no)`.
3. At most 2 retries, only on 429/5xx/overloaded, with backoff and jitter. Per-operation ceiling 5 credits; per-tenant daily caps; global caps with alerts at 50/75/90/100%.
4. Customers pay only for answers delivered. Failed attempts are OwenTech's cost and show in the admin dashboard.
5. At 100% of allowance: AI pauses, the rest of the product works. Top-ups only with the owner's explicit action.

## What AI may do

Explain or summarise verified records the current user is allowed to see, citing those records. It must not invent locations, readings, statuses or facts; must not take consequential actions without a human confirming; must not present predictions as facts. Deterministic code computes KPIs, thresholds and alerts. API keys stay on the server. No AI call per GPS ping, reading, status change or page view. On provider outage, show "unavailable", never a made-up answer.
