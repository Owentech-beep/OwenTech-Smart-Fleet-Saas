# M2. Master data: plan

**Status:** Approved by Owen on 20 Dec 2026, with the recommended answer to Q-A to Q-D. Built 20 Dec 2026; waiting for Owen's review (see Outcome).

Scope from doc 02: locations (with an editable starter list of SA terminals), customers, subcontractors, vehicles, trailers and drivers; documents and credentials with expiry dates; odometer history; archive (never hard delete); CSV import for vehicles and drivers; ISO 6346 validation.

**Exit (doc 02):** an authorised user can create, edit and archive vehicles and drivers. Imports report row-level errors. Expiring documents appear in a list.

Everything here is MVP (doc 02 M2). Nothing in this plan comes from Phase 2 or 3.

## User stories

- **Fleet manager:** I add my trucks and trailers once, with registration, fleet number, home depot and whether we own, lease or subcontract them. I mark a truck "In maintenance" or "Out of service" with a reason, and see who changed it and when.
- **Fleet manager:** I record odometer readings. If a reading is lower than the last one (meter replaced, entry error), I must say why, and the history shows both.
- **Fleet manager:** I record each truck's licence disc, roadworthy and insurance, and each driver's licence and PrDP, with expiry dates. One list shows everything expired or expiring in the next 30 days.
- **Fleet manager:** I import my 25 trucks and 30 drivers from a spreadsheet. Before anything is saved I see which rows are wrong and why, fix them or skip them, and import the good rows.
- **Dispatcher:** I see trucks, trailers and drivers (name and phone, and whether their licence and PrDP are valid), customers and their sites, terminals and depots. I can add a customer site while taking a booking.
- **Operations manager:** I keep the list of terminals, depots and empty depots, starting from a ready-made list of South African container terminals that I can edit.
- **Finance:** I see customers and the names of vehicles and drivers I need for costs, but not drivers' contact details or licence numbers.
- **Anyone who manages a record:** I archive things we no longer use. Archived records disappear from pickers but their history stays, and I can restore them.

## Acceptance criteria

From Review 03 §5.2 (M2), with what moves elsewhere, plus what was missing:

1. ~~Given an organisation at its plan's active-vehicle limit, when it creates one more, then the server rejects it.~~ **Moves to M10** (see For Owen, Q-A). M2 builds and tests the "billable active vehicle" count that M10 enforces.
2. **Given** a registration already active in the organisation, **when** a vehicle or trailer is created or restored with it (ignoring case, spaces and hyphens), **then** it is rejected. The same registration in another organisation is allowed.
3. **Given** a vehicle on an active trip, **when** someone archives it, **then** it is blocked with a reason. **Moves to M3** with trips; M2 builds the archive check as the single place M3 extends.
4. **Given** a Finance user, **when** they open a driver, **then** they see name, driver code and status only: no phone, email, licence numbers or documents. **Given** a Dispatcher, **then** they also see phone and each credential's status and expiry date, but not its number or scan.
5. **Given** an odometer reading lower than the vehicle's latest reading, **when** it is saved without a reason, **then** it is rejected. With a reason (meter replaced, meter reset, correcting an entry error), it is saved and the history shows both.
6. **Given** an availability change or archive, **then** an append-only event records the old and new value, reason, actor, source, event time and received time. `app_rw` can't update or delete these events.
7. **Given** any master record, **then** `app_rw` can't delete it; archive sets `archived_at`, and restore clears it (re-checking uniqueness).
8. **Given** a CSV of vehicles or drivers, **when** it is previewed, **then** every invalid row is listed with row number, column and a plain message, and nothing is saved. **When** the user imports, **then** only the valid rows are saved, in one transaction, each with source `import` and the import batch ID. Submitting the same import twice saves the rows once.
9. **Given** documents with expiry dates, **when** the expiring list opens, **then** it shows every current (not superseded) document on a non-archived subject that is expired or expires within the warning window (default 30 days), with dates computed in the organisation's time zone.
10. **Given** a vehicle in organisation A, **when** it is saved with a depot, subcontractor or document type from organisation B, **then** it is rejected (composite foreign keys). Any B record ID requested under A returns 404.
11. **Given** a container number, **then** `normaliseContainerNumber`, `iso6346CheckDigit` and `formatContainerNumber` give the published results (owner code, category U/J/Z, check digit, the `ABCU 123456 7` format, tolerance of spaces and a missing check digit). A wrong check digit is a warning, not a rejection.
12. **Given** an empty locations list, **when** a permitted user chooses "Add the starter list of SA container terminals", **then** editable terminal records are added once (names, city and province only, no coordinates); doing it again adds nothing.
13. **Given** sample rows (`is_sample = true`) in a list, **then** the page shows the sample-data banner.

