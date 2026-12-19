# ADR 0001. Technology stack and architecture

**Status:** Accepted, 19 Dec 2026. Each paid service is still confirmed with Owen at the milestone that first needs it (Q10).

## Context

SmartFleet needs secure multi-tenancy, a phone app for drivers that works offline on entry-level Android, an append-only event history, background jobs (reminders, grace periods, alert sweeps), subscription billing, AI metering, and later GPS and sensor ingestion. The team is small: one owner and Claude agents. The dev machine is Windows without Docker or a local Postgres. The market is South Africa and the currency ZAR.

## Decision

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** end to end | One language for web, phone app, worker and tests. Strong typing for money and status machines. |
| Web app | **Next.js (App Router)**, React | Server rendering for fast first loads on weak connections. One deployable for office and driver screens. |
| Driver app | **Progressive web app** in the same Next.js codebase, using Serwist for the service worker and IndexedDB (Dexie) for the offline outbox | No app-store install, works on shared phones, offline queueing. A native app can come later if pilots demand it. |
| Database | **PostgreSQL 18** (pinned at M0: embedded-postgres 18.x locally, `postgres:18` in CI) | Row-level security for tenant isolation, strong transactions, JSONB where needed |
| Database access | **Drizzle ORM** and drizzle-kit migrations | Explicit transactions make it hard to forget the tenant context (Review 02). SQL stays visible. |
| Validation | **Zod** at every server boundary | One schema for forms, server actions and API |
| Auth | Built in-house on Node's crypto, under the same row-level security as tenant data ([ADR 0005](0005-authentication-and-sessions.md), replacing the Better Auth proposal). Driver PIN credential at M4. | Keeps users in our own database, supports MFA, no role that bypasses RLS. |
| Background jobs | **pg-boss** | Runs on Postgres, no extra infrastructure, supports scheduling and idempotent jobs |
| File storage | **S3-compatible private bucket** with short-lived signed URLs | PODs, photos and documents. AWS S3 in Cape Town keeps POD images in SA (Q3). |
| UI | **Tailwind CSS** with Radix-based components, tokens taken from the prototype | Accessible primitives, fast to build, consistent with the reference look |
| Maps | **MapLibre GL** with 3D terrain (elevation tiles, hillshade, tilted camera) and a light custom style matching the reference image. Tile and elevation provider chosen at M6. | Open source renderer, so the provider can change without code changes. The dashboard works without a map. |
| 3D | **three.js** for the container and truck models, also drawn onto the map as a custom layer. Procedural models first, artist-made glTF models later. | One 3D engine for both uses; loaded after the page is interactive |
| Email | Transactional provider chosen at M6 | Invitations, alerts, billing notices |
| Payments | **Paystack** (proposed, ADR 0004) | Supports ZAR recurring card charges; Stripe directs SA merchants to Paystack |
| AI | **Anthropic API**: Haiku 5.5 by default, Sonnet 5.5 when needed | Verified prices; see document 04 |
| Hosting | **Render** (web service, background worker, managed Postgres) in Frankfurt for the pilot | Simple operations for a small team; no African region, so the transfer is disclosed (Q3) |
| Errors and logs | Sentry (or similar) and structured JSON logs (pino) | Free tiers cover the pilot |
| Tests | **Vitest 4** (unit and integration), **embedded-postgres** locally, Postgres service in CI, **Playwright** for end to end | Real Postgres in every test run, so RLS is tested rather than mocked |
| CI | GitHub Actions | Lint, type-check, tests, tenant-isolation suite, migration check |

## Versions and machine constraints (M0, 19 Dec 2026)

- **TypeScript 6.0**, not 7: typescript-eslint and eslint-config-next support up to 6.0.
- **Owen's Windows machine blocks unsigned native binaries** ("An Application Control policy has blocked this file"): Next.js SWC, Rollup and Rolldown are blocked; esbuild, Tailwind's oxide, lightningcss and the Postgres binaries run. So:
  - Next.js runs with `--webpack` and the WebAssembly SWC (`@next/swc-wasm-nodejs`). Turbopack needs the native binary.
  - Rollup is replaced with `@rollup/wasm-node` through an npm override (works on every platform, so CI matches).
  - Vitest stays on 4.x with Vite 7, because Vite 8 needs Rolldown's native binding.
  - Revisit if the machine policy changes, or if the build gets slow.
- **pg-boss** schema and queues are installed by `db:migrate` as `migrator`; the worker runs with `migrate: false` and `reindex: false`, so `app_worker` never needs schema privileges. pg-boss opens its own pool; job tables hold no tenant rows, and each payload carries one organisation ID.

## Shape of the codebase

```
src/
  app/            Next.js routes: (office), (driver), (portal), api/webhooks
  server/
    data/         The only code allowed to import the database client. Every function takes ctx.
    domain/       Status machines, KPI formulas, entitlement checks, credit metering. Pure functions.
    auth/         Sessions, permissions (matrix as data), step-up
    billing/      Plan catalogue, subscriptions, invoices, provider adapter
    ai/           Router, metering ledger, prompt builders
    jobs/         pg-boss handlers: one organisation per job
  worker.ts       Background worker entry point
db/
  migrations/     drizzle-kit output, reviewed by the lead agent; RLS policies live in the same migration as their table
tools/
  db/             Provisioning, migrate, embedded Postgres, RLS audit (admin credentials; never imported by src/)
  guardrails/     Secret scanning for hooks, pre-commit and CI
tests/
  isolation/      The 15 tenant-isolation tests
  e2e/            Playwright workflows
```

A lint rule forbids importing the database client outside `src/server/data`. Organisation IDs come from the server session only, never from request input.

## Alternatives considered

| Option | Why not |
|---|---|
| Python (Django or FastAPI) with a React frontend | Two languages and two deployables for a small team. Django is strong for admin screens but RLS-per-request takes more custom work. |
| Separate API (NestJS) plus a single-page app | More moving parts and slower first load on weak connections; no benefit at this scale |
| Supabase (Postgres, auth and storage bundled) | Attractive RLS story, but couples auth, storage and database to one vendor and makes the driver PIN flow and break-glass support access harder to control |
| Native Android app for drivers | Store distribution and updates are a barrier for subcontractors and shared phones. Revisit if the PWA can't meet camera or offline needs. |
| Prisma | Works, but transaction-scoped tenant context is easier to forget (Review 02) |

## Consequences

- Every database call goes through `withTenant(ctx, fn)`; a meta-test fails the build if a tenant table lacks forced RLS.
- Embedded Postgres downloads real Postgres binaries on first `npm install`, so local development needs no Docker.
- Hosting in Frankfurt is a cross-border transfer under POPIA. It must be disclosed and reviewed by an SA privacy professional before launch. Moving to AWS Cape Town later means changing the deploy target, not the code.
- Paid services are not connected until Owen approves each one (Q10).
