# SmartFleet app design blueprint (D1)

> **Direction chosen by Owen, 20 Dec 2026: B, Container stack** (§16). Sections 4 to 14 still describe direction A and are being reworked for B by the design director; until then they are not a build spec. The product architect's and logistics domain specialist's reviews are folded in (§15).

**Scope.** The signed-in app: the shell and the M0 to M2 screens under `src/app/(app)`, plus the sign-in, sign-up, verify, invite, MFA and choose-company forms as plain forms. The marketing site and the WebGPU sign-in story are not covered: they wait until after M12 (doc 06).

**Ground rules this design keeps** (from `CLAUDE.md` and doc 06):
- No invented data.
- Status is shown as text and icon, never colour alone.
- Screens for features that don't exist yet aren't drawn.
- Permission checks stay on the server.
- No new dependency, font licence or asset without the lead agent's approval.

---

## 1. Method and evidence

| Step | Skill | What it produced |
|---|---|---|
| Design-system proposal | UI UX Pro Max (`--design-system`, density 8, variance 3, motion 2; run twice) | **Pattern:** app shell with sidebar, filterable data table and detail panel. **Style:** Swiss minimalism. **Run 1 palette:** terminal green on black, rejected as a costume and a known AI look. **Run 2 palette:** trust blue with an orange call to action; this is "the usual" category standard (direction 0 below). Also used: UX guideline searches for tables, colour-only status, empty states, toasts, layout shift, focus not obscured, target size and contrast. |
| Art directions | Taste (`start.mjs deal --page software --trade saas`, `types`) | **Dealt palettes:** white and mint, card pastels, cool grey and cobalt. **Dealt type:** Geist first. These are marketing-page palettes, so all were rejected for the app (reasons in §3). Taste's system rules carry over to the app: sentence case, a 13 px minimum, muted text at 4.5:1 or better, one filled button per view, form errors under their fields, a focus ring that never animates, and no violet. |
| Direction roll, challengers, Operate rules | Impeccable (`context`, `concept-seed --scope direction --mode operate`; seed reference `seed:3c7e8cd06e77882f`) | Assigned candidate 7 of my own ranked list of seven grounded directions, plus six catalogue challengers, each weighed in §3.3. Operate rules applied: one family, a fixed rem scale, 150 to 250 ms motion, skeletons rather than spinners. |

**Process gaps.**
- Impeccable wants a confirmed `PRODUCT.md` at the repo root and a decision page that Owen answers. I can't write outside `docs/design/` and had no way to ask Owen anything. So I ran the roll in a scratch folder against an inferred `PRODUCT.md`, built from `CLAUDE.md` and labelled as inferred, and the decision page was **not** served.
- The choice in §3 is therefore a recommendation, not Owen's pick.

---

## 2. The scene, and why light comes first

A dispatcher works at a desk in a depot office under fluorescent light, from about 04:30 when trucks roll out until the evening. A fleet or ops manager checks exceptions on a laptop between calls, and on a phone in a sunlit yard or at a port gate. Night checks happen, but they are the exception.

So **light is the default; dark follows the system setting** (as the app does today) and is designed to the same standard.

---

## 3. Three directions, scored, and the choice

Every direction keeps the same standard web controls (buttons, tabs, inputs, selects, sortable tables). A direction contributes only **type, palette, density and one signature move**. It also proposes a shell composition, because the shell is part of this decision.

### 3.1 The directions

**0. The usual (category standard, for reference).** White and slate, trust blue (`#2563EB`) for actions, an orange call to action, green, amber and red pills, a sidebar and Inter. It is competent and anonymous: you couldn't tell it from a hundred fleet products.

