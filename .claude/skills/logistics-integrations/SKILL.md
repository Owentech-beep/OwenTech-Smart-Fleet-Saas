---
name: logistics-integrations
description: How SmartFleet ingests location, sensor, import and third-party data - provenance fields, freshness and stale handling, duplicate and out-of-order events, sync failures, offline driver submissions, and evaluating GPS, telematics, sensor, map, messaging or payment providers. Use when building or reviewing any integration, import, webhook, offline sync or provider selection.
---

# Logistics integrations

MVP has no live GPS or sensor integrations; the model is built so Phase 2 can add them without schema changes. Never fake an integration to make a screen look complete.

## Every incoming event or reading stores

`source_type` (web, driver_app, import, integration, system), `source_id` (connection or device), `actor_or_device`, `event_time`, `received_time`, `idempotency_key` (unique per org), `validation_status` and error detail, and the asset or leg it belongs to.

## Ingestion rules

1. **Idempotent:** a repeated key returns the original result and creates nothing.
2. **Out of order:** store everything, order by `event_time`. A late older event never overwrites a newer state.
3. **Never blank out good data:** an outage or a null value from a provider doesn't replace the last good value; it ages into Stale.
4. **Freshness window** per organisation and source type. Past it, show Stale with the age.
5. **Validate** ranges (temperature −40 to 40 °C, humidity 0–100%, coordinates inside the region the provider covers) and keep rejected rows with a reason.
6. **Alerts** use dedupe keys so one unresolved condition creates one alert.

## Connections

Each connection shows status, last successful sync, last error, and a disconnect action. Credentials are stored encrypted, server-side, per organisation. Retries use backoff and stop after a limit; failures appear on the integration health page and alert OwenTech.

## Driver offline outbox

Client generates a UUID per submission; the server enforces it unique. The outbox shows queued, sent and failed items. Sync replays in event-time order. Logout keeps unsynced submissions bound to the submitting driver.

## Choosing a provider (GPS, sensor, maps, email, SMS/WhatsApp, payments)

Do not hard-code one. Before recommending, check and record with sources and the date:

1. API capability (push vs pull, webhooks, rate limits, history access)
2. South African availability and support
3. Current price, including per-message or per-request costs at pilot volumes
4. Data access terms and where data is stored (POPIA)
5. What pilot customers already use

Write the result as an ADR in `docs/adr/` marked Proposed. **Owen approves paid services before any production connection.**
