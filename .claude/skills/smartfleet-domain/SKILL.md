---
name: smartfleet-domain
description: SmartFleet logistics domain rules - orders, units, legs, trips, stops, containers, inspections, defects, POD, status machines, provenance labels and KPI formulas. Use when designing or changing any operational feature, schema, status transition, dashboard metric or report in SmartFleet.
---

# SmartFleet domain

Source of truth: `docs/planning/03-domain-model-and-permissions.md` and `docs/adr/0003-order-leg-trip-model.md`. Read the relevant section before changing behaviour; this skill is the checklist.

## Model in one breath

Order (shown as "Shipment") → order units (container or cargo line) → legs (one move A→B) → run on a trip (one driver, one combination of truck-tractor + 0–2 trailers) → ordered stops. POD is per drop at a stop. Containers are custody records keyed by ISO 6346 number, not owned assets.

## Before changing a status or transition

1. Find the machine in doc 03. If the status is **derived** (order, vehicle activity, container condition), change the derivation, never add a setter.
2. Every transition writes an event: `source_type`, `source_id`, `actor_or_device`, `event_time`, `received_time`, `idempotency_key`, `validation_status`.
3. Validate the transition on the server. Out-of-order offline events are stored and ordered by event time; they never move a status backwards without a rule that says so.
4. Corrections are new events or amendments. Never update or delete an event row.

## Before adding a dashboard number or report

1. Use a formula from doc 03 "KPI definitions" or add one there first, with edge cases.
2. Show n/N and the period. Below the minimum N, show "Not enough data".
3. The tile must open the exact records behind the number.
4. Write a test that computes the same number in plain SQL.
5. No composite scores. Condition is a rule-based label with listed factors.

## Before showing a location or reading

- Show provenance as text plus icon plus time: Live, Manual (who, when), Stale (age), Sample, or No data (a dash, never 0).
- Live requires a configured, validated integration. Manual readings are never shown as live.
- Temperature and humidity panels only for reefer or monitored units.
- Excursions: alert once per excursion (dedupe key), record start, end and duration.

## SA specifics

ZAR, `Africa/Johannesburg` displayed with UTC stored, metric units, provinces, ISO 6346 check digit (warn, don't block, display `ABCU 123456 7`, search tolerates spaces and missing check digit). Terminals and depots are editable Location records, not constants.

## Dispatch conflicts

Check overlap (vehicle, trailer, driver), open critical defect, expired credential (licence, PrDP), maintenance or out-of-service, equipment fit (20/40 ft, reefer power). Blocking conflicts need the right permission and a reason to override; the override is an event.