**A. Road reflectors: matte by default, exceptions catch the light** (Impeccable's assigned direction; the one I recommend)
- **World.** The retro-reflective conspicuity markings every heavy truck on South African roads carries, as seen on the N3 at 4 a.m.: matte asphalt and steel, and then a yellow strip or red reflector that lights up the moment headlights touch it.
- **Composition.** A committed dark asphalt sidebar in both modes, a light concrete-grey work area, white panels and dense tables.
- **Density.** High: 40 px rows with a pointer, 48 px on touch.
- **Signature move.** Normal records stay matte and quiet. Only records that need someone to act carry a solid reflective plate: a yellow fill with black text, or a red fill with white text. On the dark sidebar, attention counts sit like reflectors on a dark road.
- **Type.** Barlow, a low-contrast grotesk descended from public road and transit signage, with tabular figures.
- **Radius.** Small (4, 6, 10).
- **Risk.** Yellow on white is invisible as text, so yellow is only ever a fill with dark text and a darker edge. Green "OK" pills are deliberately absent, which some users will notice at first.

**B. Container stack: identifiers as door stencils** (my own top-ranked grounded candidate; Impeccable's pick card)
- **World.** The ISO container door: owner code and serial stencilled in white, the check digit boxed, corrugated steel, and the terminal's bay, row and tier grid.
- **Composition.** No sidebar: a top bar with section tabs, full-width ledger tables, and a list-and-detail split that keeps the list visible from 1024 px up.
- **Density.** Highest: 36 px rows and visible column rules.
- **Palette.** Steel greys and one painted-container colour (deep oxide red) for actions.
- **Signature move.** Every identifier is set like its physical original: `ABCU 123456 [7]` with the check digit boxed, and registrations set like plates.
- **Type.** Barlow Semi Condensed for data, Barlow for text.
- **Radius.** Square (2, 4).
- **Risk.** The world is container-first, but M0 to M2 is vehicles, drivers, customers and locations, and many customers move general cargo. A top bar can't hold 11 role-dependent sections. An oxide-red primary colour clashes with critical red. Dark mode in steel grey goes flat.

**C. Corridor: road direction boards and strip maps**
- **World.** South African freeway direction boards (green, white type, N-route shields), yellow temporary-roadworks boards, kilometre posts and the corridor strip map.
- **Composition.** Command-first: a top bar with a "Go to" jump field and no sidebar. Detail pages run as a vertical corridor of sections marked like distance boards, and trips (from M3) draw as horizontal strip maps.
- **Density.** Medium: 48 px rows and larger type.
- **Palette.** Road-sign green for the shell, white type, and yellow reserved for "temporary" (sample data).
- **Type.** Overpass (derived from US Highway Gothic).
- **Radius.** Medium.
- **Risk.**
  - Highest costume risk: green boards read as a theme.
  - Its signature, the strip map, has nothing to draw until trips exist (M3 and M4).
  - Command-first navigation needs global search, which doesn't exist yet.
  - The green shell collides with "green means fine".

### 3.2 Scores (1 to 5, higher is better)

| Criterion | 0. The usual | A. Road reflectors | B. Container stack | C. Corridor |
|---|---|---|---|---|
| Trust (calm, credible, nothing shouting without reason) | 4 | **5** | 4 | 4 |
| Clarity (answers "what needs me now" on today's screens) | 4 | **5** | 4 | 3 |
| South African relevance, without flags or clichés | 1 | 4 | 3 | **5** |
| Data density for operations work | 4 | 4 | **5** | 3 |
| Accessibility in light and dark | 4 | **4** | 4 | 3 |
| Memorability | 1 | 4 | 4 | **5** |
| **Total (30)** | 18 | **26** | 24 | 23 |

**Reasons behind the closest calls.**
- **A's clarity is 5** because today's M2 screens are lists where nearly every row is fine and a few need action: expired or expiring licence discs, roadworthies and PrDPs, and vehicles out of service. A matte list with lit exceptions answers the manager's first question on every list without a dashboard. B and C need data that arrives later (container units, trips) to show their signatures.
- **A's accessibility is 4, not 5,** because the yellow needs discipline. Every pair actually used passes AA (§4.3).
- **C's South African relevance is 5,** but it leans on literal road-sign imagery. A gets its local relevance from the subject itself (trucks on our corridors at night) rather than from symbols.

### 3.3 Impeccable challengers: verdicts and what direction A took from each

Each challenger was fused with SmartFleet's facts, then weighed against A on audience identification and product clarity.

| Challenger | Verdict | Discipline A takes from it (not its look) |
|---|---|---|
| Airport yellow wayfinding (terminal signage) | Competitive: holds product clarity, loses audience identification | **Raise 1.** Yellow does one job and nothing else (attention), and each status line carries one message in sentence case. |
| Orienteering map and legend | Declined | **Raise 2.** A fixed colour language underneath, and one reserved hue (teal) for "your current selection or action", never decorative. |
| Metro typographic tiles | Declined | **Raise 3.** No chrome where type and alignment do the work: no panel inside a panel, and sub-sections are separated by space and a heading. |
| Convention circle catalogue (packed grid) | Declined | **Raise 4.** Density courage: a list shows 15 or more rows per 1440 × 900 screen, and records are never shown as one card each on desktop. |
| Crouwel grid specimen | Declined | **Raise 5.** Everything lands on the 4 px grid and the table and form columns. |
| Variable-font specimen | Declined | **Raise 6.** Hierarchy comes from size and weight steps alone. Headings are never coloured. |

### 3.4 Choice: A, Road reflectors

**Why it is the strongest.**
1. It turns the product's honesty rule into the visual system. Quiet means recorded and fine; lit means it needs you. Nothing glows without a recorded reason. In particular, there is no pulsing "live" dot.
2. It works on the screens that exist now, not only on future ones.
3. It is distinctive without costume: the world supplies a palette, a type voice and one rule, and the controls stay standard.
4. It survives the later surfaces. Dispatch conflicts (M3) become plates. Stale and missing readings (M7) become plates. Trip stops can later read as road studs along a line, which is the same world. The post-M12 sign-in story can live in the asphalt panel of the auth screens (§12) without touching the form.

**What it keeps from B.** The identifier rule: container numbers and registrations are set as their physical originals, with the check digit boxed and tabular figures (§9.9).

**Direction contract** (Impeccable's format):
- **THESIS.** An operations screen that stays matte and calm, and lights up only what needs a person. It refuses the category default of green, amber and red pills on every row.
- **OWN-WORLD.** Asphalt sidebar, concrete-grey ground, white panels, ink text, deep teal for actions and selection, reflective yellow and red plates for exceptions only. Barlow. Small radii. No shadows at rest.
- **STORY.** A manager opens any list, sees the two lit rows among forty matte ones, opens one and fixes it. Nothing else asked for attention.
- **FIRST VIEWPORT.** Asphalt sidebar on the left (company, sections, attention counts). Page header with title, one-line purpose and one teal primary action on the right. Then the lit attention summary for this page (if any), the filter row and the dense table.
- **FORM.** Candidate 7 of 7, seed `seed:3c7e8cd06e77882f`.
- **FINISH.** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

---

## 4. Colour tokens

Names are proposals for Tailwind 4 `@theme` in `src/app/globals.css`; `frontend-engineer` implements them. All hues are blue-green, yellow or red. None is violet: OKLCH hue 209 for teal, 90 for yellow, 30 for red.

### 4.1 Light

| Token | Value | Use |
|---|---|---|
| `ground` | `#EDEDEA` | Page ground (concrete grey, not cream) |
| `surface` | `#FFFFFF` | Panels, tables, inputs |
| `sunken` | `#F5F5F2` | Table header, row hover, read-only fields |
| `raised` | `#FFFFFF` + elevation 2 or 3 | Menus, popovers, dialogs, toasts |
| `ink` | `#16181B` | Text |
| `muted` | `#565B62` | Labels, meta, hints, empty cells |
| `line` | `#D5D5CF` | Dividers (decorative) |
| `line-strong` | `#7B8088` | Input and checkbox borders (must reach 3:1) |
| `primary` | `#0B6672` | Primary button, links, selection, focus |
| `primary-hover` | `#08525C` | Hover and pressed |
| `on-primary` | `#FFFFFF` | Text on primary |
| `primary-subtle` | `#E3F0F1` | Selected row, current tab ground |
| `signal` (the spec's "accent") | `#F5C400` | Reflective plate fill: attention only |
| `on-signal` | `#1B1700` | Text and icon on a signal plate |
| `signal-edge` | `#8C6B00` | 1 px edge of signal plates and the sample band |
| `warning-ink` | `#7A5800` | Text of "marked" warning states (§8) |
| `warning-subtle` | `#FFF5CC` | Tint of marked warning states |
| `critical` | `#B42318` | Critical plate fill, critical text |
| `on-critical` | `#FFFFFF` | Text on critical fill |
| `critical-subtle` | `#FBEAE8` | Tint of marked critical states, field error ground |
| `success` | `#1C6B45` | Confirmation of the user's own action only (§8) |
| `success-subtle` | `#E6F2EC` | Ground of that confirmation |
| `focus` | `#0B6672` | Focus ring on light grounds |
| `shell` | `#1B1E22` | Sidebar (asphalt), in light mode too |
| `shell-raised` | `#30353B` | Current nav item |
| `on-shell` | `#ECEDEE` | Nav text |
| `on-shell-muted` | `#A3A9B0` | Group labels, role, meta |
| `shell-focus` | `#F5C400` | Focus ring inside the sidebar |

### 4.2 Dark

| Token | Value | | Token | Value |
|---|---|---|---|---|
| `ground` | `#121417` | | `signal` | `#F5C400` (unchanged) |
| `surface` | `#1A1D21` | | `on-signal` | `#1B1700` |
| `sunken` | `#16191C` | | `signal-edge` | `#F5C400` |
| `raised` | `#23272C` | | `warning-ink` | `#F2C94C` |
| `ink` | `#ECEDEE` | | `warning-subtle` | `#33280F` |
| `muted` | `#A3A9B0` | | `critical` (fill) | `#C9302C`; critical *text* `#FF8A80` |
| `line` | `#30353B` | | `on-critical` | `#FFFFFF` |
| `line-strong` | `#6E757E` | | `critical-subtle` | `#3A1715` |
| `primary` | `#4FC1CC` | | `success` | `#5CC98F` |
| `primary-hover` | `#7CD3DB` | | `success-subtle` | `#15301F` |
| `on-primary` | `#062226` | | `focus` | `#4FC1CC` |
| `primary-subtle` | `#12302F` | | `shell` | `#0C0E10` (1 px `#2A2E33` edge against the ground) |
| | | | `shell-raised` | `#262A2F` |

Dark mode inverts the button text: teal buttons carry dark text. The critical role splits into a fill and a lighter text colour, because no single red passes as both.

### 4.3 Contrast ratios (WCAG 2.x, computed for every pair the rules use)

| Pair | Light | Dark | Needs |
|---|---|---|---|
| ink on ground / surface | 15.16 / 17.79 | 15.74 / 14.43 | 4.5 |
| ink on sunken / raised | 16.28 / 17.79 | – / 12.81 | 4.5 |
| muted on ground / surface | 5.83 / 6.84 | 7.78 / 7.14 | 4.5 |
| muted on sunken / raised | 6.27 / 6.84 | 7.45 / 6.34 | 4.5 |
| primary text on surface / ground | 6.65 / 5.67 | 7.92 / 8.64 | 4.5 |
| on-primary on primary / on primary-hover | 6.65 / 8.85 | 7.78 / 9.65 | 4.5 |
| primary on primary-subtle | 5.70 | 6.60 | 4.5 |
| line-strong (input edge) on surface / ground | 3.97 / 3.39 | 3.63 / 3.96 | 3.0 |
| focus ring on surface / ground | 6.65 / 5.67 | 7.92 / 8.64 | 3.0 |
| on-signal on signal | 10.93 | 10.93 | 4.5 |
| signal-edge on surface / ground (plate boundary) | 4.98 / 4.24 | 10.29 / 11.23 (signal itself) | 3.0 |
| warning-ink on surface / ground / warning-subtle | 6.51 / 5.55 / 5.95 | 10.66 / – / 9.12 | 4.5 |
| critical text on surface / ground / critical-subtle | 6.57 / 5.60 / 5.65 | 7.41 / – / 7.00 | 4.5 |
| on-critical on critical fill | 6.57 | 5.33 | 4.5 |
| critical fill on surface (plate boundary) | 6.57 | 3.18 | 3.0 |
| success on surface / success-subtle | 6.48 / 5.64 | 8.22 / 6.92 | 4.5 |
| on-shell / on-shell-muted on shell | 14.27 / 7.06 | 16.50 / 8.16 | 4.5 |
| muted on shell-raised (current item meta) | 5.22 | – | 4.5 |
| signal (count plate, focus) on shell | 10.18 | 11.23 | 3.0 |

**Pairs that fail and must never be used:**
- yellow `#F5C400` as text or an icon on a light ground (1.64:1);
- white on the dark-mode red `#E5484D` (3.91:1);
- `line` as the only boundary of a control (1.47:1).

**Why the existing orange goes.**
- The prototype's orange (`#ff5a1f`) sits between the attention yellow and the critical red.
- Three warm hues for three meanings is hard to tell apart, especially with colour-vision deficiency.
- Orange is retired from the interface. Whether the logo keeps it is Owen's call (§13).

---

## 5. Typography

**Face.** Barlow (Jeremy Tribby, SIL OFL 1.1, Google Fonts). It is the only family, used in four weights: 400, 500, 600 and 700. No italics are needed except for quotes.

**Why Barlow.**
- It comes from the world: a low-contrast grotesk drawn from public road and transit lettering.
- It is narrower than Manrope, which buys table density.
- It is not on Impeccable's list of overused faces.

Taste dealt Geist first. That is a developer-tool voice with no link to this audience, so it was not taken.

**How it is served.** Through `next/font/google`, exactly as Manrope is now in `src/app/layout.tsx`: downloaded at build time and self-hosted, so browsers never contact Google. Latin subset, `display: 'swap'`, exposed as `--font-barlow`. Barlow isn't variable on Google Fonts, so the four weights ship as four static files. The accessibility and performance engineer should measure them.

**Checks before adoption** (for `frontend-engineer`; not verified here):
1. `font-variant-numeric: tabular-nums` takes effect (Barlow's `tnum`).
2. 0 and O, and 1, I and l, are distinguishable at 14 px in registrations and container numbers.

If either fails, the fallback is Atkinson Hyperlegible Next (OFL, variable, available in `next/font`) for the whole UI. The fallback stack is `ui-sans-serif, system-ui, sans-serif`, with `adjustFontFallback` on to avoid layout shift.

**Scale.** A fixed rem scale with no fluid sizes in the app. The ratio is about 1.2.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `text-title` | 28 / 34 (24 / 30 below 640 px) | 600, tracking −0.01em | Page title (h1), one per page |
| `text-heading` | 20 / 28 | 600 | Panel title (h2) |
| `text-subheading` | 16 / 24 | 600 | Sub-section (h3), drawer and dialog titles |
| `text-body` | 16 / 24 | 400 | Running text, field input text (never below 16 in inputs) |
| `text-ui` | 15 / 22 | 400, 500 for buttons and nav | Table cells, buttons, nav, filters |
| `text-small` | 14 / 20 | 400 | Hints, meta, status plates, field errors |
| `text-label` | 13 / 18 | 600 | Table headers, nav group labels. The floor: nothing smaller. |

**Rules.**
- Sentence case everywhere, with no tracked capitals. The current "SAMPLE DATA:" in capitals becomes sentence case.
- Figures are tabular wherever numbers line up: tables, odometer readings, dates, counts.
- Prose measure is at most 72ch; tables may run wider.
- Hierarchy comes from size and weight only. Headings are never coloured (raise 6).
- Every number keeps its unit on the same line: money as `R1,234.56` (`CLAUDE.md`), distances as `12,450 km`, times as `14:05` in Africa/Johannesburg.

---

## 6. Spacing, radius, elevation

**Spacing** is on a 4 px base (raise 5): 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Use Tailwind's own steps (`1` is 4 px); no one-off values.

| Context | Value |
|---|---|
| Field label to input | 6 |
| Between fields | 16 (20 in two-column forms) |
| Inside a panel | 16 below 640 px, 20 from 640, 24 from 1024 |
| Between panels and page sections | 24 (32 at 1440) |
| Page header to content | 24 |
| Table cell padding | 8 horizontal, 10 vertical (the row height rules in §9.5 win) |
| Space above a heading | more than below it, always |

**Radius.**

| Token | Value | Use |
|---|---|---|
| `radius-xs` | 4 | Status plates, checkboxes, the boxed check digit |
| `radius-sm` | 6 | Buttons, inputs, selects, filter chips, nav items |
| `radius-md` | 10 | Panels, dialogs, drawers, toasts, the auth panel |
| `radius-full` | 999 | Avatars and count dots only |

Status plates are small rectangles, like reflective tape. Pills are not used for status, which keeps status plates and filter chips visibly different.

**Elevation.** A matte world means no shadows at rest. Panels separate from the ground by tone and a 1 px `line`.

| Level | Use | Value (light; in dark, shadow alpha doubles and a 1 px `line` edge is always added) |
|---|---|---|
| 0 | Panels, tables, the sidebar | none |
| 1 | Sticky table header and top bar once scrolled | 1 px `line` bottom border only |
| 2 | Menus, popovers, select lists, toasts | `0 4px 12px rgb(22 24 27 / .12), 0 1px 2px rgb(22 24 27 / .08)` |
| 3 | Dialogs, the mobile nav sheet, drawers | `0 16px 40px rgb(22 24 27 / .20), 0 2px 6px rgb(22 24 27 / .10)` plus a scrim of `rgb(12 14 16 / .48)` |

No coloured glows, no zero-offset halos and no glass.

---

## 7. Layout widths and breakpoints

| Token | Value | Use |
|---|---|---|
| `w-form` | 640 px | Single-column create and edit forms |
| `w-read` | 72ch | Prose: settings explanations, legal notes |
| `w-page` | 1280 px | List and detail pages; content left-aligned in the work area |
| `w-auth` | 400 px | Auth form column |
| `w-dialog` | 480 px | Dialogs |
| `w-drawer` | 480 px | Right drawers (from M3); full screen below 640 px |
| `rail` | 248 px expanded, 64 px collapsed | Sidebar |

Breakpoints are Tailwind's defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). The sidebar appears at `lg`.

---

## 8. Status and provenance patterns

### 8.1 The three tiers (the signature move as a rule)

| Tier | Meaning | Look |
|---|---|---|
| **Plate** (reflective) | Someone must act | Solid fill (`signal` with `on-signal`, or `critical` with `on-critical`), 1 px edge, `radius-xs`, 14 px/600, icon plus text |
| **Marked** | Notable known state; no action due | Subtle tint (`warning-subtle` or `critical-subtle`), coloured text (`warning-ink` or `critical`), icon plus text |
| **Matte** | Normal or neutral | No fill. `ink` or `muted` text plus icon. |

**Rules.**
- At most one plate per table row.
- A plate never pulses, blinks or animates in. Reflectors don't flash.
- "Fine" is matte: a list where everything is valid has no colour in its status column.
- `success` green is used only to confirm the user's own action ("Vehicle added"), never for a steady state.

**Icons.**
- One stroke style throughout: a 16 px box, 1.75 px stroke, round caps and joins, `currentColor`, `aria-hidden`, with the meaning carried by the text beside it.
- Shapes differ by meaning, so the meaning survives greyscale.

### 8.2 Document expiry (current labels from `src/domain/dates.ts`)

| State | Tier | Icon | Text |
|---|---|---|---|
| Expired | Critical plate | Octagon with a cross | "Expired 3 days ago" / "Expired yesterday" |
| Due (inside the warning window) | Signal plate | Triangle with an exclamation mark | "Expires today" / "tomorrow" / "in 12 days" |
| Valid | Matte | Check | "Valid" (detail pages add "until 12 Mar 2027") |
| No expiry date | Matte, muted | Circle with a dash | "No expiry date" |

When an expired document's type blocks dispatch, the plate adds "· will block dispatch", with a lock icon. On a valid document the rule reads matte: "Will block dispatch when expired". Until dispatch exists (M3), both carry "(from the trips release)" so the screen doesn't claim a check that isn't running.

### 8.3 Availability (`AVAILABILITY_LABELS`)

| State | Tier | Icon | Text |
|---|---|---|---|
| Available | Matte | Circle with a check | "Available" |
| In maintenance | Marked warning | Wrench | "In maintenance" |
| Out of service | Marked critical | Circle with a slash | "Out of service" |
| Archived | Matte, muted | Archive box | "Archived" |

Availability is set by a person, so it is *known*, not an alarm. It becomes a plate only where it causes a conflict, such as a dispatch conflict from M3. Domain specialist to confirm.

### 8.4 Data provenance (rule 2; the domain skill's wording)

| State | Tier | Icon | Text (always with its time or source) |
|---|---|---|---|
| Live | Matte, `primary` text | Dot with two arcs | "Live · 2 min ago". Only from a configured, validated integration. **No pulse, no animation.** |
| Manual | Matte | Pencil | "Manual · A. Sample, 14:05". Never styled like Live. |
| Stale | Signal plate | Clock with an exclamation mark | "Stale · last reading 3 h ago" |
| Sample | Marked warning with a **dashed** edge | Dashed square | "Sample" on the row, plus the page band below |
| No data | Matte, muted | Empty circle | "No data". A dash `—` in a reading cell is never left on its own, and never shown as 0. |

**The sample band.**
- A full-width `signal` band at the top of the work area, with a dashed `signal-edge` border and black text: "Sample data: some records on this page are examples, not your fleet."
- `role="note"`, shown whenever any visible row has `is_sample = true`.
- Each sample row also carries the "Sample" mark in its first column.

### 8.5 Page-level notices

| Notice | Look |
|---|---|
| Trial | A matte line at the sidebar foot and in the mobile sheet: "Free trial: 9 days left". No orange band across every page. Escalating it to a plate near the end is a product decision (§13). |
| Archived record | Matte notice under the page header: archive icon, date and reason, and the existing restore wording. |
| Permission denied (403) | Matte panel with a lock icon. The existing copy, which names the permission and who can grant it, stays. |

---

## 9. Component rules

Every interactive component has default, hover, focus-visible, active, disabled, loading and error states.

### 9.1 Buttons

| Property | Rule |
|---|---|
| Height | 40 px with a fine pointer, 44 px on `(pointer: coarse)` |
| Shape | `radius-sm`, 15 px/500, 16 px side padding, icon optional on the left |
| Text | A verb and an object, sentence case: "Add vehicle", "Archive trailer", "Send invite" |

| Variant | Look | Use |
|---|---|---|
| Primary | `primary` fill, `on-primary` text | One per view: the page's main action |
| Secondary | `surface`, 1 px `line-strong`, `ink` text | Every other action |
| Quiet | Text only, `primary` text, underline on hover | Cancel and tertiary actions |
| Danger | Secondary shape with `critical` text and edge | Entry point to a destructive action. Only the final confirm step uses a filled `critical`. |

**States.**
- **Hover:** primary goes to `primary-hover`; secondary goes to `sunken`.
- **Pressed:** `translateY(1px)`; motion values belong to the motion engineer.
- **Disabled:** `sunken` ground, `muted` text and `cursor: not-allowed`, not a 45 % opacity wash.
- **Loading:** the width is kept, the label becomes the pending text ("Saving…"), `aria-busy="true"`, and a double submit is blocked (the current `SubmitButton` already does most of this).
- **Icon-only buttons:** `aria-label` plus a tooltip, with a 40 or 44 px target.

### 9.2 Fields

**Layout.** Label above (14 px/600), then the input, then a hint (14 px `muted`), then the error.

**Input.**
- 40 px, or 44 px on a coarse pointer.
- 16 px text, which stops iOS zooming.
- 1 px `line-strong`, `radius-sm`, `surface` ground.
- Read-only fields use the `sunken` ground with no border.

**Optional and required.** Mark optional fields with "(optional)" in the label. Don't use asterisks.

**Errors.**
- Checked on submit, not while typing.
- Shown under the field in `critical` text with an icon.
- `aria-invalid` and `aria-describedby` are set on the input.
- The field's border becomes `critical`.

**Error summary.** On a form with more than four fields, a summary at the top: `role="alert"`, a count, and links to each field. Focus moves to it, or to the first invalid field on short forms.

**Behaviour.** A failed submit keeps what was typed (`ActionForm` already does). The right input types and `autocomplete` values: `email`, `current-password`, `new-password`, `one-time-code` with `inputmode="numeric"`.

**Checkbox and radio.** Native controls styled at 18 px with `radius-xs` and `accent-color: var(--color-primary)`. The whole label is the hit area (at least 40 px tall).

**File input.** Use a "Choose file" secondary button, with the chosen file name and size in a matte line. Upload rules stay as they are.

**Date.** Native `type="date"` for calendar dates. The value is shown as `12 Mar 2027` with `formatCalendarDate`.

### 9.3 Selects

- A native `<select>` with the same metrics as fields and a custom chevron. Native first: it is accessible, works on phones and needs no JavaScript.
- Searchable comboboxes (pickers for drivers, vehicles and locations from M3) must follow the WAI-ARIA combobox pattern. Specify them in M3, not now.

### 9.4 Search and filters

**The filter row.** The existing GET form is kept, because it needs no JavaScript and the URL keeps the filters. The search field comes first, then selects, then one secondary "Show" button.

**Result line.** Under the row, in `muted`: "Showing 12 of 48 vehicles · Clear filters". It shows only when filters are active, and "Clear filters" is a quiet link.

**Narrow screens.** Below 768 px, everything except search collapses into a `<details>` disclosure titled "Filters (2)", with the count of active filters.

**Chips.** Filter chips are not needed in D1. If added later, they use `radius-sm` and never the status plate shape.

### 9.5 Tables

**Structure.** A real `<table>` with a `<caption>` (visually hidden is fine) and `scope="col"`.

**Header.** On the `sunken` ground, 13 px/600 `muted`, sentence case. It is sticky once the list scrolls past the viewport.

**Rows.**
- Minimum height 40 px with a fine pointer, 48 px on a coarse one.
- Hairline `line` dividers and no zebra stripes.
- Row hover is `sunken`. A selected row (from M3) is `primary-subtle`.

**Column order.**
1. The identifier first, as a link in `primary` 600 to the record.
2. Status second, so exceptions scan down one column.
3. Then detail columns.

**Cells.**
- Numbers are right-aligned with tabular figures.
- An empty optional cell shows `—` in `muted`. Reading cells use the No data pattern instead.

**Below 640 px.** Tables of up to six columns turn into **stacked rows**: each row becomes a block with the identifier and status on the first line, then label-and-value pairs, as the approved prototype did. Wider tables scroll sideways inside a container that shows a fade on its edge, with the identifier column sticky. The current approach (a 32 rem minimum width plus hidden columns) is replaced.

**Density target (raise 4).** At 1440 × 900, a list shows at least 15 rows below its header and filters.

**Sorting** (when added) uses header buttons with `aria-sort`. Not in D1 unless already present.

### 9.6 Panels and detail pages

**Panel.** `surface`, 1 px `line`, `radius-md`, padding per §6. Its header is an h2 (`text-heading`) with an optional one-line `muted` intro, and panel actions are aligned right in the header.

**No nesting (raise 3).** Never put a panel in a panel. Inside a panel, sub-sections use an h3 and 24 px of space, or a hairline.

**Details list.** `<dl>` in two columns from 640 px. The label is 14 px `muted` and the value is 15 px `ink` 500 (not bold 700: a page of bold values has no hierarchy).

**Detail page anatomy.**
1. Breadcrumb.
2. Header: identifier as h1, status plate or marks beside it, then the primary action.
3. A summary panel.
4. Panels in task order (documents, odometer, status history).

On 1280 px and wider, the secondary panels (history, audit) may sit in a right column of 360 px.

### 9.7 Disclosures, dialogs, drawers

**Inline first.** The existing `<details>` pattern for archive, change availability and record odometer stays the default. Style it as a full-width row with a chevron, a title, and the form opening in place.

**Dialog**, using native `<dialog>` with `showModal()` (focus trap, Escape, focus returned on close). Only for two cases:
- a destructive confirmation whose consequence must be read;
- an interruption the user must answer, such as the step-up authenticator code if it ever moves out of the inline form.

Layout: `w-dialog`, the title, one paragraph naming the consequence ("Archiving XX 000-000 hides it from lists and pickers. Its history is kept."), and actions on the right: Cancel (quiet), then the confirm button (danger, filled).

**Drawer.** Right side, `w-drawer`, elevation 3, for previewing a record without leaving a list. Not needed in D1, so it is specified here to be consistent at M3. Below 640 px it becomes a full-screen sheet with a visible "Close" button.

### 9.8 Toasts and inline messages

**Inline messages are the default** for form results: the existing `Message` component, restyled.
- An error uses `critical-subtle` with `critical` text, an icon and `role="alert"`.
- A notice uses `success-subtle` with `success` text, an icon and `role="status"`.

**Toasts** are only for confirming an action after a redirect ("Driver added", "Invite sent").

| Property | Rule |
|---|---|
| Position | Bottom right on desktop; bottom centre on phones, above the safe area |
| Look | `raised`, elevation 2, an icon and one sentence |
| Behaviour | `role="status"`, auto-dismiss after 5 s, paused on hover and focus, with a visible "Dismiss" button |
| Limit | One at a time |

Errors are never toasts: they stay where the problem is until fixed.

### 9.9 Identifiers (the stencil rule, from direction B)

- **Container numbers** are shown as `ABCU 123456 7`, with the check digit in a 1 px `line-strong` box (`radius-xs`) and tabular figures. A failed ISO 6346 check shows a signal plate "Check digit doesn't match", which warns and doesn't block.
- **Registrations** are shown exactly as entered, with tabular figures, never reformatted.
- Search tolerates spaces and a missing check digit, as the domain skill says.

### 9.10 Empty, loading and error states

| State | Pattern |
|---|---|
| First run (no records) | A matte panel with one sentence on what this list holds and why it matters, plus the primary action and a secondary one (for example "Import from a spreadsheet"). No illustration. |
| No results after filtering | "No vehicles match these filters." plus a "Clear filters" quiet button. Never the first-run text. |
| Loading | A skeleton matching the page: header, filter row, table header and five row bars in `sunken`. No spinner in the content area. Under reduced motion the skeleton stays static. The current spinner in `(app)/loading.tsx` is replaced. Space is reserved so nothing shifts when data lands. |
| Page error | The existing copy stays ("This page didn't load… Your data is safe."), in a panel with "Try again" (secondary) and "Back to the dashboard" (quiet). |
| Partial or disconnected data (from M7) | A matte panel line plus the Stale or No data pattern per item. Never hide the item. |
| Not permitted | The 403 panel (§8.5). |
| Not found | A plain 404 for other companies' records (rule 1): "We couldn't find that record." plus a link back to the list. Nothing reveals that the record exists. |

---

## 10. App shell

**Contents.** The sidebar, or the phone sheet, holds the following from top to bottom.
1. **Wordmark.**
2. **Company block:** company name (600) and role (`on-shell-muted`). With more than one company, a "Switch company" button opens a menu listing the others; this replaces today's inline select and Switch button.
3. **Navigation groups.** Group labels are 13 px `on-shell-muted`, sentence case. Every item has an icon and a label, and the same permission filtering as today applies.
   - (no label) Dashboard
   - **Fleet:** Vehicles, Trailers, Expiry dates, Import
   - **Directory:** Drivers, Customers, Locations, Subcontractors
   - **Settings:** Company, Members, Document types, Audit log

   The architect's model: navigation is data (`group, href, label, permission, milestone`). An item appears only when its milestone has shipped and the viewer holds its permission.
   - From M3, an **Operations** group (Shipments `/shipments`, Trips `/trips`, Dispatch) is added above Fleet.
   - Later: Containers (M5), Alerts (M6), Insights (M8, M11).
   - There are no greyed-out or "coming soon" items.

   Drivers (M4), customer viewers (M9) and platform admin (M10) get their own shells, not this one.
4. **Foot:** trial line, user name, Your account, Sign out, and (from 1024 px) "Collapse menu".

**Current item.** `shell-raised` fill, `on-shell` text at 600, and `aria-current="page"`. It doesn't rely on colour alone: weight changes too.

**Attention count (optional).** A signal count plate on a nav item, for example Fleet with 3 expired documents, labelled "3 documents need attention". Only if the server can compute it cheaply on each request; the architect and performance engineer decide.

**No desktop top bar in D1.** Global search, notifications and help don't exist yet, and an empty bar would promise them. The page header carries the breadcrumb, title and actions. A top bar arrives with the first real global feature.

| Width | Shell |
|---|---|
| **390** | A sticky top bar, 56 px: "Menu" button (44 × 44, icon plus visible label), current section name (truncated), company initials. The menu opens a **full-height sheet from the left** with the sidebar's full contents, at most 320 px wide. It has a focus trap, closes on Escape and on a scrim tap, and returns focus to the button. Content padding is 16. Tables become stacked rows, and forms are one column with full-width buttons. `scroll-padding-top: 72px`, so focus is never hidden under the bar. |
| **768** | Same as 390: top bar 64 px with the company name shown, content padding 24, and 2-column details lists and forms. Tables show up to six columns before switching to sideways scrolling. No squeezed sidebar. |
| **1024** | Sidebar visible: 248 px expanded, collapsible to a 64 px icon rail. The choice is remembered on this device. Collapsed items show tooltips and keep their accessible names. The work area is about 776 px with padding 24, and secondary panels stack under the main ones. |
| **1440** | Sidebar 248 px, work area padding 32, content up to `w-page` (1280) left-aligned. Detail pages may use the 360 px right column. Lists hit the 15-row density target. |

**Page anatomy (every app page).**
1. Breadcrumb (detail and nested pages only), 14 px `muted`, the last item not a link.
2. Page header: h1, one-line `muted` purpose, and the primary action on the right (under the text below 640 px, full width).
3. Section tabs where a section has sub-pages (Fleet: Vehicles, Trailers, Expiring documents, Import). These are underline tabs: `aria-current`, a 2 px `primary` bar under the current tab and 600 weight. They scroll sideways on phones, never wrap into pill rows.
4. The sample band, if any.
5. The attention summary for this page, if any: one line of plates such as "2 expired · 5 due in 30 days", linking to the filtered list.
6. Filters, then content.

### 10.1 Dashboard information hierarchy for M0 to M2 (architect to confirm)

The dashboard answers only what today's data can answer, in this order:

1. **Needs attention:**
   - expired and due documents by subject;
   - vehicles and trailers out of service or in maintenance, labelled as *set* availability, not the doc 03 availability KPI, which needs trips;
   - data gaps: vehicles with no odometer reading, and depots with no map position;
   - for `users.view`, pending invitations.

   Each line is a plate or mark with a count, and opens the exact filtered list. With nothing to show, it reads in matte: "Nothing needs attention."
2. **Set up your company:** the existing checklist. Each step shows done or not done only if it can be derived from records (for example, at least one location); otherwise it stays a plain list of links.
3. **Your records:** counts of vehicles, trailers, drivers, customers and locations, each linking to its list. Say "Vehicles on record", never "vehicles monitored", which would imply tracking. They are counts, not KPIs, so no n/N is needed.

There are no tiles for shipments, trips, maps, readings or AI. Those arrive with their milestones. Later milestones add, above "Needs attention", what is happening now (trips in progress, from M3 and M4) and, below it, condition and inspection follow-ups (from M6 and M7), keeping the same tier rules.

---

## 11. Motion principles (the motion engineer owns values and implementation)

1. **Motion shows a change of state, and nothing else.** That covers a disclosure opening, the sheet or dialog entering, a toast arriving, a row being added, and a pressed button.
2. **Fast.** Colour and hover changes about 120 ms; disclosures and tabs about 180 ms; sheets, dialogs and toasts enter in about 220 ms and leave faster. Ease-out on entry, with no bounce on operational surfaces.
3. **Never:**
   - page-load choreography or section fade-ins;
   - count-up numbers;
   - looping or pulsing anything, including the Live mark and the plates;
   - parallax or scroll-linked effects;
   - skeleton shimmer under reduced motion.
4. **Instant on purpose.** Focus rings, validation messages and status changes appear immediately.
5. **Interruptible.** A sheet closed mid-open reverses from where it is. Prefer CSS transitions; use Motion for React only where CSS can't do the job (the motion engineer decides; no dependency is implied here).
6. **Reduced motion.** Transforms become opacity or nothing; nothing essential is hidden until an animation runs.

---

## 12. Sign-in, sign-up, verify, invite, MFA and choose company

These are plain, honest forms. The real form is always the first thing that works.

**Below 1024 px.** One column on the `ground`. The wordmark sits above a `surface` panel (`radius-md`, padding 24 below 640 px and 32 from 640, width `w-auth`) holding the h1 (`text-title`), one `muted` sentence, the fields and a full-width primary button.

**From 1024 px.** A two-part screen. The left 40 % is the asphalt `shell` colour with the wordmark and one plain sentence of what SmartFleet does, with no imagery, figures or fleet visuals. The right part centres the same form panel. The asphalt panel is where the post-M12 sign-in story would later live; the form never moves.

**Details.**
- Password fields have a "Show" text toggle button (`aria-pressed`).
- The one-time code is **one** input with `inputmode="numeric"` and `autocomplete="one-time-code"`, not six boxes.
- Sign-in errors stay generic ("That email and password don't match"); rate-limit messages say when to try again.
- **Invite acceptance** first shows, as a matte summary, the company being joined and the role offered, then the form.
- **Choose company** lists companies as full-width rows (name, role), each a button at least 48 px tall.
- **MFA enrolment** shows the QR code on a white tile in both modes (scanners need it), with the manual key in tabular figures and a copy button.

---

## 13. Open decisions

| # | Decision | Owner |
|---|---|---|
| 1 | Approve direction A, or pick B or the usual instead. Impeccable's decision page wasn't served, because no user was present. | Owen (via the lead agent) |
| 2 | Retire the prototype's orange from the interface. Keep it, or not, in the logomark. A neutral mark (ink square, white truck) is my recommendation. | Owen |
| 3 | Switch Manrope to Barlow: the same OFL licence and the same `next/font` self-hosting. Run the two checks in §5 first; Atkinson Hyperlegible Next is the fallback. | Lead agent |
| 4 | Icons: author one inline SVG set in one file (no dependency; matches today), or add `lucide-react` (ISC licence; a new dependency needing approval). I recommend authoring the 25 or so icons D1 needs. | Lead agent |
| 5 | Dashboard contents (§10.1), nav attention counts, and when the trial line escalates to a plate. | Product architect |
| 6 | Status tiers for availability (§8.3), the wording of every label, and the display of registrations and container numbers. | Domain specialist |
| 7 | Dark mode: follow the system only (today), or add a per-user setting on the account page. | Product architect |
| 8 | Impeccable `PRODUCT.md` at the repo root, from a short interview with Owen. This would let later Impeccable runs (critique, audit, finish review) use confirmed product truth instead of inferred. | Lead agent and Owen |

## 14. Mapping from today's tokens (for `frontend-engineer`)

| Today (`globals.css` and components) | Becomes |
|---|---|
| `canvas` | `ground` |
| `panel` | `surface` |
| `line` | `line` (new value), plus `line-strong` for control borders |
| `ink`, `muted` | Same names, new values (§4) |
| `accent` (orange) as button, link and focus colour | `primary` (teal) |
| `accent-ink` | `primary` |
| `accent` in trial and step-up tints | Matte, or `primary-subtle` |
| `--radius-panel` 20 px | `radius-md` 10 px; controls `rounded-xl` go to `radius-sm` 6 px |
| Tailwind `emerald`, `amber` and `red` classes in `Badge`, `Message`, `SampleBanner` and `SubmitButton` | The semantic tokens and the tier rules (§8) |
| Manrope | Barlow (decision 3) |
| Spinner in `(app)/loading.tsx` | Skeleton (§9.10) |
| `DataTable` minimum width plus hidden columns on phones | Stacked rows below 640 px (§9.5) |

## 15. Review findings folded in (lead agent, 20 Dec 2026)

### Product architect
- **Navigation** follows the architect's grouping and data model (§10).
- **No top bar and no global search** in D1. Search arrives with M3, filtered on the server by permission and never matching driver personal fields for roles without `drivers.pii.view`.
- **URLs use the users' words:** `/shipments` and `/trips`. "Trips", not the spec's "Routes".
- **Dashboard** (§10.1): honest M2 contents only. Spec §7 widgets wait for their milestones:
  - active vehicles and trips: M3;
  - inspections: M4;
  - containers: M5;
  - map, KPIs and alerts: M6;
  - AI brief: M11.
- **Already fixed in code:**
  - the "Idle" badge on vehicles is gone (activity is derived from trips: "Activity: No data (trips not yet connected)");
  - Fleet tabs are filtered by permission;
  - the trial wording shows only while the company is on trial.

### Logistics domain specialist
- **Numbers:** one formatter, `src/domain/format.ts`, gives `412,345 km`, `34,000 kg` and `R1,234.56`, independent of the browser's ICU. Missing values show `—`, never 0.
- **Dates:** one style, "20 Dec 2026", and "20 Dec 2026, 14:05" with a time-zone hint on date-time inputs. Today's `formatDate` (long month) changes to the short month in D1.
- **Status words:** "Active" and "Archived" everywhere. Drivers may use "Inactive" if the filter says the same.
- **Dispatch wording:** "Will block dispatch (from the trips release)" until M3 (§8.2).
- **A worst-expiry column**, the direction's signature move applied where managers look first, in D1:
  - the vehicles and trailers lists get a "Documents" column with the worst current expiry state (a plate when expired or due, matte "Valid" otherwise);
  - the drivers list gets the same for credentials, shown only with `drivers.contact.view`.
- **Map position** reads "Manual · entered by {name}, {date}" once the data layer records who set it. Until then, only "Manual".
- **Example data** in hints and templates is obviously fictional (`0XX XXX XXXX`, `XX 000-000`, "Sample Driver").

### For Owen (not design decisions)
These change what the product records, so they belong in the M3 plan or need his call:
1. **Interlinks** are two separately registered trailers (front and rear), each with its own licence disc and COF. Today's single "Interlink" type can't hold both sets of dates. Recommendation: split into front and rear trailer types before M3's combinations.
2. **Licence code and PrDP category** on drivers (EC, C1; G, P, D). M3's "may this driver drive this vehicle" check needs them. Recommendation: add as fields on the licence and PrDP documents in M3.
3. **Starter terminals.** Add City Deep (Johannesburg inland terminal)? Confirm Richards Bay's name, since it is a multi-purpose terminal.
4. **Subcontractor goods-in-transit (GIT) insurance expiry.** Is it in MVP scope?
5. **Driver role** gets its own `/driver` app at M4 and stays out of the office shell. Recommendation: yes.

## 16. Owen's decisions (20 Dec 2026)

| # | Question | Decision |
|---|---|---|
| 1 | Direction | **B, Container stack**, over the recommended A. The design director reworks §4 to §14 for B and must resolve B's risks listed in §3.1. |
| 2 | Orange in the logo | **Dropped**, because it would clash with the status and action colours. |
| 3 | Interlinks | **Split** into front and rear trailers, each with its own licence disc and COF. Planned in M3. |
| 4 | Licence code and PrDP category | **Mandatory for every driver.** Planned in M3, with the "may this driver drive this vehicle" check. |
| 5 | Starter terminals | **City Deep added** (seven terminals). Richards Bay keeps its name. |
| 6 | Subcontractor goods-in-transit insurance expiry | **Open.** Owen is unsure; see `docs/planning/README.md`. |

### What B must resolve while keeping its look
- **Navigation for 11 or more role-dependent sections.** A top bar with section tabs can't hold them. Options: grouped top-bar menus (Fleet, Directory, Settings) with the section tabs below, or a slim left rail kept for wide screens. The architect's groups and data model (§10, §15) still apply.
- **Oxide red as the action colour versus critical red.** They must differ clearly in lightness and in use, or the action colour moves to another painted-container colour (for example deep container blue or green). Status is never colour alone either way.
- **Dark mode in steel grey** must keep panels, rows and plates distinct, with every pair measured as in §4.3.
- **General cargo.** The stencil rule applies to every identifier (registrations, fleet numbers, container numbers), so the look still holds for customers who never move a container.
- **Keep from A:** status in three tiers (plate, marked, matte), no pulsing, at most one plate per row, green only to confirm the user's own action, and the honesty rules in §8.

