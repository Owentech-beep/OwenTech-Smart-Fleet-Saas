# SmartFleet by OwenTech

Multi-tenant B2B SaaS for South African road-freight and container-haulage operators (about 5 to 50 trucks). Dispatchers plan container moves and trips; drivers use a phone app for inspections, stop updates and proof of delivery; managers see exceptions, deadlines and performance. Billed monthly in ZAR.

**Current stage:** planning approved by Owen on 19 Dec 2026 (all recommendations in docs/planning/README.md accepted). M0 foundations and M1 tenancy, auth, roles and audit done (19 Dec 2026). **M2 master data** built 20 Dec 2026 and waiting for Owen's review (`docs/planning/features/M2-master-data.md`). **D1 design blueprint** approved 20 Dec 2026 (`docs/design/blueprint.md`, direction B, Container stack). The shell and the M0 to M2 screens are built on it (D1 slices 1 to 3, 20 to 21 Dec 2026). Tenant security review of M2 and D1 passed 21 Dec 2026. Owen found D1 not premium enough. The critique (21 Dec 2026) led Owen to move the design to his reference image (D14's intent): the **revised blueprint is approved** (21 Dec 2026, `docs/design/blueprint.md` §0 and §17): light rounded cards, left icon rail, orange accent, ink buttons, a 2D hero drawing per screen, every slot filled with recorded data. M3 waits until the existing screens are rebuilt on it (blueprint §14.2; slices 1 shell, 2 dashboard and 3 detail pages done; the separate public website is built in `website/`, not hosted yet), then M3 orders, legs, trips and dispatch. Operations alerting via n8n goes live with the first hosted deploy (doc 02). Nothing beyond the MVP (docs/planning/02) starts until M12 passes.

## Where things are

- Product specs (source documents): `SmartFleet_PRD_and_Claude_Build_Spec.md`, `SmartFleet_Pricing_AI_Cost_and_Maintenance_Spec.md`. Pricing spec prices override the PRD's. UI and visual design: `SmartFleet_UI_UX_Design_Spec_for_Claude.md`.
- **The repository is public:** https://github.com/Owentech-beep/OwenTech-Smart-Fleet-Saas. The three specs, `docs/planning/04-…`, `docs/planning/reviews/` and the reference image are git-ignored and exist only on Owen's machine. Never commit them, and never copy costs, margins, FX buffers or the 10-org reconciliation figures into tracked files (tests keep such figures in git-ignored fixtures).
- Planning, decisions and open questions: `docs/planning/README.md`
- Domain model, status machines, KPI formulas, permission matrix: `docs/planning/03-domain-model-and-permissions.md`
- Plans, entitlements, AI metering: `docs/planning/04-pricing-entitlements-and-ai-cost.md`
- Architecture decisions: `docs/adr/`
- Phase 0 prototype (sample data, throwaway): `prototype/index.html`
- Public website (separate static project, own build): `website/README.md`. It may claim only what the app does today

## Rules that must not be broken

1. **Tenant isolation.** Every tenant table has `organisation_id` and forced RLS. All DB access goes through `src/server/data` inside `withTenant(ctx, …)`. Organisation ID comes from the session, never the request. Another tenant's record returns 404.
2. **No fake live data.** Never invent locations, readings, ETAs or statuses. 3D views and maps show vehicles only at recorded positions and never animate movement without real data; they load after the page works and fall back to 2D. Every location or reading shows its provenance: Live, Manual, Stale, Sample or No data, as text and icon, not colour alone. Sample rows have `is_sample = true` and show a banner.
3. **History is append-only.** Status changes are events with source, actor or device, event time, received time and idempotency key. Correct by adding events, never by editing them.
4. **Derived statuses are never set by hand:** order status (from legs), vehicle activity (from trips), container condition (from defects, inspections and readings).
5. **Entitlements are enforced on the server**, from versioned plan data. Never hard-code prices or limits. Never block a trip in progress or a POD because of a limit or payment state.
6. **Money is integer cents; AI cost is integer micro-rand; token rates are integer nano-USD.** No floats in billing or metering.
7. **Drivers' personal data and location history are permission-controlled.** Customer-facing views use whitelisted fields only. Location is captured at driver events, not continuously.
8. **AI explains verified records; it never decides.** Deterministic code computes KPIs, thresholds and alerts. AI calls are metered, capped, server-side only, and never fire on GPS pings or page loads.
9. **No paid third-party service is connected without Owen's approval.** No secrets in source control; `.env.example` holds placeholders only.

## South African defaults

ZAR (R1,234.56), `Africa/Johannesburg` displayed, UTC stored. Metric units. Provinces and SA address fields. Container numbers validated against ISO 6346 (warn, don't block) and shown as `ABCU 123456 7`. Vehicle registrations as entered (provincial formats vary).

## Domain language

Users see "Shipment" for an **Order**. An order has **units** (containers or cargo lines); each unit moves in **legs**; legs run on a **trip** with ordered **stops**. A trip uses one driver and a **combination** (truck-tractor plus 0 to 2 trailers). POD is per drop. Details: the `smartfleet-domain` skill.

## Commands

Planning and review workflows are project skills invoked with `/name`. Full list: `docs/planning/05-claude-tooling.md`.

`/plan-feature` · `/build-module` · `/review-tenant-security` · `/review-integration` · `/review-pricing` · `/review-ai-costs` · `/test-workflow` · `/test-billing` · `/release-check`

## Working agreement

- Plan before building (`/plan-feature`), one milestone at a time, small verified steps.
- From M3, build each milestone with parallel subagents: up to three implementation agents, each on a separate module, plus the read-only `security-leak-reviewer` agent, which checks their work for leaks before it is merged and again before every commit or push. Only one agent writes migrations at a time; the lead agent reviews and integrates. Details: `docs/planning/05-claude-tooling.md`. The UI/UX design phase has its own eight-agent team: `docs/planning/06-ui-team.md`.
- Tests run against a real Postgres (embedded locally, a service in CI). The tenant-isolation suite must pass before any milestone closes.
- Keep this file short and current. Remove instructions that no longer apply.

## Running locally

Node 24. No Docker: Postgres 18 runs from npm-installed binaries.

```
npm install
copy .env.example .env      # local placeholder passwords are fine; set AUTH_ENCRYPTION_KEY (command in the file)
npm run db:dev              # local Postgres on port 54329; creates roles, migrates; leave it running
npm run dev                 # web app on http://localhost:3000
npm run worker              # background worker (optional)
npm run check               # lint + type-check + all tests (starts its own throwaway Postgres)
npm run build; npm run test:e2e   # Playwright end to end against the build (own throwaway Postgres)
```

`npm test` never touches the dev database. `npm run db:migrate` applies migrations as `migrator` and then fails if any tenant table lacks forced RLS. CI: `.github/workflows/ci.yml` (Postgres 18 service).

This Windows machine's Application Control policy blocks some unsigned native binaries (Next.js SWC, Rollup, Rolldown). So the scripts use `next dev/build --webpack` with the WebAssembly SWC, Rollup is overridden with `@rollup/wasm-node`, and Vitest stays on 4.x (Vite 7). Don't "fix" these without checking the binaries load here.