## Data changes (migration `0002_master_data`)

All tenant tables: `organisation_id` first in the primary key `(organisation_id, id)`, composite foreign keys, forced RLS with `USING` and `WITH CHECK` on `organisation_id = app.current_org_id()`, `is_sample boolean default false`, `created_at`, `updated_at`. Master tables also have `archived_at`, `archived_by`, `archive_reason`. **`DELETE` is revoked from `app_rw`** on every table in this migration.

| Table | Purpose and notable columns |
|---|---|
| `locations` | `kind` (depot, terminal, empty_depot, customer_site, border_post, weighbridge), name, short code, address lines, suburb, city, `province` (the 9 SA provinces; required when country is ZA), `country` (ISO 3166 alpha-2, default ZA, for cross-border), postal code, optional `latitude`/`longitude` (numeric, entered by hand, never geocoded), `customer_id` (required for customer sites, null otherwise), notes. Unique (org, kind, lower(name)) among active rows. |
| `customers` | name, account code (unique per org when set), VAT number, billing address, main contact name, phone, email, notes. Sites are `locations` of kind customer_site. |
| `subcontractors` | name, registration or VAT number, contact name, phone, email, notes |
| `vehicles` | Power units and rigids. `registration` as entered, `registration_key` (upper case, spaces and hyphens removed; unique per org among non-archived), fleet number (unique per org when set), `kind` (truck_tractor, rigid), make, model, year, colour, VIN (17-character check warns only), `ownership` (owned, leased, subcontracted), `subcontractor_id` (required when subcontracted, otherwise null), `home_depot_id`, GVM and payload in kg, tracker reference (text only; no integration), notes, `availability` (available, in_maintenance, out_of_service). |
| `trailers` | Same identity, ownership and availability columns as vehicles. `trailer_type` (tri_axle, skeletal_20, skeletal_40, skeletal_combo, interlink, superlink, tautliner, reefer, flat_deck, other), axles, tare and payload kg, `container_fits` (text[] of 1x20, 1x40, 2x20, 1x45; used by M3's equipment-fit check), `reefer_power` boolean. |
| `drivers` | full name, `driver_code` (unique per org; becomes the login code in M4), phone (E.164, SA numbers normalised from 0XX), email, `employment` (employee, contractor, subcontractor), `subcontractor_id`, home depot, notes. **No SA ID number** (Review 02 §3.1). No link to a login yet: that column arrives with PIN sign-in in M4. |
| `asset_status_events` | Append-only. Exactly one of `vehicle_id`/`trailer_id`/`driver_id`. `kind` (availability_changed, archived, restored), `from_value`, `to_value`, reason, `source_type` (web, import, system), actor user, `event_time`, `received_time`, `idempotency_key` (unique per org). The row's `availability` and `archived_at` are written only together with an event, in the same transaction. |
| `odometer_readings` | Append-only. vehicle, `reading_km` (integer), `read_at` (event time), `received_at`, `source_type`, actor, idempotency key, `rollback_reason` (meter_replaced, meter_reset, correction; required when lower than the latest), `corrects_id` (a correction points at the wrong reading, which is then ignored for "latest"; it is never edited), note. |
| `document_types` | Per organisation, editable, seeded at signup and by this migration for existing organisations: driving licence, PrDP, medical certificate (driver); vehicle licence disc, roadworthy or COF, insurance, cross-border permit (vehicle and trailer). `applies_to` (driver, vehicle, trailer), `has_number`, `blocks_dispatch_when_expired` (read by M3's conflict check), archived. |
| `documents` | One of `vehicle_id`/`trailer_id`/`driver_id` (check constraint, composite FKs), `document_type_id`, number, `issued_on` and `expires_on` (calendar dates), notes, `superseded_by` (a renewal is a new document; the old one is kept), file reference (see Q-B). |
| `import_batches` | `kind` (vehicles, drivers), file name, row counts (total, imported, skipped), `idempotency_key` (unique per org), created by, created at. Errors are shown in the preview and not stored, so the batch holds no personal data from the file. |
| `organisations` (change) | `expiry_warning_days` smallint, default 30, 1 to 180. |

The availability and archive events are the history; the columns on the row are a projection kept in step by the one data function that writes both. Activity (Idle, Assigned, On trip) stays derived and arrives with trips in M3; until then every asset shows Idle.

**Audit:** every create, update, archive and restore writes an `audit_events` row. For drivers and contacts the details list *which* personal fields changed, not their values, so a later anonymisation request doesn't collide with the append-only audit log.

**Migration order:** one migration, written by the lead agent: `organisations` change → `subcontractors`, `customers` → `locations` → `vehicles`, `trailers`, `drivers` → `document_types` (+ seed) → `documents`, `odometer_readings`, `asset_status_events`, `import_batches` → RLS, revokes and append-only triggers for the two event tables (statement-level, as in M1). Signup (`src/server/data/auth.ts`) also seeds document types for new organisations.

## Permissions

The matrix has no rows for customers, locations or subcontractors, and its driver row has no "name only" level. Proposed additions (doc 03 and `permissions.ts` updated together; the existing drift test covers them):

| New permission | Meaning | Granted to |
|---|---|---|
| `drivers.view` | Name, code, status, home depot | Owner, Admin, Ops manager, Dispatcher, Fleet manager, Finance |
| `customers.view` / `customers.manage` | Customers and their sites | view: all office roles · manage: Owner, Admin, Ops manager, Dispatcher |
| `locations.view` / `locations.manage` | Depots, terminals, empty depots, border posts | view: all office roles · manage: Owner, Admin, Ops manager, Fleet manager |
| `subcontractors.view` / `subcontractors.manage` | Subcontractor companies | view: Owner, Admin, Ops manager, Dispatcher, Fleet manager, Finance · manage: Owner, Admin, Ops manager, Fleet manager |

Existing permissions, as they apply in M2:

| Check | Where |
|---|---|
| `fleet.view` (or `fleet.costs.view` for the registration and fleet number only) | Vehicle and trailer lists and detail, odometer history, asset documents |
| `fleet.manage` | Create, edit, availability, odometer, archive and restore vehicles, trailers and drivers; asset documents; document types; imports |
| `drivers.contact.view` | Driver phone; each credential's type, status and expiry date |
| `drivers.pii.view` | Driver email, credential numbers, files, notes. Managing driver documents needs this and `fleet.manage`. |

Driver-scoped access (`fleet.view.own_vehicle`, `drivers.pii.self`) arrives with the driver app in M4. Every check is in the data layer (`assertCan`) and repeated as field filtering in the view models, so a page can't show a field the function didn't return.

## Pages and states

Navigation gains **Fleet** (vehicles, trailers, expiring documents, import), **Drivers**, **Customers**, **Locations** and **Subcontractors**, each shown only with its permission. Document types sit under Company settings.

| Page | Contents |
|---|---|
| Vehicles / Trailers | Searchable list (registration and fleet number, ignoring spaces), filters for availability, depot and ownership, "show archived". Detail: fields, availability with reason, odometer history and "add reading", documents, status history, archive or restore. |
| Drivers | List and detail with fields filtered by permission; credentials as documents |
| Expiring documents | Expired, then due within the window, by date; subject, type, expiry, days left. Driver rows follow the driver permissions above. |
| Import | Choose vehicles or drivers → download template → upload → preview (valid rows, rows with errors and warnings) → import valid rows → result, with a downloadable CSV of the skipped rows and their errors |
| Customers | List; detail with sites (add site inline) |
| Locations | List by kind; the starter terminal button on an empty list |
| Subcontractors | List and detail with their vehicles and drivers |

Every page handles loading, empty (with the next useful action), errors (what went wrong and what to do), permission denied (names the missing permission), and the sample-data banner. Dates show in the organisation's time zone; expiry dates are calendar dates.

**CSV details:** UTF-8 with or without BOM; comma or semicolon delimiter detected (Excel on South African regional settings often saves with semicolons); dates as `YYYY-MM-DD` or `DD/MM/YYYY`, never month-first; at most 1,000 rows and 1 MB. Preview and import both parse and validate on the server; the import re-validates inside its transaction, so a duplicate created in between is caught. The skipped-rows CSV escapes cells starting with `=`, `+`, `-` or `@` (formula injection).

## Entitlements and billing impact

The plan's active-vehicle and depot limits need versioned plan data, which arrives with billing in M10. M2 adds, with tests:

- `countBillableVehicles(ctx)`: owned or leased truck-tractors and rigids that aren't archived (doc 04 definition, Q2). Trailers and subcontracted vehicles don't count.
- `countDepots(ctx)`: non-archived locations of kind depot.
- One place each in create, restore, import and "change ownership" where M10 adds its limit check.

No prices or limits are written in code. Nothing in M2 blocks a trip or POD.

## Risks

- **Scope.** Seven record types, documents, odometer and import is the largest milestone so far. Build order below puts vehicles and drivers (the exit criteria) first, so the rest can slip to a follow-up without failing M2.
- **Driver personal data.** Field filtering is easy to get wrong in one view. Mitigation: one view-model function per permission level, used by every page and export, with a test per role.
- **Import data quality.** Operators' spreadsheets vary. Mitigation: template, tolerant parsing (delimiter, dates, registration spacing), row-level messages, nothing saved until confirmed.
- **Terminal list accuracy.** Names come from Review 01 and are marked *(verify)* there.

## Decisions (Owen, 20 Dec 2026)

All four recommendations accepted.


- **Q-A. Plan limits in M2?** Recommendation: build the vehicle and depot counts now and enforce the limits in M10, when versioned plan data exists. The alternative (hard-coding Starter's limits now) breaks rule 5. Review 03's M2 criterion 1 then closes in M10.
- **Q-B. Document and photo files.** Storing scans needs private object storage, a paid service (Q10; Review 02 recommends S3 in Cape Town). Recommendation: M2 records documents with numbers and dates but no files; the upload goes behind a storage interface with a local-disk adapter for development and tests, switched off in production until you approve a bucket. The alternative is to leave file upload out of M2 entirely.
- **Q-C. New permissions.** Approve the table above (`drivers.view`, `customers.*`, `locations.*`, `subcontractors.*` and their grants)?
- **Q-D. Starter terminals.** Proposed list: Durban Container Terminal Pier 1, Durban Container Terminal Pier 2, Cape Town Container Terminal, Ngqura Container Terminal, Port Elizabeth Container Terminal, Richards Bay. Add or remove any?

## Test plan

| Layer | Tests |
|---|---|
| Unit | ISO 6346 (check digit, category, format, tolerant search, known valid and invalid numbers); registration key normalisation; SA phone normalisation; CSV parsing (BOM, both delimiters, quoted fields, both date formats, row and size limits, formula escaping); odometer rollback rule; expiry status (expired, due, valid) across midnight in Johannesburg; permission matrix drift test with the new strings |
| Integration (real Postgres) | Create, edit, archive and restore for each record type; duplicate registration in one org rejected and allowed in another; restore re-checks uniqueness; availability change writes event and projection together; odometer rollback with and without reason, and corrections; import preview saves nothing; import saves valid rows only, once for a repeated key; expiring-documents query; billable vehicle and depot counts; document types seeded at signup and by the migration; starter terminals added once; field filtering for Finance, Dispatcher and Fleet manager on drivers |
| Isolation | RLS meta-test covers every new table; IDOR: B's vehicle, trailer, driver, location, customer, subcontractor, document, document type and import batch IDs return 404 under A; composite-FK injection (A's vehicle with B's depot, subcontractor or document type) rejected; `app_rw` can't delete master rows or update or delete event rows |
| End to end (Playwright) | Fleet manager adds a depot and a vehicle, records an odometer reading, adds a licence disc expiring in 10 days and sees it in the expiring list; imports a 5-row driver CSV with 2 bad rows and sees both errors, then imports 3; Finance opens a driver and sees no phone |

## Work split

Lead agent alone, as in M1, in this order (each step ends with `npm run check` green):

1. Migration `0002_master_data`, Drizzle schema, RLS meta-test and isolation tests; new permissions and doc 03.
2. Pure domain code: ISO 6346, registration and phone normalisation, odometer rule, expiry status, CSV parser.
3. Locations (with starter terminals), customers, subcontractors: data functions and pages.
4. Vehicles and trailers: data functions, status events, odometer, pages.
5. Drivers and documents: data functions, field filtering, document types, expiring list, pages.
6. CSV import for vehicles and drivers.
7. End-to-end test, docs (doc 03, CLAUDE.md if needed), outcome section here.

Steps 3, 4 and 5 touch separate modules and could run as parallel subagents after step 2, but the gain is small against the review cost; recommendation is to stay with one agent unless you'd like it faster.

## Outcome (20 Dec 2026)

Built as planned by one agent. `npm run check`: 18 test files, 215 tests passing (lint and type-check clean). `npm run build` and `npm run test:e2e`: 3 Playwright tests passing, including the M2 end-to-end test (`tests/e2e/master-data.spec.ts`). Nothing is committed yet.

| Criterion | Where it is covered |
|---|---|
| 1. Plan limit | Moved to M10 (Q-A). `countBillableVehicles` and `countDepots` are built and tested; `checkVehicleLimit` is the empty seam M10 fills. |
| 2. Duplicate registration | `tests/integration/fleet.test.ts` (same org rejected, other org allowed, restore re-checks) |
| 3. Archive on an active trip | Moved to M3. `archiveBlockers` in `src/server/data/fleet.ts` is the single place M3 extends. |
| 4. Driver fields by role | `tests/integration/drivers-documents.test.ts`, `tests/integration/document-files.test.ts`, and the e2e test (Finance sees no phone) |
| 5. Odometer rollback | `tests/unit/master-domain.test.ts`, `tests/integration/fleet.test.ts` |
| 6. Append-only events | `tests/isolation/master-tables.test.ts` (`app_rw` can't update or delete events), `tests/integration/fleet.test.ts` |
| 7. No deletes; archive and restore | `tests/isolation/master-tables.test.ts`, integration tests per record type |
| 8. CSV import | `tests/integration/imports.test.ts` and the e2e test (5 rows, 2 errors shown, 3 imported) |
| 9. Expiring list | `tests/integration/drivers-documents.test.ts` and the e2e test |
| 10. Cross-tenant references and IDs | `tests/isolation/master-tables.test.ts` |
| 11. ISO 6346 | `tests/unit/master-domain.test.ts` (`src/domain/iso6346.ts`) |
| 12. Starter terminals | `tests/integration/places.test.ts` |
| 13. Sample banner | Every list and detail page shows it when a row has `is_sample = true`. No sample rows are created in M2, so nothing tests it end to end yet. |

**Pages:** Fleet (vehicles, trailers, expiring documents, import), Drivers, Customers (with sites), Locations, Subcontractors, and Settings > Document types. Each page checks its permission on the server and says which permission is missing. The navigation shows only what the person may open, and the audit log describes the new actions in plain language.

**Document scans (Q-B):** these sit behind `src/server/storage` and are switched off in production, where `fileStore()` returns null until Owen approves a private bucket. Development and tests use a local folder (`.storage/`, git-ignored).
- The file type is read from the bytes. Only PDF, JPEG and PNG up to 10 MB are accepted.
- Photos lose their EXIF, XMP and text metadata before they are stored.
- Downloads go through `/api/documents/[id]/file`, with the same permission rules as document numbers. Files are always served as attachments, with `nosniff` and a sandbox CSP.
- Each download of a driver's scan is audited.
- A replaced scan stays in storage.
- Server actions now accept 11 MB bodies (`next.config.ts`) for this. The limit also covers a full 1 MB CSV import, which is sent again when the import is confirmed.

**Beyond the plan:**
- Trailers can also be imported from CSV. The data layer already supported it, so the import page offers it.
- South African phone numbers are shown as people read them (082 123 4567). They are stored in E.164 format.

**Not done or left for later:**
- PDFs keep their own metadata, because stripping it needs a PDF library.
- The upload form is tested at the data layer, not end to end, since the e2e build has uploads off.
- `/review-tenant-security` run by Owen on 21 Dec 2026 over M2 and D1 (bd532d3..3c5724e): all 11 checks pass or do not apply; isolation suite 36/36 passed. Not yet audited: viewing a driver's email and notes (only scan downloads are). Revisit with the POPIA review.
