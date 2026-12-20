# 03. Domain model, status machines and permissions

This refines PRD §10 using Review 01. It is a domain model, not a database schema: table design happens in each milestone's `/plan-feature` step.

## Rules that apply to every entity

- Every company-owned row carries `organisation_id`. Foreign keys between tenant tables are composite, `(organisation_id, id)`, so a record can never point at another tenant's record.
- Nothing operational is hard-deleted. Records are archived; events are append-only and corrections are new events.
- Every event stores: source type (web, driver app, import, integration, system), source ID, actor or device, event time, received time, idempotency key, validation status.
- Timestamps are stored in UTC and shown in the organisation's timezone (default `Africa/Johannesburg`).
- Money is integer cents in ZAR. Mass is kilograms. Distance is kilometres.
- Sample data rows carry `is_sample = true` and every screen showing them shows a sample banner.

## Entities

| Entity | Key relationships | Phase |
|---|---|---|
| Organisation | Root of the tenant | MVP |
| User, Membership | A user can belong to several organisations; membership holds the role and, for customer viewers, the customer link | MVP |
| Role, Permission | Roles are bundles of permission strings; the 9 system roles are templates; custom roles on Professional and above | MVP |
| Location | Typed: depot, terminal, empty depot, customer site, border post, weighbridge. Holds address, province, optional coordinates | MVP |
| Customer, Subcontractor | Customer has many sites (Locations) | MVP |
| Driver | Optional link to a User (drivers can exist without a login); credentials with expiry (licence, PrDP) | MVP |
| Vehicle | Power unit or rigid. Home depot. Ownership: owned, leased, subcontracted | MVP |
| Trailer | First-class asset: tri-axle, skeletal 20/40, interlink, superlink, tautliner, reefer | MVP |
| Container | Per-tenant record keyed by ISO 6346 number; the haulier holds custody, not ownership | MVP |
| **Order** (shown to users as "Shipment") | Customer, PO, booking reference, bill of lading, direction (import, export, domestic, cross-border) | MVP |
| **Order unit** | One container or cargo line on an order. Seal, mass, free-time deadline, return depot | MVP |
| **Leg** | One move of one unit from A to B. An import unit typically has terminal → customer → empty depot | MVP |
| Hold | Release or readiness condition on a unit (customs, line release, appointment). Dispatch warns while open | MVP (manual) |
| **Trip** | One driver, one combination snapshot (power unit plus 0 to 2 trailers), ordered stops | MVP |
| **Stop** | Picks up or drops 0 or more legs. Arrived, service start, service end, departed | MVP |
| Event | Append-only status, location and interchange events with provenance | MVP |
| Reading | Temperature or humidity on a container or trailer. Source: manual or sensor | Manual MVP, sensor Phase 2 |
| Inspection template | Versioned checklist per asset type | MVP |
| Inspection | Immutable after submission; corrected by amendment | MVP |
| Defect | Own lifecycle; carried forward to the next inspection | MVP |
| Work order, Maintenance schedule | Service history and reminders by date or odometer | MVP |
| POD | Per drop at a stop; covers one or more legs | MVP |
| Document | Polymorphic attachment with type and expiry | MVP |
| Fuel transaction, Expense | Linked to vehicle, trip and driver where known | MVP |
| Alert | Severity, source, deduplication key, acknowledgement, resolution | MVP |
| Audit event | Who did what to which record, including support access | MVP |
| Plan, Plan version, Subscription, Usage counter, Invoice, Payment event | See document 04 | MVP |
| AI request, Credit ledger entry, Model price, FX snapshot | See document 04 | MVP (M11) |
| Integration connection, Sensor device, Sync log | Provider-agnostic | Phase 2 |

The PRD's Assignment entity is folded into Trip, with assignment history kept as events. Flatcar and rail assets are dropped from the MVP.

## Status machines

Each status lives in one dimension. Every transition writes an event. Statuses marked *derived* are calculated, never set by hand.

