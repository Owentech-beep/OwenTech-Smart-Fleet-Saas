# SmartFleet planning package

**Status:** Approved by Owen on 19 December 2026. He accepted every recommendation in the questions table and added 3D to the MVP (D14). Prepared by the lead Claude agent.
**Inputs:** `SmartFleet_PRD_and_Claude_Build_Spec.md` (PRD), `SmartFleet_Pricing_AI_Cost_and_Maintenance_Spec.md` (pricing spec), the FleetX reference image, and three specialist reviews in `reviews/`.

No production code has been written. The prototype in `/prototype` is a throwaway Phase 0 artifact for testing the dashboard and driver workflows with operators. It uses sample data only.

## What's in this folder

| Document | Answers |
|---|---|
| [01-scope-and-risks.md](01-scope-and-risks.md) | What the MVP is, what it isn't, and what could sink it |
| [02-backlog-and-milestones.md](02-backlog-and-milestones.md) | Ordered MVP backlog, 13 milestones (M0 to M12) with exit criteria, parallel-work plan |
| [03-domain-model-and-permissions.md](03-domain-model-and-permissions.md) | Entities, status machines, KPI formulas, role and permission matrix |
| 04-pricing-entitlements-and-ai-cost.md (private: local only, not in the public repository) | Verified plan matrix, AI model prices with sources, metering formula, unit economics at 1 to 50 orgs |
| [05-claude-tooling.md](05-claude-tooling.md) | Skills, commands, hooks, MCPs and the subagent workflow, with how to use each |
| [../adr/](../adr/) | Architecture decision records: stack, tenant isolation, order/leg/trip model, payments |
| reviews/ (private: local only) | The three subagent reviews, kept verbatim as evidence |

## How the reviews were run

Owen chose three combined review subagents instead of the nine specialists the specs list. They ran in parallel on 19 Dec 2026:

| Review | Covered the spec roles |
|---|---|
| 01 Domain and UX | Logistics domain analyst, product UX reviewer |
| 02 Security, privacy, billing | Security/privacy reviewer, tenant isolation reviewer, billing and payments engineer |
| 03 QA, financial, AI cost | QA/test analyst, QA and financial logic reviewer, AI cost engineer, part of the SaaS pricing analyst |

The SaaS pricing analyst role was only partly covered: no agent re-researched competitor prices. They should be rechecked before the pricing page goes public.

## Decisions made by the lead agent

Where the reviews disagreed with the PRD or with each other, I decided as follows. Each decision can be reversed by Owen.

| # | Decision | Why | Source |
|---|---|---|---|
| D1 | **Pricing spec prices are authoritative** (R2,499 / R5,999 / R10,999 / from R18,999) | Owen's decision on 19 Dec | Owen |
| D2 | **Model work as Order → Order unit → Leg, run on Trip → Stop.** Users still see "Shipment" for an Order. | One booking covers several containers, and one container makes several moves. A single shipment lifecycle can't represent that, and retrofitting it after the pilot would mean a rewrite. | Review 01, ADR 0003 |
| D3 | **One status per dimension.** Vehicle has availability (set) and activity (derived). Container has load, custody and condition. Order status is rolled up from legs. | The PRD lists mix independent facts and invite contradictions | Review 01 |
| D4 | **Drop the flatcar and rail from the MVP schema and UI.** The container visual sits on a road trailer. | The target segment is road-first. Rail stays possible later as another kind of carrying unit. | Review 01 |
| D5 | **Temperature and humidity panels only for reefer or monitored units** | Most units in the segment are dry boxes. An empty reading panel on every container is noise. | Review 01 |
| D6 | **Condition is a rule-based label with its factors listed, never a percentage** | PRD §8 forbids unexplained composite scores | PRD, Review 01 |
| D7 | **Shared-schema multi-tenancy with forced Postgres row-level security, plus an app-layer permission check** | Defence in depth, and it fails closed when context is missing | Review 02, ADR 0002 |
| D8 | **Stack: TypeScript, Next.js, PostgreSQL, Drizzle, pg-boss, PWA for drivers** | See ADR 0001 | ADR 0001 |
| D9 | **SmartFleet owns the billing engine; the payment provider only charges saved cards** | Lets plan versions, proration rules and grace periods live in our code and be tested | Review 02 |
| D10 | **Money in integer cents, AI cost in integer micro-rand, rates in integer nano-USD per token** | No floating point anywhere near invoices | Pricing spec §9.4, Review 03 |
| D11 | **Limits, past-due and suspension never block a trip already in progress or a POD submission** | A hard block can strand a truck at a gate | Review 01, Review 02 |
| D12 | **The per-credit reserve stands, but the safety buffer lives in the metering exchange rate** (an FX floor plus a spread; values in doc 04) | The spec defined the buffer but not where it applies | Review 03 |
| D14 | **3D container view and 3D terrain map move into the MVP** (from Phase 3). Guardrails: loaded only after the page is usable, 2D fallback when WebGL is missing or the phone is slow, vehicles shown at their last known position and never animated along a route without real data, and the 3D never blocks an action. | Owen asked for the dashboard to look like the reference image, including its map | Owen, 19 Dec |
| D13 | **Location is captured at driver events only in the MVP**, not continuously from the phone | Lower POPIA exposure and data cost. Continuous tracking comes from telematics integrations in Phase 2. | Review 01, Review 02 |

