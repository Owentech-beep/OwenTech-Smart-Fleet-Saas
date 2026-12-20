# 05. Claude project tooling

What exists in this repository to keep Claude working consistently on SmartFleet, how to use it, and what was deliberately left out. Everything listed here was created and tested on 19 Dec 2026, except where it says otherwise.

## Project instructions

`CLAUDE.md` at the repository root is loaded into every Claude Code session. It holds the product purpose, the nine rules that must not be broken, SA defaults, domain language and the working agreement. Keep it short: when a milestone finishes, update the "current stage" line and remove anything outdated.

## Knowledge skills

Claude loads these automatically when a task matches their description. They live in `.claude/skills/<name>/SKILL.md`.

| Skill | Covers | Spec requirement |
|---|---|---|
| `smartfleet-domain` | Entities, status machines, provenance labels, KPI rules, dispatch conflicts | PRD domain skill |
| `tenant-security` | RLS, permission checks, jobs, files, share links, support access, POPIA | PRD multi-tenant security; pricing spec security and multi-tenancy |
| `logistics-integrations` | Event provenance, idempotency, out-of-order and stale data, outbox, provider evaluation | PRD logistics integrations |
| `billing-entitlements` | Plan catalogue, entitlements, subscriptions, webhooks, money rounding, margin reporting | PRD billing; pricing spec pricing and entitlements, subscription billing, financial logic |
| `ai-cost-routing` | Model routing, metering formula, reserve-then-settle, caps, what AI may do | Pricing spec AI cost and model routing |
| `quality-release` | Test layers, required edge cases, migrations, release readiness | PRD quality and release; pricing spec testing and release |

The pricing spec asked for six skills and the PRD for five. They overlap, so these six cover all eleven.

## Commands

Type these in Claude Code. They only run when you call them.

| Command | Use it when | Example |
|---|---|---|
| `/plan-feature` | Before building anything: writes scope, acceptance criteria, data changes, risks and a test plan | `/plan-feature M3 dispatch` |
| `/build-module` | Building an approved plan in small tested steps | `/build-module docs/planning/features/M3-dispatch.md` |
| `/review-tenant-security` | After any change touching data access, auth, exports, files, jobs or customer views | `/review-tenant-security` |
| `/review-integration` | Imports, webhooks, offline sync, or a new provider | `/review-integration paystack webhooks` |
| `/review-pricing` | Considering a price, limit or allowance change; recalculates unit economics | `/review-pricing Starter to R2,799` |
| `/review-ai-costs` | Changing AI features, or checking the spend ledger | `/review-ai-costs ledger` |
| `/test-workflow` | Checking an end-to-end workflow works | `/test-workflow driver-pod` |
| `/test-billing` | Any billing, entitlement or metering change (sandbox only) | `/test-billing` |
| `/release-check` | Before every staging or production deploy | `/release-check production` |

The specs' "implement or modify plan entitlements" workflow is `/plan-feature` plus `/build-module`, with the `billing-entitlements` skill. A separate command would have duplicated them.

## Hooks

Configured in `.claude/settings.json`. Both are Node scripts so they behave the same on Windows, macOS and Linux.

| Hook | When | What it does | Tested |
|---|---|---|---|
| `pre-edit-guard.mjs` | Before Claude edits or writes a file | **Blocks** writing real `.env` files, content that looks like a secret (Anthropic, AWS, payment-provider and GitHub keys, private keys, remote database URLs with passwords), and real values in `.env.example` | 8 simulated cases, all correct |
| `post-edit-review.mjs` | After Claude edits or writes a file | Formats the file with Prettier once it's installed. Reminds Claude to run the right review when it touched migrations, RLS, auth or tenant scoping, billing or pricing, webhooks, or AI metering. Warns if seed or demo data has no sample marker. Never blocks. | 3 simulated cases, all correct |

Claude Code may ask you to review new hooks the first time it loads them (the `/hooks` menu). That's expected.

**Git pre-commit hook** (`.githooks/pre-commit`, enabled with `git config core.hooksPath .githooks`, already set in this clone): runs the same secret rules over staged files and refuses the commit. Tested: it blocked a staged fake key and passed a clean tree. A full scan of the repository found no matches. Anyone else who clones the repo must run that `git config` command once.

**Left out on purpose:**

- A hook that runs the whole test suite after every edit or at the end of every turn. It would be slow and noisy. Tests run in `/build-module`, `/test-workflow` and CI instead.
- Lint and test hooks before M0. There's no code to lint yet. M0 adds lint and type-check to CI, and Prettier formatting starts working as soon as it's installed.

## MCP servers

Evaluated on 19 Dec 2026. None was added to the project, because none is needed yet and each one widens what an agent can reach.

| MCP or tool | Decision | Reason |
|---|---|---|
| Claude platform docs (already in your user setup) | Use as is | Read-only. The Review 03 agent used it to verify model prices. |
| Render (already in your user setup) | Use at M0 for staging only, after Owen approves the Render account | Can create paid services. Never point it at production without approval. |
| Database MCP | Don't add | Risk of an agent reading or changing production data. Use migrations and scripts. |
| Payment provider MCP | Don't add | The specs forbid connecting a live payment account. |
| GitHub | Use the `gh` command line once a remote exists | No MCP needed |

## Subagent workflow

**Planning (done):** three combined review agents ran in parallel, at Owen's request in place of nine. Their reports are in `docs/planning/reviews/`. The lead agent reconciled them in `docs/planning/README.md`. Every disagreement and decision is listed there.

**Implementation (from M3 on, Owen's instruction of 20 Dec 2026):** each milestone runs as parallel subagents.

- Up to three coding agents run at once, each on a separate module, following the parallel plan in document 02.
- One agent owns migrations at a time.
- The **`security-leak-reviewer`** agent (`.claude/agents/security-leak-reviewer.md`) runs alongside them. It is read-only and doesn't count toward the three. It checks each agent's work for secrets, private business figures, private files, personal data, and tenant or client exposure:
  - before the lead agent merges that work;
  - again on the staged changes before every commit or push.

  A `block` finding stops the commit until it is fixed.
- The lead agent reviews, merges, runs the full suite and the isolation tests, and reports to Owen, including the security agent's findings.
- Owen still runs `/review-tenant-security` himself before a milestone closes.

**UI/UX design phase:** an eight-agent team (product architect, design director, 3D/WebGPU, motion, frontend, logistics domain, accessibility and performance, UI QA), plus the security agent. Roles, parallel rules and skills are in `06-ui-team.md`.