**Order (derived from its legs):** `Draft → Confirmed → In progress → Delivered → Completed → Closed`, with `On hold` and `Cancelled` as side states. "Partially delivered" is displayed when some legs are done. Completed means PODs are verified and empty returns are done. Dispatchers and operations managers set Confirmed, On hold, Cancelled and Closed.

**Leg:**

| From | To | Who |
|---|---|---|
| Planned | Assigned (added to a trip), or back to Planned | Dispatcher |
| Assigned | Collected | Driver, or dispatcher on the driver's behalf (flagged) |
| Collected | Delivered | Driver, or dispatcher on behalf |
| Collected | Failed (reason: closed, refused, no access, documents) | Driver or dispatcher |
| Failed | Planned (re-delivery; the failed attempt is kept) | Dispatcher |
| Collected | Returned (brought back to depot) | Driver or dispatcher |
| Any undelivered | Cancelled (reason required) | Dispatcher or operations manager |

A short or damaged delivery is Delivered with an exception, the quantity delivered and photos.

**Trip:** `Planned → Dispatched → In progress → Completed → Closed`, plus `Cancelled` (before starting) and `Aborted` (breakdown: unfinished legs return to Planned for a recovery trip). Driver acknowledgement is a flag. Closing checks kilometres and expenses, then locks the trip except for audited corrections.

**Stop:** `Pending → Arrived → Departed`, or `Skipped`, or `Failed`.

**Vehicle and trailer:**
- Availability (set): `Available`, `In maintenance`, `Out of service`, `Archived`. A critical defect can set Out of service if the company's policy says so.
- Activity (*derived* from trips): `Idle`, `Assigned`, `On trip`.

**Container:**
- Load: `Empty`, `Full`, `Unknown`
- Custody: `Not in custody`, `At terminal`, `On vehicle`, `At customer`, `At our depot`, `Returned`. Custody begins at gate-out and starts the free-time countdown.
- Condition (*derived*): see below.

**Inspection:** `Draft (offline) → Submitted → Reviewed`.

**Defect:** `Open → Acknowledged → In repair → Resolved → Verified`, plus `Deferred` (minor defects only, with a due date). Overriding a critical-defect dispatch block needs the operations manager permission and a reason.

**Subscription:** `Trialing`, `Active`, `Past due`, `Suspended`, `Cancelled`, `Expired`. Kept separate from payment state. See Review 02 §4.2.

## Container condition rule

Rule-based, never a percentage. The label is the worst factor; every factor is shown and links to its record.

| Label | Any of |
|---|---|
| Critical | Open critical defect, active temperature or humidity excursion, uncleared interchange damage |
| Attention required | Open minor or deferred defect, inspection overdue, monitored reading stale |
| Good | Inspected within policy, no open defects, readings in range or not monitored |
| Unknown | Never inspected |

## Data provenance labels

Every location and reading shows one of these, as text plus an icon plus a time, never colour alone:

| State | Meaning |
|---|---|
| Live | From a validated integration, within its freshness window |
| Manual | Entered by a named person at a recorded time, within the freshness window |
| Stale | Last value is older than the freshness window; the value is shown muted with its age |
| Sample | Demo data. A global banner is also shown |
| No data | Nothing recorded. Shown as a dash, never as zero |

## KPI definitions

The exact formulas, edge cases and tests are in [Review 03 §6](reviews/03-qa-financial-ai-cost-review.md). Summary:

| KPI | Formula | Rules |
|---|---|---|
| On-time delivery | Legs delivered at or before the promised time ÷ legs completed with a promised time (failed deliveries count in the denominator, pending Q7) | Show n/N. Below a minimum N, show "Not enough data" |
| Vehicle availability | Vehicles available and idle ÷ active (non-archived) vehicles | Point in time; the definition is shown with the number |
| Fleet utilisation | Vehicle-days with at least one trip in progress ÷ vehicle-days available | Days in maintenance or out of service are excluded from the denominator |
| POD completeness | Delivered drops with a POD ÷ delivered drops | |
| Cost per km | Recorded costs ÷ recorded km for the same vehicle and period | Hidden, with a completeness warning, if either side is incomplete |
| Container dwell | Departure event time minus arrival event time at a location | Never estimated when either event is missing |
| Excursion duration | First out-of-range reading to first back-in-range reading | Manual and sensor readings are labelled separately |

