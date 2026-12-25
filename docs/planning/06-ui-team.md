# 06. UI/UX team: subagents for the design phase

Set up 20 Dec 2026 at Owen's request. These are the subagents for the UI/UX work described in `SmartFleet_UI_UX_Design_Spec_for_Claude.md`: the public website, the WebGPU sign-in story and the application screens. That spec is git-ignored and exists only on Owen's machine. The definitions are in `.claude/agents/`.

Every agent reads this file, `CLAUDE.md` and the design spec before it starts.

## The team

| # | Agent (`.claude/agents/…`) | Writes code? | Responsibility |
|---|---|---|---|
| 1 | `product-architect` | No | Makes sure the information architecture, navigation and screens fit SmartFleet's roadmap (docs 02 and 03) and only promise what exists. |
| 2 | `ui-ux-design-director` | Design docs only (`docs/design/`) | Owns the art direction, design system and critique, using the Taste, UI UX Pro Max and Impeccable skills. |
| 3 | `webgpu-3d-engineer` | Yes: the sign-in scene's own files | Builds the WebGPU sign-in story with Three.js `WebGPURenderer`, with WebGL 2 and static fallbacks. |
| 4 | `motion-interaction-engineer` | Yes: motion files and the motion phase | Plans and implements interaction and motion, following Emil Kowalski's principles and Motion for React. |
| 5 | `frontend-engineer` | Yes: components and pages it is assigned | Turns approved designs into clean, reusable, accessible React components. |
| 6 | `logistics-domain-specialist` | No | Checks South African logistics terms, workflows and dashboards against the domain model. |
| 7 | `accessibility-performance-engineer` | No (reports and measurements) | Checks accessibility, bundle size, rendering cost and weaker hardware, including the 3D fallbacks. |
| 8 | `ui-qa-engineer` | No (screenshots and reports) | Checks the rendered pages at 390, 768, 1024 and 1440 px: visual consistency, broken interactions, overflow and states. |
| + | `security-leak-reviewer` | No | Checks every change for leaks before it is merged and before each commit or push (see doc 05). |

## Schedule (decided 20 Dec 2026; Owen asked Claude to choose)

1. **D1, design foundations: now, before M3.**
   - Phase A, inspect.
   - Phase B, blueprint: art direction, tokens, typography, components, motion principles.
   - Then the app shell, and the M0 to M2 screens restyled onto the new system.

   Why now: M3 adds the largest screens (dispatch). Building them on the final system avoids redoing them. D1 is app UI, so it is MVP work.
2. **Each later milestone (M3 onward):** that milestone's screens are designed and built on the D1 system, with the read-only agents reviewing.
3. **The public website (spec §5): a separate site** (Owen, 25 Dec 2026). It is not part of the signed-in app: its own project folder, its own build and deploy, and its own address, with links to the app's sign-in and sign-up. It holds no tenant data and never connects to the app's database. It describes only what has shipped, and product pictures are labelled as sample data. **Built 25 Dec 2026** as one static page in `website/` (`website/README.md`); not hosted yet. Owen settles the address, public prices and the contact or demo route at the end of the project. A demo-request form collects personal data, so where requests go (and any email service) needs Owen's approval first.
4. **The WebGPU sign-in story (spec §6): after M12.** M12 also hardens sign-in, which the story wraps. Owen can promote it into the MVP; until he does, the `webgpu-3d-engineer` agent waits.

## How they work in parallel

- **At most three agents write code at once:** normally 3, 4 and 5. Each owns separate files given by the lead agent. No two agents edit the same file. Shared tokens and shared components belong to the lead agent and `frontend-engineer`, in that order.
- **The read-only agents (1, 2, 6, 7, 8 and the security agent) run in parallel** with the writers and with each other. They report findings to the lead agent; they don't change source files. The design director may write design documents under `docs/design/`.
- **The lead agent** (the main Claude session) decides, integrates, runs `npm run check`, the build and the e2e tests, and reports to Owen. Agents are started only when parallel work saves real time.
- **Order (spec §4):**
  - Phase A, inspect: 1, 2 and 6 in parallel.
  - Phase B, design blueprint: 2 leads; 1 and 6 review.
  - Phase C, implement in slices: 3, 4 and 5 build; 7, 8 and the security agent review each slice.
  - Phase D, QA: 2, 7 and 8 in parallel; the writers fix what they find.

## Rules every agent follows

These come from `CLAUDE.md`, which wins over the design spec where they differ.

1. **No fake live data.** Screens show only what the product records. Anything not recorded is shown honestly as Sample, Stale or No data, as text and icon, not colour alone.
   - The sign-in story is an illustrative brand scene, not a fleet view. Label it that way, and never show figures, positions or vehicles that look like the customer's real data.
   - 3D and map views of real data show vehicles only at recorded positions. They load after the page works and fall back to 2D or static.
2. **Don't promise features that don't exist yet.** Today the product has tenancy, members, audit and master data (M0 to M2). Orders, trips, containers, readings, inspections, AI insights and billing arrive in later milestones. Their screens show honest "not yet connected" states, or wait for their milestone.
3. **Permissions and personal data.** Every screen keeps its server-side permission checks. Driver personal data stays behind its permissions. Customer-facing views use whitelisted fields only.
4. **Real authentication.** The sign-in story never replaces, delays or bypasses the real sign-in form and its states.
5. **Dependencies.** No new npm dependency, paid service, font licence or image without the lead agent's approval. Paid services also need Owen's approval.
   - This Windows machine blocks some unsigned native binaries, so the project uses webpack, WASM SWC, wasm Rollup and Vitest 4. Don't change that.
   - This Next.js version differs from older ones: read `node_modules/next/dist/docs/` before using a Next.js API.
6. **The repository is public.** Don't copy the git-ignored specs into tracked files beyond what a design decision needs. Never copy prices, costs, margins or plan limits.
7. **Accessibility and motion.** Use semantic HTML, labels, visible focus and contrast. Respect `prefers-reduced-motion`. Status is never shown by colour alone. Check at 390, 768, 1024 and 1440 px.
8. **Honest reporting.** Report which skills were actually used and which checks were actually run. A check that wasn't run is reported as not run.

## Skills

| Skill | Status on this machine (20 Dec 2026) | Used by |
|---|---|---|
| Taste (`design-taste-frontend`) | Installed | 2, 8 |
| UI UX Pro Max (`ui-ux-pro-max`) | Installed | 2, 1 |
| Motion for React (`motion` skill and docs) | Installed | 4 |
| Three.js skills (`threejs-*`), `3dviz-pro-max` | Installed | 3 |
| `webapp-testing` (Playwright) | Installed | 7, 8 |
| `smartfleet-domain`, `tenant-security` | In the project | 1, 6 |
| Emil Kowalski's skills (`emil-design-eng`, `animate`, `find-animation-opportunities`, `review-animations` and 11 related web skills) | Installed 20 Dec 2026, user-level, from `emilkowalski/skills` (MIT) | 4, 7, 8 |
| Impeccable (`impeccable`: init, critique, audit, polish and more) | Installed 20 Dec 2026, user-level, from `pbakaus/impeccable` (Apache-2.0); skills only, no hooks, telemetry off | 2, 8 |

These skills live in the user's `~/.claude/skills`, not in this repository. On a machine without them, an agent says the skill is missing and works from the principles in the spec. It never claims to have used a skill it didn't use.

Impeccable's command-line engine is a downloaded binary, and Windows Application Control may block it. If it is blocked, use the skill's written guidance and say so in the report.
