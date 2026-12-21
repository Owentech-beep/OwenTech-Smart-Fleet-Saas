# Product

<!-- impeccable:product-schema 1 -->

Confirmed with Owen on 21 Dec 2026 (interview). Detail lives in `CLAUDE.md` and `docs/planning/`; this file keeps the durable product truth design work needs.

## Platform

web

## Users

- **Primary: the dispatcher.** Works at a desk in an office, on a desktop or laptop with a large monitor, in normal office light, for many hours a day. Plans container moves, legs and trips, assigns drivers and combinations, and watches exceptions and deadlines. The product must be fastest and most comfortable for this person.
- **Buyer: the owner of a 5 to 50 truck South African road-freight or container-haulage operator.** First sees SmartFleet in a demo that Owen runs, on a laptop or projector. The first few minutes decide the sale.
- **Also:** managers who check exceptions, deadlines and performance; drivers who use a phone app for inspections, stop updates and proof of delivery; finance viewers; customer viewers through restricted views.

## Product Purpose

SmartFleet runs the daily work of a small or mid-sized South African haulier in one place: shipments (orders) and their units, legs, trips and stops, the fleet, drivers, customers, documents and proof of delivery. It replaces WhatsApp groups, spreadsheets and paper. Success means dispatchers plan and track the day's work in SmartFleet rather than beside it, and owners see exceptions and deadlines without having to ask anyone.

## Positioning

- **Dispatch, not tracking.** SmartFleet runs the work itself, from container moves to POD, and is useful with or without GPS hardware. Tracking companies (Cartrack, MiX, Netstar) and the large fleet platforms (Samsara, Motive) start from devices and telemetry.
- **Honest, verified data.** It never shows invented positions, readings, ETAs or statuses. Every location or reading says where it came from: Live, Manual, Stale, Sample or No data.
- **Affordable and simple for 5 to 50 trucks.** It is priced and designed for operators who run on WhatsApp and Excel today, billed monthly in ZAR.

## Operating Context

- Dispatchers work through the day with frequent interruptions: phone calls, WhatsApp messages from drivers and customers, terminal booking slots and depot cut-off times.
- South African conventions: ZAR (R1,234.56), times shown in `Africa/Johannesburg`, metric units, provinces and SA address fields, container numbers as `ABCU 123456 7` (ISO 6346), vehicle registrations as entered, combinations of a truck-tractor plus 0 to 2 trailers (interlinks, superlinks).
- Users see "Shipment" for an order. Full domain language: `CLAUDE.md` and the `smartfleet-domain` skill.

## Capabilities and Constraints

- Multi-tenant SaaS in Next.js with Postgres row-level security. Permission-gated screens: a page or figure a user can't open is left out, never shown as 0.
- Built so far: tenancy, sign-in with MFA, roles, audit log, and master data (fleet, drivers, customers, locations, subcontractors, documents, CSV import). Next: M3 orders, legs, trips and dispatch.
- Rules from `CLAUDE.md` that bind design: no fake live data; maps and 3D only at recorded positions, loaded after the page works, with a 2D fallback; provenance shown as text and icon, never colour alone; sample rows marked with a banner; customer views show whitelisted fields only.
- No paid third-party service is connected without Owen's approval.

## Brand Commitments

- Name: **SmartFleet by OwenTech**.
- **The quality bar Owen set** (references for the feel to reach, not looks to copy): Linear; Vercel, Arc and Raycast; Samsara and Motive.
- **The target look (Owen, 21 Dec 2026):** the reference image on Owen's machine (git-ignored): a light, calm console of soft rounded cards with a left icon rail, big calm figures, one orange accent and one hero visual per screen. Take its material, layout and hero-identifier idea; fill every slot with recorded data. Never copy its name, logo or invented metrics.
- **Must never feel like:** a generic AI SaaS template (purple gradients, glassmorphism, invented metrics such as unexplained health percentages, emoji icons); an old ERP or government system (grey forms, tiny tables); a sci-fi cockpit (neon HUD, glowing maps, fake radar); something toy-like or playful (bubbly illustrations, cartoon trucks).
- Voice: plain, sentence case, short and direct.

## Evidence on Hand

- A pilot operator is lined up. Their name is not recorded in tracked files.
- Real operator data (trip sheets, container lists, spreadsheets) and real photos (trucks, yards, terminals, drivers) are coming into `private/`, which is git-ignored. Anonymise data before using it anywhere tracked. Check consent for people and number plates before showing photos in the product.
- No testimonials, case studies, customer logos or measured results yet. Don't invent any, and claim no savings until pilot data shows them.

## Product Principles

1. **The dispatcher's day comes first.** Density, speed and keyboard flow at a desk beat decoration.
2. **Earn trust with honesty.** Show where every fact came from. Show "No data" rather than a guess.
3. **Win the owner in a demo.** The product should look calm, capable and finished within the first minutes.
4. **Made for South African haulage.** Use operators' own words and formats, without flags, maps or other clichés as decoration.
5. **Show only what each role may see.** Permissions shape the screen, and nothing appears as a misleading zero.

## Accessibility & Inclusion

WCAG 2.2 AA: keyboard operation, visible focus, labels, text contrast of 4.5:1 or better, status never shown by colour alone, and `prefers-reduced-motion` respected. Drivers use phones outdoors (bright light, quick glances); those screens need large touch targets and high contrast.
