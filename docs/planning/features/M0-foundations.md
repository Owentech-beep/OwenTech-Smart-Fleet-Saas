# M0. Foundations: plan

**Status:** Done 19 Dec 2026. All exit criteria met, including CI green on GitHub (public repository Owentech-beep/OwenTech-Smart-Fleet-Saas). Infrastructure only: no user-facing features, no paid services.

## Goal

A codebase where every later milestone starts from safe defaults: the app cannot reach tenant data except through `withTenant`, a table without forced row-level security fails the build, and every test runs against a real Postgres.

## Scope

| In | Out (later milestone) |
|---|---|
| Next.js 16 (App Router) + TypeScript 6.0 scaffold, Tailwind 4, placeholder home page, `/api/health` | Real screens (M1 onward), driver PWA (M4) |
| Worker entry point (`src/worker.ts`) with pg-boss, no jobs yet | Job handlers (M6 onward) |
| ESLint, Prettier, type-check, and a lint rule that keeps the database client inside `src/server/data` | |
| Embedded Postgres 18 for local development and tests (no Docker) | Hosted staging database (needs Owen's approval of Render, Q10) |
| Database roles `migrator`, `app_rw`, `app_worker`; grants and default privileges | `platform_reporting` role (M10) |
| Drizzle ORM + drizzle-kit migrations; first migration with the tenant helper function | Tenant tables (M1 adds organisations, users, memberships) |
| `withTenant(ctx, fn)`: transaction plus transaction-local `app.org_id` | Sessions and permission checks (M1) |
| Tenant-isolation suite: RLS meta-test (13), pool-leak test (14), no-context test (part of 11), role checks | Tests 1 to 12 and 15 as their features land |
| GitHub Actions workflow with a Postgres 18 service | Deploy pipeline |

## Acceptance criteria

- **Given** a fresh clone and `npm install`, **when** `npm test` runs on Windows without Docker, **then** an embedded Postgres starts, migrations apply as `migrator`, and all tests pass.
- **Given** any table with an `organisation_id` column, **when** it lacks `ENABLE` or `FORCE ROW LEVEL SECURITY`, or a policy whose `USING` and `WITH CHECK` compare `organisation_id` to the tenant context, **then** the RLS meta-test fails and names the table. A fixture test proves each of the failure cases is caught.
- **Given** two tenants A and B sharing one pooled connection, **when** their transactions interleave, **then** each sees only its own rows, and a query after the transaction (no context) sees no rows.
- **Given** tenant context A, **when** code inserts a row for B, **then** Postgres rejects it.
- **Given** an organisation ID that is not a UUID, **when** `withTenant` is called, **then** it throws before touching the database.
- **Given** the app roles, **then** neither is superuser, has `BYPASSRLS`, owns a table, or can create objects in `public`.
- **Given** a file outside `src/server/data` (other than tests), **when** it imports `pg`, `drizzle-orm/node-postgres` or a data-layer internal module, **then** lint fails.
- **Given** a push to GitHub, **then** CI runs lint, type-check, tests (including isolation) and a production build.

## Data changes

Migration `0000_foundations` (custom SQL): schema `app`, function `app.current_org_id()` (returns NULL when unset, so policies fail closed), `app.current_user_id()`, grants to `app_rw` and `app_worker`, default privileges for tables `migrator` creates. Roles are created by the provisioning script, not by migrations (roles are cluster-wide and need passwords).

pg-boss keeps its own schema `pgboss`, installed by `migrator` during `db:migrate`, with usage granted to the app roles. Its tables have no `organisation_id`; each job payload carries one (ADR 0002 §6).

## Risks and decisions

- **TypeScript 6.0, not 7.** typescript-eslint and eslint-config-next support up to 6.0.
- **Postgres 18.** Pinned for local, CI and (later) Render. Postgres 19 is still beta.
- **`server-only` guard.** The data layer imports `server-only` so a client component can never bundle it. Tests alias it to an empty module; the worker runs with the `react-server` condition.
- **CI needs a GitHub repository.** Creating it and pushing are outward actions, so they wait for Owen's go-ahead.

## Test plan

| Layer | Tests |
|---|---|
| Unit | `withTenant` input validation, environment parsing |
| Integration (real Postgres) | migrations apply; health check query |
| Isolation | RLS meta-test on the real schema; meta-test fixture (catches each failure case); pool leak; no-context reads zero rows; cross-tenant insert rejected; role privileges |

## Work split

Done by the lead agent alone: it's mostly shared configuration, which the working agreement keeps with one owner.

## Outcome

- `npm run check`: lint, type-check and 30 tests pass against embedded Postgres 18.7 (about 15 s).
- Mutation check: switching `withTenant` to a session-level `set_config` makes the two context-clearing isolation tests fail, as intended.
- Tenant-security review of the change found one gap, now fixed: the RLS audit accepted any policy that merely contained the tenant predicate, so `... OR true` would have passed. It now requires the predicate as a top-level AND term, with fixtures for OR and CASE bypasses.
- End to end on the dev database: `db:migrate` passes its isolation check, the worker starts as `app_worker`, `/api/health` returns 200 with security headers.
- Deviations from ADR 0001, recorded there: TypeScript 6.0 (not 7), Vitest 4 on Vite 7, webpack builds with WebAssembly SWC, Rollup via `@rollup/wasm-node`, all because of the Windows Application Control policy or tool support.
- The dev database uses port 54329 because another Postgres already listens on 5432 on Owen's machine.
- Not done here: Playwright (arrives with the first screens in M1), `platform_reporting` role (M10), deploy pipeline (needs Render approval).
