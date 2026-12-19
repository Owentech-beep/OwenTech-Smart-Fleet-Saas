# ADR 0004. Billing engine and payment provider

**Status:** Accepted by Owen, 19 Dec 2026 (Q4, Q8). Confirm Paystack's fees directly before M10.

## Decision

- **SmartFleet owns the billing engine:** plan catalogue and versions, subscriptions, proration rules, invoices, grace periods and dunning. The payment provider only stores cards and charges them when our engine asks.
- **Provider for the pilot: Paystack**, charging saved cards on our schedule, plus manual EFT against an invoice. PayFast is the fallback. Stripe lists South Africa as an "extended network" market pointing to Paystack. Yoco has no documented recurring-card feature. Paystack's local card fee of 2.9% + R1 (ex VAT) came from a search result and must be confirmed with Paystack directly. Sources: Review 02 §4.5.
- **Subscription state is separate from payment state.** Payment failures move the subscription through `Past due → Suspended → Expired` under the grace policy; they never delete data.
- **Webhooks:** verify the signature, store the raw event, deduplicate by event ID, then re-fetch the transaction from the provider before changing anything.
- **Invoices are immutable.** Corrections are credit notes.
- **Money** is integer cents. VAT, once confirmed (Q9), is calculated once per invoice with half-up rounding.
- **Plan versions** have effective dates. Existing subscriptions stay on their version until they change plan or OwenTech issues a notice.

## Proposed grace policy (Q8)

| Day after a failed payment | State | Access |
|---|---|---|
| 0 | Past due | Full. Retries on days 1, 3 and 6 |
| 7 | Past due | Full. Final notice |
| 14 | Suspended | Read-only. Drivers can finish dispatched trips and submit POD for 72 hours |
| 44 | Expired | Owner can sign in to export data and pay |
| 134 | Data deleted after notices | Only under the published retention policy, never for non-payment alone without notice |

## Consequences

- Billing tests cover every state transition, webhook replay and plan-version change (`/test-billing`).
- Card data never touches SmartFleet servers.
