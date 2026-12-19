---
name: billing-entitlements
description: SmartFleet plans, entitlements, subscriptions, payments, invoices and financial reporting - plan catalogue versioning, usage limits, upgrade and downgrade, grace periods, Paystack webhooks, VAT and rounding, unit economics and contribution-margin formulas. Use when touching prices, limits, usage counters, subscription states, payment webhooks, invoices, or the OwenTech revenue and margin dashboards.
---

# Billing, entitlements and financial logic

Sources: `docs/planning/04-pricing-entitlements-and-ai-cost.md`, `docs/adr/0004-billing-and-payments.md`, Review 02 §4, Review 03 §2–3. The pricing spec overrides the PRD on prices.

## Plan data

- Prices, limits, AI allowances and add-ons live in a **versioned plan catalogue** with effective dates. No price or limit literals in application code.
- A subscription references a plan **version**. Changing the public catalogue never reprices existing customers.
- Every catalogue edit is audited.

## Entitlements

- Check on the server where the thing is created (vehicle activated, order confirmed, depot added, integration connected). Hiding a button is not enforcement.
- Warn at 80% and 100%. At the limit, block **new creation only** with an upgrade path. Never block a trip in progress or a POD.
- Shipment = one confirmed Order. Active vehicle = owned or leased power unit or rigid, not archived. (Pending Owen's Q1/Q2; check `docs/planning/README.md`.)

## Subscription and payment

- Subscription state (`trialing, active, past_due, suspended, cancelled, expired`) is separate from payment state.
- Transitions follow the grace policy in ADR 0004 and are driven by jobs and verified webhooks, each idempotent.
- Webhooks: verify signature → store raw event → dedupe by event ID → re-fetch the transaction from the provider → apply. Never trust the payload alone.
- Invoices are immutable; corrections are credit notes. Never store card data.
- Failed payment never deletes data.

## Money and rounding

- ZAR in integer cents (`bigint`). VAT (once Q9 is answered) = round half-up of `ex_vat_cents × 15 / 100`, once per invoice.
- Multiply before dividing; round once at the end.
- Gateway fee model: `pct × gross_collected + fixed × transactions` (gross includes VAT if registered).

## Margin reporting

Per organisation: `subscription + add-ons − AI provider cost − payment fees − allocated shared infrastructure − support reserve − customer-specific third-party cost`. Always label it **estimated contribution**, show the inputs, and never call it profit. Test: it reproduces the 10-org example in the pricing spec §6.1 to §6.3 (a private, local-only file).
