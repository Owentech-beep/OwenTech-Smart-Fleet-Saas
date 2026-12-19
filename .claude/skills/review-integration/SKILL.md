---
name: review-integration
description: Validate a SmartFleet integration, import, webhook or offline-sync change for provenance, retries, duplicates, stale data and provider errors.
argument-hint: "[path or integration name]"
disable-model-invocation: true
---

Review integration behaviour: **$ARGUMENTS**

Load the `logistics-integrations` skill. Check and report pass/fail with file:line:

1. Every stored event or reading has source type and ID, actor or device, event time, received time, idempotency key and validation status.
2. Replaying the same input creates nothing new (show the unique constraint or test).
3. Older events arriving late don't overwrite newer state.
4. Provider outage or empty payload never blanks or replaces good data; values age into Stale.
5. Freshness windows applied and shown; nothing displays as Live without a validated connection.
6. Retries are bounded with backoff; failures surface on the integration health view and alert OwenTech.
7. Credentials encrypted, server-side, per organisation; never logged.
8. Webhooks verify signatures, store the raw event and dedupe by event ID.
9. Tests cover duplicate, out-of-order, invalid and outage cases.

If a provider is being introduced, confirm an ADR exists with sources and dates and that Owen approved any paid service. Finish with a verdict and required fixes.
