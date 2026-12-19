# 01. Product scope and risk assessment

## The product in one paragraph

SmartFleet is the operations workspace for South African road-freight and container-haulage operators running roughly 5 to 50 trucks. A dispatcher takes a customer order, plans the container moves, puts a truck, trailer and driver on a trip, and follows it to proof of delivery. Drivers work from a phone app that copes with weak signal. Managers see what's late, what's broken and what's due, from records rather than WhatsApp threads. OwenTech sells it as a monthly ZAR subscription with usage limits.

## What makes it different

From PRD §3.3: SmartFleet connects the vehicle and driver, the order and its moves, the container or trailer, its condition readings, and the delivery evidence in one place. Review 01 adds that this only differentiates SmartFleet if it handles **container-specific work**: holds and releases, terminal appointments, free-time deadlines, interchange (EIR) inspections and empty returns. Without them it reads as a generic fleet register. Pilot interviews must confirm which of these matter most.

## MVP scope

**In:**

- Tenant onboarding, users, roles, MFA for owners and admins, and an audit log
- Depots and locations, customers, subcontractors, vehicles, trailers, drivers, and documents with expiry dates
- Orders, order units (containers or cargo lines), legs, trips, stops and append-only events
- Dispatch with conflict checks: overlapping assignments, open critical defects, expired credentials, maintenance status. Overrides need a reason and are recorded.
- Driver phone app (PWA): my work, stop actions, pre-trip and interchange inspections, defects, per-drop POD with signature and photos, and an offline outbox that never creates duplicates
- Container records with ISO 6346 validation, load, custody and condition, and free-time deadlines
- Manual temperature and humidity readings for reefer units, with provenance, freshness windows and excursion alerts
- Overview dashboard: exception strip, KPIs that open their records, activity feed, a 3D container view and a 3D terrain map of planned routes and last known positions (D14)
- Alerts (in-app and email) with severity, deduplication and acknowledgement
- Maintenance reminders by date or odometer, work records, and fuel and expense capture
- Reports with filters and CSV export
- Shareable POD records and a customer viewer role
- Plan catalogue, entitlements enforced on the server, usage counters, subscription states, and Paystack in sandbox mode
- AI usage ledger and one AI feature behind a flag (pending Q5)
- POPIA tooling (organisation data export, data-subject request support), backups with a tested restore, monitoring, and a release checklist

**Out of the MVP** (PRD §2.3 and §15, unchanged):

- Live GPS or sensor integrations (Phase 2). The schema and provenance model are built ready for them.
- Customer portal beyond the viewer role and POD links, public tracking links, SMS and WhatsApp (Phase 2)
- Outgoing API and webhooks (Phase 2)
- Predictive ETA, route optimisation, rail and flatcars (Phase 3)
- Hardware of any kind

## Assumptions to test in Phase 0

1. Dispatchers in the segment will move off WhatsApp and Excel if order entry is faster than typing a message, with bulk paste of container numbers and saved lanes.
2. Drivers will use a PWA on entry-level Android phones if the common tasks take four taps or fewer.
3. Operators value container-specific deadlines (free time, stack close) enough to pay for them.
4. R2,499 to R10,999 a month is acceptable for 10 to 75 vehicles when tracking hardware is billed separately.
5. Managers will trust a dashboard that honestly says "no GPS connected" rather than one with an animated truck.

## Risk register

The two highest-ranked risks from each review, merged and re-ranked by the lead agent. Full lists are in each review.

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| 1 | **Cross-tenant data leak** through a missed filter, a file URL, search, export or AI context | Medium | Severe | Forced RLS on every tenant table, fail-closed context, 15 CI-blocking isolation tests, `/review-tenant-security` on every sensitive change | Lead agent |
| 2 | **Wrong data model** forces a rewrite after the pilot (shipment-centric design can't hold multi-container, multi-leg work) | High if unchanged | High | Order / unit / leg / trip model from M3 (ADR 0003) | Lead agent |
| 3 | **Drivers don't adopt the app** (shared phones, data costs, turnover, subcontractors) | High | High | Few taps, PIN login, small payloads, dispatcher can enter on a driver's behalf (flagged), no-install links for subcontractors | Product |
| 4 | **Without GPS the dashboard looks empty**, and honest "stale" labels make it worse | High | Medium | Lead with exceptions, deadlines and POD completeness. The map is secondary. Phase 2 GPS integration is chosen from pilot customers' existing providers. | Product |
| 5 | **Offline sync creates duplicate PODs or moves a status backwards** | Medium | High | Client idempotency keys with unique constraints, event-time ordering, server-side transition checks, a visible outbox | Lead agent |
| 6 | **POPIA exposure** from driver location history or cross-border hosting | Medium | High | Location only at events, role-limited access, retention periods, disclosed transfer, review by an SA privacy professional before launch | Owen |
| 7 | **Billing-unit disputes** (shipment versus container, subcontracted vehicles) | High until Q1 and Q2 are answered | Medium | Settle the definitions in the entitlement matrix before the pricing page is published | Owen |
| 8 | **Spoofed or replayed payment webhooks** change a subscription | Low | High | Signature check, event-ID deduplication, re-fetch the transaction from the provider before acting | Lead agent |
| 9 | **Unbounded AI spend** from retry loops or one heavy tenant | Low | Medium | Reserve before calling, settle after, at most 2 retries, per-operation and per-tenant caps, global budget alerts at 50/75/90/100% | Lead agent |
| 10 | **Scope creep** into Phase 2 and 3 features before the core loop works | High | Medium | Milestone exit criteria. Nothing from Phase 2 starts until M12 passes. | Owen and lead agent |
| 11 | **Hard blocks strand a truck** (plan limit, past-due, defect policy) | Medium | High | Never block in-flight work. Block only new creation, after a warning. Overrides are audited. | Lead agent |
| 12 | **Support time grows faster than revenue** (support is the largest variable cost in Review 03's model) | Medium | Medium | Track support time per tenant from day one. Self-serve onboarding and import. | Owen |

## Where the plan departs from the PRD

The PRD invites challenge, and these changes are deliberate. Each is explained in the README decision log.

1. §5.4 shipment lifecycle becomes an order roll-up of leg states (D2).
2. §5.6 container status splits into load, custody and condition (D3).
3. §5.2 vehicle Assigned and On Trip are derived from trips, not set by hand (D3).
4. §10 gains Location, Leg, Hold and trailer combinations, loses Flatcar, and folds Assignment into Trip (D2, D4).
5. §6.1 temperature and humidity panels appear only for monitored units (D5).
6. §5.11 POD is captured per drop rather than per shipment (Review 01).