## Questions only Owen can answer

**Answered 19 Dec 2026: Owen accepted the recommendation for all ten.** They are now decisions. The table is kept as the record.

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q1 | **What counts as one shipment for the plan limit?** | One Order, regardless of how many containers or legs it has | M10 billing |
| Q2 | **Do subcontracted vehicles count as active vehicles?** | No. Count owned and leased power units and rigids only. | M10 |
| Q3 | **Where should customer data be hosted?** Render Frankfurt (simpler, cheaper, cross-border transfer to disclose) or AWS Cape Town (data stays in SA, more operational work) | Render Frankfurt for the pilot, with POD photos in an S3 bucket in Cape Town. Needs SA privacy professional sign-off. | M0 deploy |
| Q4 | **Payment provider** | Paystack, with PayFast as fallback. Confirm the 2.9% + R1 fee directly with Paystack (the reviewer couldn't open the pricing page). | M10 |
| Q5 | **When should AI ship?** The PRD puts AI in Phase 3; the pricing spec sells AI credits from launch. | Build the metering ledger in the MVP (M11) and ship one AI feature, the daily operations brief, behind a flag after the pilot core works. | M11 |
| Q6 | **AI overage price:** R3.00 per credit (§3) or the R299 per 100 top-up (R2.99 each)? | Top-ups only. No automatic per-credit overage invoicing, which §3 forbids anyway. | M11 |
| Q7 | **Does a failed delivery count against on-time delivery?** | Yes: it counts in the denominator and not as on time | M8 reports |
| Q8 | **Approve the grace-period policy** (7 days full access with retries, read-only from day 14, expired at day 44, data kept a further 90 days) | Approve as drafted in Review 02 §4.3 | M10 |
| Q9 | **Is OwenTech VAT-registered?** | Accountant to confirm before any invoice wording | M10 |
| Q10 | **Approval for paid services** before first use: hosting, database, object storage, email, error tracking, maps | Smallest tiers. Budget alerts on every account. | M0 and later |

### Answered 20 Dec 2026 (D1 design and M2 review findings)

- **Design direction:** Container stack (B), not the recommended Road reflectors (A). Orange leaves the logo. Details: [design blueprint](../design/blueprint.md) §16.
- **Interlinks** become separate front and rear trailers, each with its own licence disc and COF (M3).
- **Licence code and PrDP category are mandatory for every driver** (M3, with the "may this driver drive this vehicle" check).
- **City Deep** joins the starter terminals; Richards Bay keeps its name.
- **Design follow-ups:** container blue for actions instead of oxide red; the neutral stack-tile logo; the Containers section stays hidden until a company records its first container unit (blueprint §16).
- **Q11, subcontractors' goods-in-transit insurance:** yes, in the MVP. Subcontractors can hold documents, so a company adds a "Goods-in-transit insurance" type and sees its expiry in the expiring list. It blocks dispatch only if the company turns that on (M3 plan).
- **"Available" becomes "Operational"** as the availability label, so a truck on a trip doesn't read as free to load (D1).
- **Superlinks** are split into front and rear trailers like interlinks (M3).
- **A trial that ends before billing exists (M10) keeps full access**; the company line says the trial has ended.
- **Global search** is undated: not in M3.
- **The design blueprint is approved** as the D1 build spec.
- **Operations alerting with n8n:** Owen gets an email when something breaks, from the first hosted deploy; and M10's platform admin view grows into an operations console (doc 02).

### Answered 21 Dec 2026 (design critique of the built D1 screens)

- **The design direction moves to Owen's reference image** (the one D14 already pointed at): soft rounded cards on a light canvas, a left icon rail, big calm figures, one hero visual per overview and detail screen. This replaces direction B's look; a new blueprint follows for approval. Every slot holds recorded data or an honest No data / Sample state (`CLAUDE.md` rule 2).
- **Orange returns** as the brand and "where you are" colour (active navigation, selected card, hero accent). It never marks a status and never carries small text.
- **Primary buttons are near-black ink**, as in the reference.
- **The hero is a 2D drawing first** (truck-tractor and trailer now; the container on its trailer from M3). The 3D view follows as its own step once a model and its licence are approved (D14's guardrails apply).
- **The map shows recorded pins without map tiles** until Owen approves a tile provider (rule 9).
- **The revised blueprint is approved** as the build spec for the redesign (`docs/design/blueprint.md`, 21 Dec revision), built in the order of its §14.2.
- **Font: Geist** for text, headings and figures (Owen picked it from a side-by-side render with Manrope); IBM Plex Sans Condensed stays for identifiers.
- **Demo companies may load labelled sample records** ("Load sample fleet": `is_sample` rows with the Sample pill and page band). Dashboard figures don't count them ("0 on record · 8 sample").
- **The mark:** the tile in orange, the wordmark in ink.
- **Taken as recommended:** global search stays a reserved, empty slot until after M3; 3D models are authored in-house from the 2D drawings (CC0 as second choice).

### Still open

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q12 | **Where should n8n run, and which email account sends the alerts?** Owen chose n8n for operations alerts by email (doc 02, Operations alerting). It must run apart from the app so an outage can't silence it. | n8n Cloud's smallest plan, or self-hosted n8n on a separate small server; alerts sent from a dedicated OwenTech mailbox to Owen. Self-hosting is allowed under n8n's licence for internal use like this. Confirm the current price before signing up. | First hosted deploy |

## What happens next

1. Done: Owen approved the package and the recommendations.
2. Show the prototype to two or three operators (PRD Phase 0) and note what they ignore or ask for.
3. Done: M0 foundations ([plan](features/M0-foundations.md)), CI green on GitHub.
4. Done: M1 tenancy, auth, roles and audit ([plan](features/M1-tenancy-auth-roles-audit.md), [ADR 0005](../adr/0005-authentication-and-sessions.md)).
5. Built, awaiting Owen's review: M2 master data ([plan and outcome](features/M2-master-data.md), approved and built 20 Dec 2026).
6. Built: D1 design foundations before M3 (blueprint approved 20 Dec 2026; the shell, auth screens and the M0 to M2 screens built on it in slices 1 to 3, 20 to 21 Dec 2026; waiting for Owen's review), with the UI/UX team ([06-ui-team.md](06-ui-team.md)). The public website is a separate site from the app (Owen, 25 Dec 2026; after the detail pages and before M3, [06-ui-team.md](06-ui-team.md)). The WebGPU sign-in story comes after M12 unless Owen promotes it.
