# SmartFleet

A multi-tenant SaaS for South African road-freight and container-haulage companies with about 5 to 50 trucks. Dispatchers plan container moves, drivers work from a phone, and managers see what needs attention.

> **Status: in development.** Foundations, tenancy, sign-in and master data are built and tested. Orders, trips and dispatch come next.

![SmartFleet dashboard prototype with sample data](.github/cover.webp)

*The design prototype, with made-up sample data.*

## What works today

- Company sign-up, invitations, roles and permissions, with two-step sign-in
- Vehicles, trailers, drivers, customers, subcontractors and locations
- Documents with expiry dates, and CSV import for an existing fleet
- An audit trail of who changed what

## Engineering notes

- **Tenant isolation is enforced by the database.** Every company's rows sit behind forced PostgreSQL row-level security, with a permission check in the app on top. If the company context is missing, a query returns nothing. See [ADR 0002](docs/adr/0002-tenant-isolation.md).
- **A test guards the rule itself.** [`rls-meta.test.ts`](tests/isolation/rls-meta.test.ts) and the migration step fail if a tenant table is ever added without its policy.
- **No role can bypass it.** The app and the background worker connect as separate database users that do not own the tables.
- **CI runs everything:** secret scan, formatting, lint, types, tests against PostgreSQL 18, the build and browser tests.
- **Decisions are written down** in [`docs/adr`](docs/adr), with the trade-offs behind each one.

## Built with

TypeScript, Next.js, React, Tailwind CSS, PostgreSQL 18, Drizzle ORM, pg-boss, Zod, Vitest and Playwright.

## Run it locally

You need Node.js 24 or newer. PostgreSQL is included, so there is nothing else to install.

```bash
git clone https://github.com/Owentech-beep/OwenTech-Smart-Fleet-Saas.git
cd OwenTech-Smart-Fleet-Saas
npm install
cp .env.example .env
npm run db:dev          # local PostgreSQL; leave it running
npm run dev             # in a second terminal: http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run check` | Lint, types and tests |
| `npm run test:isolation` | Only the tenant isolation tests |
| `npm run test:e2e` | Browser tests |

## Where things are

| Folder | What is in it |
|---|---|
| `src/app/` | Screens, grouped into public, setup and signed-in |
| `src/domain/` | Business rules with no framework code |
| `db/migrations/` | Database changes and security policies |
| `tests/` | Unit, integration, isolation and browser tests |
| `docs/` | Scope, milestones, domain model and decisions |

---

Built by **[Owen Makhuwila](https://github.com/Owentech-beep)** · [Portfolio](https://owentech-official-portfolio.vercel.app) · [LinkedIn](https://www.linkedin.com/in/owen-makhuwila-3772a5428/)