## Permission matrix

Permission checks use permission strings such as `order.dispatch`, never role names. Deny by default. Drivers are scoped to their assignments and customer viewers to their own customer.

● full · ◐ scoped or limited · — none

| Capability | Owner | Admin | Ops mgr | Dispatcher | Fleet mgr | Driver | Finance | Customer viewer | OwenTech support |
|---|---|---|---|---|---|---|---|---|---|
| Organisation settings | ● | ◐ ¹ | — | — | — | — | — | — | ◐ grant |
| Users and roles | ● | ◐ ² | — | — | — | — | — | — | — |
| Billing: view | ● | ● | — | — | — | — | ● | — | ◐ grant |
| Billing: change plan, cancel, top-ups | ● | — ³ | — | — | — | — | — | — | — |
| Orders and trips: view | ● | ● | ● | ● | ◐ read | ◐ assigned | ◐ read | ◐ own | ◐ grant |
| Create, assign, dispatch | ● | ● | ● | ● | — | — | — | — | — |
| Override a dispatch conflict | ● | ● | ● | ◐ ⁶ | — | — | — | — | — |
| Trip events, inspections, POD | ◐ ⁴ | ◐ ⁴ | ◐ ⁴ | ◐ ⁴ | ◐ ⁴ | ◐ assigned | — | — | — |
| Vehicles, maintenance, documents | ● | ● | ● | ◐ read | ● | ◐ own vehicle | ◐ costs | — | ◐ grant |
| Drivers: name, code and status | ● | ● | ● | ● | ● | — | ● | — | ◐ grant |
| Driver personal data | ● | ● | ● | ◐ name and phone | ● | ◐ self | — | — | ◐ grant |
| Customers and their sites | ● | ● | ● | ● | ◐ read | — | ◐ read | — | ◐ grant |
| Locations (depots, terminals) | ● | ● | ● | ◐ read | ● | — | ◐ read | — | ◐ grant |
| Subcontractors | ● | ● | ● | ◐ read | ● | — | ◐ read | — | ◐ grant |
| Current location | ● | ● | ● | ● | ● | ◐ self | — | ◐ coarse ⁵ | — |
| Location history over 24 h | ● | ● | ● | ◐ active trips | ● | — | — | — | — |
| POD view and download | ● | ● | ● | ● | ◐ | ◐ own | ● | ◐ own | ◐ grant |
| Fuel and expenses | ● | ● | ◐ read | — | ● | ◐ submit own | ● | — | — |
| Reports and export | ● | ● | ● | ◐ operations | ● | — | ◐ no monitoring data | — | — |
| AI assistant | ● | ● | ● | ● | ● | — | ◐ finance data | — | — |
| Audit log | ● | ● | — | — | — | — | — | — | — |
| Organisation export and data-subject requests | ● | ◐ | — | — | — | — | — | — | — |

¹ Cannot delete the organisation or transfer ownership. ² Cannot grant or remove Owner. ³ The owner may delegate. ⁴ On a driver's behalf, flagged as proxy entry and audited. ⁵ Only if the operator enables it for that customer, and town-level only. ⁶ Overlap conflicts only; critical-defect overrides need the operations manager permission.

OwenTech support access exists only under a time-limited, read-only-by-default, audited grant (Review 02 §1.2). MFA is required for owners, admins and support. Step-up re-authentication is required for billing changes, role changes, bulk exports and granting support access.

The matrix will live in code as data, and tests are generated from it so the code and this table can't drift apart.
