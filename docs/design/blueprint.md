# SmartFleet app design blueprint (D1)

> **Direction chosen by Owen, 20 Dec 2026: B, Container stack** (§16). **Approved by Owen, 20 Dec 2026, as the build spec for D1**, after review by the lead agent, product architect and domain specialist. §3.4 and §4 to §14 are rewritten as the build spec for B. §1 to §3.3, §15 and §16 are kept unchanged as the record of how B was chosen. The product architect's and logistics domain specialist's reviews are folded in (§15).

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

### 3.4 Choice: B, Container stack (Owen, 20 Dec 2026)

I recommended A (§3.2). Owen chose B, and the rest of this blueprint is the build spec for B. The scores above stay as the record. The work since then has been to close the gaps that cost B points: navigation, the action colour, dark mode and general cargo (§16).

**Why B can carry the product.**
1. **Its move is the product's subject.** SmartFleet's records are identifiers: registrations, fleet numbers, container numbers and, from M3, shipment and trip references. B sets every one of them the way it is printed in the world. That is a rule, not a decoration, so it holds on every list from M2 onwards.
2. **Its density suits the job.** Dispatchers and fleet managers work on lists. With 36 px rows and visible column rules, a 1440 × 900 screen shows at least 16 rows under the header and filters (§9.5).
3. **It doesn't depend on containers.** The stencil rule covers every identifier, so a company that only moves general cargo still sees the full look (§9.9).

**What B keeps from A.** These are rules, not looks:
- status in three tiers (plate, marked, matte), shown as text plus icon and never as colour alone;
- no pulsing, at most one plate per row, and green only to confirm the user's own action;
- the honesty rules (§8);
- raises 1 to 6 (§3.3), with container blue taking over raise 2's reserved hue for action and selection.

**Direction contract** (Impeccable's format):
- **THESIS.** An operations ledger in painted steel. Every record is set like its physical original, and colour appears only where someone must act. It refuses the category's soft cards, rounded pills and trust-blue gradients.
- **OWN-WORLD.**
  - Colour: steel-grey grounds, a dark steel top bar, white ledger tables with visible rules, and one painted-container blue for actions and selection. Terminal-equipment yellow and critical red appear on plates, for exceptions only.
  - Type: Barlow Semi Condensed for data, Barlow for text.
  - Form: square corners and no shadows at rest.
- **STORY.**
  1. A manager opens Fleet and reads the ledger: registrations set like plates, two yellow plates in the documents column, everything else matte.
  2. They open one record, record the renewed disc, and the plate goes out.
- **FIRST VIEWPORT.**
  1. Dark steel top bar: the mark, the group navigation, then company and account on the right.
  2. A section-tab row under it.
  3. The page header: title, one-line purpose and one blue primary action.
  4. The attention line, if any.
  5. The filter row.
  6. The ledger table.
- **FORM.** My own top-ranked grounded candidate (the pick card), chosen by Owen. Impeccable's roll had assigned A (seed `seed:3c7e8cd06e77882f`).
- **FINISH.** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

**The world stops at four things** (Impeccable, Operate mode): type, palette, density and the stencil move.
- Navigation, tables, forms and dialogs stay standard web controls.
- The ledger is a real `<table>` with 1 px rules, not ruled paper.
- Nothing imitates a terminal screen, a container door or corrugated steel as a texture.

---

## 4. Colour tokens

Names are proposals for Tailwind 4 `@theme` in `src/app/globals.css`; `frontend-engineer` implements them.

**The hues** (OKLCH):
- The greys are steel: hue 248 with chroma of 0.016 or less, so the neutrals lean very slightly towards the action blue.
- The action colour is container blue: L 0.42, C 0.11, h 255. That is darker and much less saturated than the category's trust blue `#2563EB` (L 0.55, C 0.22, h 263).
- Yellow sits at h 90 and red at h 30.
- Nothing is violet.

### 4.1 Light

| Token | Value | Use |
|---|---|---|
| `ground` | `#E3E6E9` | Page ground (light steel) |
| `surface` | `#FFFFFF` | Tables, panels, inputs |
| `band` | `#EEF1F3` | Table header band, read-only fields, disabled controls |
| `hover` | `#F4F6F8` | Row and menu-item hover |
| `raised` | `#FFFFFF` + elevation 2 or 3 | Nav panels, menus, dialogs, toasts |
| `ink` | `#14181D` | Text |
| `muted` | `#515962` | Labels, meta, hints, empty cells |
| `rule` | `#C5CBD2` | Column and row rules, panel edges (decorative) |
| `line-strong` | `#76808A` | Input, checkbox and check-digit box edges (must reach 3:1) |
| `shell` | `#232A31` | Top bar (dark steel), in light mode too |
| `shell-raised` | `#38414B` | Top-bar hover and open group |
| `on-shell` | `#EEF1F3` | Top-bar text; focus ring inside the top bar (`shell-focus`) |
| `on-shell-muted` | `#AAB3BD` | Role and trial line in the top bar |
| `shell-indicator` | `#93BBEA` | 3 px bar under the current group in the top bar |
| `primary` | `#1D4E89` | Container blue: primary button, links, selection, focus |
| `primary-hover` | `#163D6C` | Hover and pressed |
| `on-primary` | `#FFFFFF` | Text on primary |
| `primary-subtle` | `#E2EBF6` | Selected row ground |
| `signal` | `#F5C400` | Yellow plate fill: attention only |
| `on-signal` | `#1B1700` | Text and icon on a signal plate |
| `signal-edge` | `#8C6B00` | 1 px edge of signal plates and of the sample band |
| `warning-ink` | `#765500` | Text of marked warning states |
| `warning-subtle` | `#FFF3C4` | Tint of marked warning states |
| `critical` | `#B42318` | Critical plate fill |
| `critical-text` | `#B42318` | Critical text and icons |
| `critical-edge` | `#B42318` | 1 px edge of critical plates |
| `on-critical` | `#FFFFFF` | Text on a critical fill |
| `critical-subtle` | `#FBE8E6` | Tint of marked critical states, field error ground |
| `success` | `#1C6B45` | Confirms the user's own action only |
| `success-subtle` | `#E4F2EA` | Ground of that confirmation |
| `focus` | `#1D4E89` | Focus ring on light grounds |

### 4.2 Dark (steel, not black)

| Token | Value | | Token | Value |
|---|---|---|---|---|
| `ground` | `#0D1013` | | `primary` | `#7EB0EA` |
| `surface` | `#1B2026` | | `primary-hover` | `#A3C7F1` |
| `band` | `#272E36` | | `on-primary` | `#0A1726` |
| `hover` | `#232A31` | | `primary-subtle` | `#182D45` |
| `raised` | `#2D343D` | | `signal`, `on-signal` | unchanged |
| `ink` | `#E6E9EC` | | `signal-edge` | `#F5C400` |
| `muted` | `#A6AFB9` | | `warning-ink` / `warning-subtle` | `#F0C548` / `#30270E` |
| `rule` | `#3D4650` | | `critical` (fill) | `#C9302C` |
| `line-strong` | `#7A848F` | | `critical-text`, `critical-edge` | `#FF8F85` |
| `shell` | `#1E242B` (1 px `rule` bottom edge) | | `on-critical` | `#FFFFFF` |
| `shell-raised` | `#303841` | | `critical-subtle` | `#3B1816` |
| `on-shell` / `on-shell-muted` | `#EEF1F3` / `#A6AFB9` | | `success` / `success-subtle` | `#5FC892` / `#13301F` |
| `shell-indicator` | `#93BBEA` | | `focus` | `#7EB0EA` |

**How dark mode stays distinct (§16).** It is composed separately, not inverted.
- **Surfaces step up in lightness as they come forward:** ground, then surface, then band, then raised. Every neighbouring pair is at least 0.04 apart in OKLab lightness and at least 1.13:1 in contrast (§4.4).
- **The top bar is lighter than the ground,** with a 1 px rule under it, so it doesn't sink into the page as a black bar would.
- **The header band is lighter than the rows.** In the dark, a header darker than its rows reads as a hole.
- **Rules are slightly stronger** than in light mode: 1.71:1 against the surface.
- **Every panel, menu and dialog has a 1 px `rule` edge.** Shadows barely show on dark grounds, so they are never the only boundary.
- **Critical splits into a fill and a lighter text colour,** because no single red passes as both. The critical plate gets a 1 px `critical-edge`. Without it, the fill drops to 2.63:1 against a selected row.
- **Buttons invert:** blue buttons carry dark text.

### 4.3 The action colour: container blue, not oxide red (§16)

B was drawn with a deep oxide red for actions. I measured it against critical red and moved the action colour to container blue, another common painted-container colour.

| Candidate action colour | Lightness ratio against critical `#B42318` | OKLab distance from critical: normal / protan / deutan / tritan |
|---|---|---|
| Oxide `#8E3B2A` | 1.14 | 7.6 / **2.1** / 5.4 / 8.6 |
| Darkest usable oxide `#7A2E22` | 1.43 | 11.8 / **5.5** / 10.6 / 13.3 |
| **Container blue `#1D4E89`** | 1.28 | 28.2 / 17.6 / 23.8 / 29.9 |
| Container blue, dark-mode fill `#7EB0EA` against `#C9302C` | 2.36 | 33.2 / 35.1 / 26.1 / 36.9 |

(Colour-vision simulation: Machado 2009 at full severity. A distance of about 2 is the threshold of a visible difference.)

**Why blue, not a darker oxide.**
1. **Lightness can't separate them.** To differ "clearly in lightness", meaning about 3:1, an oxide would have to go nearly black-brown and stop reading as paint. Even the darkest usable oxide reaches only 1.43:1.
2. **Red-weak vision loses it.** Under protanopia the usual oxide is 2.1 units from critical red, which is effectively the same colour. Both are solid, square-cornered rectangles in B, so shape doesn't separate them either.
3. **A red "Add vehicle" button weakens the alarm.** It would sit on the same screen as red "Expired" plates and teach that red means "press here".
4. **Blue is the hue furthest from the status hues** (yellow and red), and it survives every type of colour-vision deficiency in the table.
5. **It is not the usual blue:** darker, greyer and painted rather than glowing.

Green was the other container colour considered. It was rejected because it collides with `success`.

**Usage rules that keep the roles apart.**
- **Blue appears only on:**
  - the primary button;
  - links, including the identifier link in a row;
  - the selected row's ground and its 3 px left bar;
  - the current section tab's 3 px bar;
  - the focus ring;
  - checkbox and radio accents.

  It never marks a status.
- **Red appears only on** critical plates and marks, field errors and the final step of a destructive confirmation. That final step is a filled red button inside a dialog that states the consequence. A danger entry button is outlined (§9.1).
- **Yellow appears only on** signal plates, the sample band and the attention count in the top bar. Yellow is never text on a light ground.

### 4.4 Contrast ratios (WCAG 2.x, computed for every pair the rules use)

| Pair | Light | Dark | Needs |
|---|---|---|---|
| ink on ground / surface / band | 14.23 / 17.82 / 15.71 | 15.66 / 13.45 / 11.26 | 4.5 |
| ink on hover / raised / primary-subtle | 16.45 / 17.82 / 14.81 | 11.91 / 10.32 / 11.49 | 4.5 |
| muted on ground / surface / band | 5.67 / 7.11 / 6.26 | 8.59 / 7.38 / 6.18 | 4.5 |
| muted on hover / raised / primary-subtle | 6.56 / 7.11 / 5.90 | 6.53 / 5.66 / 6.30 | 4.5 |
| primary (link) on surface / ground / band | 8.39 / 6.70 / 7.40 | 7.25 / 8.44 / 6.07 | 4.5 |
| primary (link) on hover / primary-subtle | 7.74 / 6.97 | 6.42 / 6.19 | 4.5 |
| on-primary on primary / primary-hover | 8.39 / 10.95 | 7.98 / 10.31 | 4.5 |
| line-strong (control edge) on surface / ground / band | 4.02 / 3.21 / 3.54 | 4.31 / 5.02 / 3.61 | 3.0 |
| focus ring on surface / ground / primary-subtle | 8.39 / 6.70 / 6.97 | 7.25 / 8.44 / 6.19 | 3.0 |
| on-signal on signal | 10.93 | 10.93 | 4.5 |
| signal-edge on surface / band / primary-subtle (plate boundary) | 4.98 / 4.39 / 4.14 | 9.97 / 8.35 / 8.52 | 3.0 |
| warning-ink on surface / band / warning-subtle | 6.84 / 6.03 / 6.15 | 9.98 / 8.35 / 8.99 | 4.5 |
| critical-text on surface / band / critical-subtle | 6.57 / 5.80 / 5.57 | 7.43 / 6.22 / 7.17 | 4.5 |
| on-critical on critical fill | 6.57 | 5.33 | 4.5 |
| critical-edge on surface / band / primary-subtle (plate boundary) | 6.57 / 5.80 / 5.46 | 7.43 / 6.22 / 6.35 | 3.0 |
| success on surface / success-subtle | 6.48 / 5.62 | 7.93 / 6.91 | 4.5 |
| on-shell on shell / shell-raised | 12.79 / 9.14 | 13.79 / 10.47 | 4.5 |
| on-shell-muted on shell / shell-raised | 6.84 / 4.88 | 7.04 / 5.35 | 4.5 |
| shell-indicator on shell; shell-focus ring on shell | 7.28 / 12.79 | 7.85 / 13.79 | 3.0 |
| signal (attention count) on shell | 8.83 | 9.52 | 3.0 |

**Separation of surfaces** (decorative, so WCAG sets no minimum; the targets are mine):

| Pair | Light | Dark | Target |
|---|---|---|---|
| surface against ground | 1.25 | 1.16 | 1.13 or more |
| band against surface | 1.13 | 1.19 | 1.13 or more |
| hover against surface | 1.08 | 1.13 | visible; never the only cue |
| raised against surface | 1.00 (shadow does it) | 1.30 | 1.13 or more in dark |
| rule against surface / band | 1.63 / 1.44 | 1.71 / 1.43 | 1.4 or more |
| primary-subtle (selected) against surface | 1.20 | 1.17 | plus the 3 px left bar and `aria-selected` |
| shell against ground | 11.58 | 1.22 (plus a 1 px rule) | – |

**Banned pairs: never use these** (measured):
- `signal` yellow as text or an icon on a light ground: 1.64 on surface, 1.31 on ground.
- White on `signal`: 1.64.
- Light `primary` as text on the top bar: 1.73. Inside the shell, links use `on-shell`.
- White on the dark-mode `primary` fill: 2.26. Dark buttons use `on-primary`.
- One mode's text colours used in the other mode:
  - dark `primary` on a light surface: 2.26;
  - light `primary` on a dark surface: 1.95;
  - light critical on a dark surface: 2.49;
  - light `success` on a dark surface: 2.53.
- `rule` as the only boundary of a control: 1.63 light, 1.71 dark.
- `muted` on the shell: 2.04. Use `on-shell-muted`.
- `shell-indicator` on a light surface: 1.99. It lives in the top bar only.
- The dark critical fill as a plate's only edge on `band` or `primary-subtle`: 2.58 and 2.63. Add the `critical-edge`.
- Ink on the critical fill: 2.71.
- White on the dark `critical-text` colour used as a fill: 2.21.
- Light `signal-edge` as text: 4.47 on `warning-subtle`. It is an edge colour, not a text colour.
- White on the bright dark-mode red `#E5484D`: 3.91. This is why it isn't used.

**Orange.** The prototype's orange (`#ff5a1f`) is retired from the interface and from the logo (Owen, §16).

### 4.5 The mark (neutral; orange removed)

**Shape.** A square tile (24 × 24 units, radius 2) with three horizontal bars cut out of it:
- the bottom and middle bars are full width;
- the top bar is shorter and aligned left.

It reads as a stack of containers in a tier with one slot open, and as the rows of a ledger. It holds for general cargo too, since a stack of loads is not container-only.

**Geometry** (24-unit grid):

| Bar | Position (x, y) | Size (w × h) |
|---|---|---|
| Bottom | 5, 15.5 | 14 × 3.5 |
| Middle | 5, 10.25 | 14 × 3.5 |
| Top | 5, 5 | 9 × 3.5 |

- Draw it as one path with `fill-rule="evenodd"` in `currentColor`, so the cut-outs show whatever is behind the mark.
- No stencil bridges, gradients or second colour. It should stay legible at 16 px as a favicon: at that size the cut-outs are about 2.3 px and the steel between them about 1.2 px, so `ui-qa-engineer` checks the rendered favicon at 16 and 32 px before it ships.

**Wordmark.** "SmartFleet" in Barlow Semi Condensed 600, 18 px, 8 px after the tile.

**Colour.**
- `on-shell` in the top bar.
- `ink` on the auth screens and in print.
- It never takes `primary`, `signal` or `critical`, so the mark is never mistaken for a status or an action.

**Licence.** Original geometry; no third-party asset.

---

## 5. Typography

**Two widths of one family**, both by Jeremy Tribby under SIL OFL 1.1 (commercial use permitted):

| Family | Weights | Job |
|---|---|---|
| **Barlow Semi Condensed** | 400, 600 | Columns and codes: table cells and headers, identifiers, figures and counts, nav and tab labels, status plates |
| **Barlow** | 400, 500, 600 | Sentences and names: body, headings, form labels, hints, errors, buttons, dialogs |

**Rule of thumb.** If you scan it down a column or read it as a code, it is Semi Condensed. If you read it as a sentence, it is Barlow. The narrower face buys table density and lets the top bar fit five groups at 1024 px (§10).

**How it is served.**
- Through `next/font/google` (`Barlow` and `Barlow_Semi_Condensed`, both present in the installed Next.js), as Manrope is today.
- The files are downloaded at build time and self-hosted, so browsers never contact Google at runtime.
- Latin subset, `display: 'swap'`, `adjustFontFallback` on. Exposed as `--font-text` and `--font-data`.
- Both families are static, so this is five files (Barlow 400, 500 and 600; Semi Condensed 400 and 600). The accessibility and performance engineer measures their weight.
- If builds must not reach the network, the alternative is `next/font/local` with the OFL files and `OFL.txt` committed (decision 3).

**Checks before adoption** (for `frontend-engineer`; not verified here):
1. `font-variant-numeric: tabular-nums` takes effect in both widths.
2. 0 and O, and 1, I and l, are distinguishable at 15 px Semi Condensed 600 in `ABCU 123456 0` and `XX 000-000`.

If either check fails, IBM Plex Sans Condensed (OFL) replaces Semi Condensed for data only. The fallback stack is `ui-sans-serif, system-ui, sans-serif`.

**Result (QA, 20 Dec 2026).** Tabular figures work. The legibility check failed: at 15 px Semi Condensed 600 draws I and l identically, and 0 and O nearly so. The lead agent compared both faces rendered: IBM Plex Sans Condensed 600 separates I, l and 1 (serifed I, tailed l); 0 and O stay close in both, and Plex's slashed zero isn't served by Google's files. So **identifiers only** (`ident`, `ident-lg`, identifier inputs) use IBM Plex Sans Condensed 600 as `font-ident`; every other data use keeps Barlow Semi Condensed, so B's look is unchanged. One more file (latin, 600).

**Scale.** A fixed rem scale, ratio about 1.2, with no fluid sizes.

| Token | Face | Size / line height | Weight | Use |
|---|---|---|---|---|
| `text-title` | Barlow | 26 / 32 (22 / 28 below 640 px) | 600, tracking −0.01em | Page title (h1), one per page |
| `text-heading` | Barlow | 20 / 26 | 600 | Panel title (h2) |
| `text-subheading` | Barlow | 16 / 22 | 600 | h3, dialog and nav-panel titles |
| `text-body` | Barlow | 16 / 24 | 400 | Running text and input text (never below 16 in inputs) |
| `text-ui` | Barlow | 15 / 20 | 500 | Buttons, form labels |
| `text-small` | Barlow | 14 / 20 | 400 | Hints, meta, field errors |
| `data` | Semi Condensed | 15 / 20 | 400 | Table cells, values in detail lists |
| `data-head` | Semi Condensed | 13 / 16 | 600 | Table headers, nav-panel group labels. The floor: nothing smaller. |
| `ident` | Semi Condensed | 15 / 20 | 600, +0.02em, tabular | Identifiers (§9.9) |
| `ident-lg` | Semi Condensed | 26 / 32 | 600, +0.02em, tabular | An identifier used as the h1 of a detail page |
| `figure` | Semi Condensed | 28 / 32 | 600, tabular | Dashboard counts |
| `nav` | Semi Condensed | 15 / 20 | 400; 600 when current | Top-bar groups, section tabs |
| `plate` | Semi Condensed | 14 / 18 | 600 | Status plates and marks |

**Rules.**
- Sentence case everywhere and no tracked capitals ("Sample data", not "SAMPLE DATA"). Identifiers keep the capitals they carry as data; the interface never uppercases text for style.
- Figures are tabular wherever numbers line up.
- Prose is at most 72ch wide.
- Hierarchy comes from size and weight only, and headings are never coloured.
- Units stay on the same line as their number, from the one formatter in `src/domain/format.ts`:
  - `412,345 km`, `34,000 kg`, `R1,234.56`;
  - dates as `20 Dec 2026` and `20 Dec 2026, 14:05` (short month) in Africa/Johannesburg;
  - a missing value shows `—` and is never shown as 0.

---

## 6. Spacing, radius, elevation

**Spacing** is on a 4 px base: 2, 4, 8, 12, 16, 20, 24, 32, 40, 48. Use Tailwind's own steps; no one-off values. B is denser than A.

| Context | Value |
|---|---|
| Field label to input | 6 |
| Between fields | 16 (20 in two-column forms) |
| Inside a panel | 16; 20 from 1024 |
| Between panels and page sections | 20 (24 at 1440) |
| Page header to content | 16 |
| Table cell padding | 8 horizontal, 8 vertical (row height in §9.5 wins) |
| Work-area side padding | 16 below 640, 24 from 640, 32 from 1440 |
| Space above a heading | more than below it, always |

**Radius.** Square.

| Token | Value | Use |
|---|---|---|
| `radius-0` | 0 | Tables, the top bar, tabs, the check-digit box, the sample band |
| `radius-xs` | 2 | Buttons, inputs, selects, checkboxes, status plates, the registration frame, the mark's tile |
| `radius-sm` | 4 | Panels, nav panels, menus, dialogs, the sheet's inner edge, toasts |

- There is no pill shape anywhere.
- Avatars are replaced by an initials square (`radius-xs`).

**Elevation.** No shadows at rest: tables and panels separate from the ground by tone and a 1 px `rule`.

| Level | Use | Light | Dark |
|---|---|---|---|
| 0 | Tables, panels, top bar | none | none (1 px `rule` edge) |
| 1 | Sticky table header, sticky identifier column once scrolled | 1 px `line-strong` edge on the scrolled side | same |
| 2 | Nav panels, menus, select lists, toasts | `0 2px 8px rgb(20 24 29 / .14), 0 1px 2px rgb(20 24 29 / .10)` plus 1 px `rule` | `raised` ground plus 1 px `rule`; shadow `0 2px 8px rgb(0 0 0 / .40)` |
| 3 | Dialogs, the phone nav sheet, drawers | `0 12px 32px rgb(20 24 29 / .22), 0 2px 6px rgb(20 24 29 / .10)`, scrim `rgb(13 16 19 / .52)` | `raised`, 1 px `rule`, scrim `rgb(0 0 0 / .64)` |

No glows, no glass and no corrugated or metal textures.

---

## 7. Layout widths and breakpoints

| Token | Value | Use |
|---|---|---|
| `w-list` | full work area, up to 1600 px | Ledger list pages (B's full-width tables) |
| `w-page` | 1280 px | Detail pages; a 360 px right column from 1280 |
| `w-form` | 640 px | Create and edit forms |
| `w-read` | 72ch | Prose (settings explanations, legal notes) |
| `w-auth` | 400 px | Auth form column |
| `w-dialog` | 480 px | Dialogs |
| `w-drawer` | 480 px | Right drawers (from M3); full screen below 640 |
| `w-navpanel` | 240 to 320 px | Group panels under the top bar |

Breakpoints are Tailwind's defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). The full top-bar navigation appears at `lg`; below it, the Menu sheet.

**List and detail split (B's composition; not in D1).** B keeps the list visible beside an open record. This needs a shared layout per section and a second list query on every detail page. So:
- **D1** ships detail as its own page: breadcrumb, then "Back to vehicles", which keeps the list's filters. The list passes a `from` value; the detail page accepts it only if it is a known list path plus a query string, and otherwise links to the plain list (no open redirect). The drivers list leaves its search out of `from`, keeping only the Active/Inactive filter: a driver search is usually a name, which shouldn't spread into more URLs, history and logs (security review, 21 Dec 2026).
- **From M3,** the split is built for Trips and Dispatch, where moving between records is the job. It works from 1280 px: a 480 px compact ledger (identifier, status and one column, never a driver's phone or ID number) on the left and the record on the right. `/trips/[id]` stays a full page that can be linked to directly.
- The split comes back to Fleet only if use shows the need.

Decision 7 (§13).

---

## 8. Status and provenance patterns

### 8.1 The three tiers (from A, set in B's materials)

| Tier | Meaning | Look |
|---|---|---|
| **Plate** | Someone must act | Solid fill: `signal` with `on-signal`, or `critical` with `on-critical`. 1 px edge (`signal-edge` or `critical-edge`), `radius-xs`, `plate` type, icon plus text, 2 px × 6 px padding. Like a hazard placard. |
| **Marked** | Notable known state; no action due | Tint (`warning-subtle` or `critical-subtle`) with coloured text (`warning-ink` or `critical-text`), icon plus text, no edge |
| **Matte** | Normal or neutral | No fill. `ink` or `muted` text plus icon. |

**Rules.**
- At most one plate per table row.
- A plate never pulses, blinks or animates in.
- "Fine" is matte: a list where everything is valid has no colour in its status column.
- `success` green only confirms the user's own action ("Vehicle added"), never a steady state.
- A plate is never blue. Blue means "you can act here" (§4.3); plates mean "this needs acting on".

**Icons.**
- One stroke set: a 16 px box, 1.75 px stroke, square caps and mitred joins to match B's corners, `currentColor`, `aria-hidden`.
- The text beside the icon carries the meaning.
- Shapes differ by meaning, so the meaning survives greyscale and every kind of colour-vision deficiency.

### 8.2 Document expiry (labels from `src/domain/dates.ts`)

| State | Tier | Icon | Text |
|---|---|---|---|
| Expired | Critical plate | Octagon with a cross | "Expired 3 days ago" / "Expired yesterday" |
| Due (inside the warning window) | Signal plate | Triangle with an exclamation mark | "Expires today" / "Expires tomorrow" / "Expires in 12 days" |
| Valid | Matte | Check | "Valid"; detail pages show "Valid until 12 Mar 2027" through the date formatter (a new string in `dates.ts`) |
| No expiry date | Matte, muted | Circle with a dash | "No expiry date" |

**Dispatch wording.** Until dispatch exists (M3), the screen mustn't claim a check that isn't running:
- An expired document whose type blocks dispatch adds a lock icon and "Will block dispatch once trips are switched on" in `muted` under the plate. From M3 it reads "Blocks dispatch".
- Valid documents carry no dispatch line; it would be noise on every row.
- Where blocking is optional for the type (such as goods-in-transit insurance, §16 row 10), the line appears only when the company has turned blocking on.

**Documents column.** The worst-expiry column from §15 appears on the vehicles and trailers lists, only to viewers with `fleet.view` (Finance opens these lists with `fleet.costs.view` alone and doesn't see it). The drivers list shows it for credentials, only to viewers with `drivers.contact.view`. From M3 the subcontractors list shows it too, for the "Goods-in-transit (GIT) insurance" type (§16 row 10).

### 8.3 Availability (`AVAILABILITY_LABELS`)

| State | Tier | Icon | Text |
|---|---|---|---|
| Operational (code value `available`) | Matte | Circle with a check | "Operational" (renamed from "Available" by Owen, so a truck on a trip doesn't read as free to load) |
| In maintenance | Marked warning | Wrench | "In maintenance" |
| Out of service | Marked critical | Circle with a slash | "Out of service" |

Availability is set by a person, so it is known, not an alarm. On detail pages a marked state shows who set it, when and why: "Out of service since 18 Dec 2026 · {reason}". It becomes a plate only where it causes a conflict, such as a dispatch conflict from M3. The domain specialist confirms this.

Record status reads "Active" or "Archived" everywhere. Drivers may use "Inactive" if their filter says the same.

### 8.4 Data provenance (rule 2)

| State | Tier | Icon | Text (always with its time or source) |
|---|---|---|---|
| Live | Matte, `ink` | Dot with two arcs | "Live · 2 min ago". Only from a configured, validated integration. **No pulse, no animation, and not blue**, so it never looks like a link or an action. |
| Manual | Matte | Pencil | "Manual · A. Sample, 14:05". For master data entered before who and when were recorded, only "Manual". Readings (from M5) always carry who and when; the plain fallback never applies to them. |
| Stale | Signal plate | Clock with an exclamation mark | "Stale · last reading 3 h ago" |
| Sample | Marked warning, **dashed** 1 px `signal-edge` | Dashed square | "Sample" on the row, plus the page band |
| No data | Matte, muted | Empty circle | "No data". In a reading cell, never a bare `—` and never 0. |

**The sample band.**
- A full-width `signal` band under the section tabs, `radius-0`, with a dashed 1 px `signal-edge` top and bottom.
- `on-signal` text: "Sample data: some records on this page are examples, not your fleet."
- `role="note"`, shown whenever any visible row has `is_sample = true`.
- Each sample row also carries the "Sample" mark in its identifier cell.

### 8.5 Page-level notices

| Notice | Look |
|---|---|
| Trial | A matte line in the top bar's company control: "Owner · Free trial, 9 days left". Once the trial has ended it reads "Free trial ended 3 Jan 2027", never "today left". It also appears in the phone sheet. No band across every page. It stays matte until billing exists (M10), and nothing is blocked when a trial ends before then (Owen, §16 row 13). From M10: viewers with `billing.manage` get a signal plate from 7 days left (or doc 04's number) and while payment is past due; read-only or suspended gets a critical plate; every role gets a matte notice that trips in progress and PODs carry on. |
| Archived record | A matte notice under the page header: archive icon, date and reason, and the existing restore wording. |
| Permission denied (403) | A matte panel with a lock icon. The existing copy, which names the permission and who can grant it, stays. |

---

## 9. Component rules

Every interactive component has default, hover, focus-visible, active, disabled, loading and error states.

**Focus** is a 2 px ring with a 2 px offset:
- `focus` on light and dark grounds;
- `shell-focus` inside the top bar.

It is never animated and never removed.

### 9.1 Buttons

| Property | Rule |
|---|---|
| Height | 36 px with a fine pointer (it matches the rows), 44 px on `(pointer: coarse)` |
| Shape | `radius-xs`, `text-ui`, 14 px side padding, optional icon on the left |
| Text | A verb and an object, sentence case: "Add vehicle", "Archive trailer", "Send invite" |

| Variant | Look | Use |
|---|---|---|
| Primary | `primary` fill, `on-primary` text | One per view: the page's main action |
| Secondary | `surface`, 1 px `line-strong`, `ink` text | Every other action |
| Quiet | `primary` text, underline on hover | Cancel and tertiary actions |
| Danger | Secondary shape with `critical-text` and a `critical-edge` | Entry point to a destructive action |
| Danger confirm | `critical` fill, `on-critical` text | Only the last step, inside the dialog that names the consequence; that dialog's one filled button |

**States.**
- **Hover:** primary goes to `primary-hover`; secondary goes to `hover`.
- **Pressed:** `translateY(1px)`.
- **Disabled:** `band` ground, `muted` text and `cursor: not-allowed`, not an opacity wash.
- **Loading:** the width is kept, the label becomes the pending text ("Saving…"), `aria-busy="true"`, and a double submit is blocked (the current `SubmitButton`).
- **Icon-only buttons:** `aria-label` plus a tooltip, with a 36 or 44 px target.

### 9.2 Fields

- **Layout:** label (`text-ui`) above, then the input, then a hint (`text-small`, `muted`), then the error.
- **Input:** 36 px (44 px coarse), 16 px Barlow, 1 px `line-strong`, `radius-xs`, `surface` ground. Read-only fields use `band` with no border.
- **Identifier inputs** (registration, fleet number, container number) type in `ident` style and keep what was typed.
- **Optional fields** say "(optional)" in the label. No asterisks.
- **Errors:**
  - checked on submit, not while typing;
  - shown under the field in `critical-text` with an icon;
  - the border becomes `critical-edge`;
  - `aria-invalid` and `aria-describedby` are set.
- **Error summary:** forms with more than four fields get one at the top: `role="alert"`, a count, and links to each field. Focus moves to it, or to the first invalid field on short forms.
- **Kept as they are:** a failed submit keeps what was typed (`ActionForm`), and autocomplete values (`email`, `current-password`, `new-password`, `one-time-code` with `inputmode="numeric"`).
- **Checkbox and radio:** native controls at 18 px, `radius-xs`, `accent-color: var(--color-primary)`. The label is the hit area, at least 36 px tall.
- **File input:** a "Choose file" secondary button, with the file name and size in a matte line.
- **Date:** native `type="date"`, shown as `12 Mar 2027`. Date-time inputs carry the hint "South African time (SAST)".

### 9.3 Selects

- A native `<select>` with field metrics and a square chevron.
- Searchable comboboxes (drivers, vehicles and locations from M3) follow the WAI-ARIA combobox pattern and are specified in M3.

### 9.4 Search and filters

- **Filter row:** the existing GET form, in this order: search, then selects, then one secondary "Show" button. The URL keeps the filters.
- **Result line:** under the row, in `muted`: "Showing 12 of 48 vehicles · Clear filters". It shows only while filters are active.
- **Below 768 px:** everything except search goes into a `<details>` titled "Filters (2)".
- **Filter chips:** not in D1. If added, they are `radius-xs` with a remove button, never the plate look.

### 9.5 Tables: the ledger

**Structure.** A real `<table>` with a `<caption>` (it may be visually hidden) and `scope="col"`.

**Look.**
- An outer 1 px `rule`, 1 px `rule` **column rules** and row rules, and no zebra stripes.
- The header is on `band` in `data-head` (`muted`), sentence case, with a 1 px `line-strong` rule under it. It is sticky once the list scrolls.

**Rows.**
- 36 px with a fine pointer, 44 px on a coarse one.
- Hover is `hover`.
- A selected row (from M3) gets `primary-subtle`, a 3 px `primary` bar on its left edge and `aria-selected`.

**Column order.**
1. The identifier first, in `ident` style as a `primary` link. It is sticky when the table scrolls sideways.
2. Status second (the Documents or Availability column), so exceptions scan down one column.
3. Then detail columns.

**Cells.**
- `data` style.
- Numbers right-aligned with tabular figures, units in the cell (`412,345 km`).
- An empty optional cell shows `—` in `muted`; reading cells use No data instead.

**Density target.** At 1440 × 900, at least 16 rows are visible under the header and filters.

**Below 640 px.** Tables of up to six columns become **stacked rows**:
- each record is a block between two rules;
- the identifier and status share the first line;
- label and value pairs follow in two columns.

Wider tables scroll sideways inside a wrapper with an edge fade, keeping the identifier column sticky.

**Sorting** (when added): header buttons with `aria-sort` and a square caret.

### 9.6 Panels and detail pages

**Panel.** `surface`, 1 px `rule`, `radius-sm`, padding per §6.
- An h2 (`text-heading`) with an optional one-line `muted` intro.
- Panel actions on the right.
- Never a panel inside a panel. Inside one, sub-sections use an h3 and 20 px of space or a rule.

**Details list.** A `<dl>` in two columns from 640 px.
- Labels are `text-small` `muted`.
- Values are `data` `ink`, or `ident` for identifiers.

**Detail page anatomy.**
1. Breadcrumb.
2. Header:
   - the identifier as the h1 in `ident-lg`, with a registration in its plate frame (§9.9);
   - the record's name or type under it in `muted`;
   - the status plate or mark beside it;
   - the primary action on the right.
3. A summary panel.
4. Panels in task order (documents, odometer, status history).

From 1280 px, the history and audit panels may move to a 360 px right column.

### 9.7 Disclosures, dialogs, drawers

**Inline first.** The existing `<details>` pattern (archive, change availability, record odometer) stays the default. It is drawn as a full-width row between rules: a square chevron and a title, with the form opening in place.

**Dialog.** Native `<dialog>` with `showModal()`, only for:
- a destructive confirmation whose consequence must be read: "Archiving XX 000-000 hides it from lists and pickers. Its history is kept.";
- an interruption the user must answer.

Layout: `w-dialog`, `radius-sm`, the title, one paragraph, and actions on the right (Cancel as quiet, then the danger confirm).

**Drawer.** Right side, `w-drawer`, elevation 3. Specified for M3; not needed in D1.

### 9.8 Toasts and inline messages

**Inline messages** are the default for form results, using the existing `Message` component:
- an error: `critical-subtle`, `critical-text`, an icon and `role="alert"`;
- a notice: `success-subtle`, `success`, an icon and `role="status"`.

**Toasts** only confirm an action after a redirect ("Driver added").
- **Position:** bottom right; on phones, bottom centre above the safe area.
- **Look:** `raised`, elevation 2, `radius-sm`.
- **Behaviour:** `role="status"`, 5 s, paused on hover and focus, a "Dismiss" button, one at a time.

Errors are never toasts.

### 9.9 Identifiers: the stencil rule (B's signature, for every kind of cargo)

Every identifier is set in `ident`. It is segmented only where its real-world format defines segments, and it is never reformatted beyond that.

| Identifier | Shown as | Treatment |
|---|---|---|
| Container number | `ABCU 123456 0` (format: owner code and category, serial, check digit) | Owner code and category, serial, then the check digit in a 1 px `line-strong` box (`radius-0`, 0.2em side padding, same text colour), as real containers print it. A failed ISO 6346 check warns and doesn't block: "Check digit doesn't match. Check the number on the container." It is a signal plate on forms and detail pages, and a marked warning in lists, so a row never carries two plates. Rendered examples use `ABCU 123456 0`, whose check digit is valid. |
| Vehicle and trailer registration | `XX 000-000`, exactly as entered | `ident`. In a detail h1, and in combination displays (truck plus trailers, from M3), it sits in a plate frame: 1 px `line-strong`, `radius-xs`, 2 × 6 px padding. The frame is never filled, and never yellow or white, so it doesn't imitate a number plate or read as a signal. Tables don't frame it, because the column rules already do. Never reformatted, since provincial formats vary. |
| Fleet number | `H07`, as entered (often letters plus digits) | `ident` in `ink`, not muted, after the registration: `XX 000-000 · Fleet no. H07`. Dispatchers call trucks by fleet number, so from M3 pickers and combination displays lead with it when there is one: `H07 · XX 000-000 + XX 000-000`. |
| Shipment, trip, POD and seal references (M3 to M5) | Formats are set by each milestone's plan | Segmented only if that format defines segments. Customer references are shown as entered. |

**Behaviour.**
- The segment spaces are real characters, so copying gives `ABCU 123456 0`.
- The box is a CSS border on a span, so screen readers read the number plainly.
- Search tolerates missing spaces and a missing check digit (domain skill).

**General cargo (§16).** A company that never moves a container still sees the signature on every list's first column:
- registrations and fleet numbers on vehicles and trailers;
- from M3, shipment and trip references;
- cargo lines identified by the shipment reference, then the customer's order number and the waybill or delivery note number, with description, packages and mass (`34,000 kg`). For general freight, the signed delivery note is the POD.

Container-only fields and screens appear only where a unit is a container. The Containers section (M5) stays out of the navigation until the company records its first container unit (Owen, §16). It appears by itself after that; there is no setting.

### 9.10 Empty, loading and error states

| State | Pattern |
|---|---|
| First run (no records) | A matte panel: one sentence on what the list holds and why it matters, then the primary action and a secondary one ("Import from a spreadsheet"). No illustration. |
| No results after filtering | "No vehicles match these filters." plus a "Clear filters" quiet button |
| Loading | A skeleton of the page: header, filter row, the table header band and eight row bars with their rules, in `band`. No spinner in content; static under reduced motion. Space is reserved so nothing shifts. Replaces the spinner in `(app)/loading.tsx`. |
| Page error | The existing copy ("This page didn't load… Your data is safe.") in a panel, with "Try again" (secondary) and "Back to the dashboard" (quiet) |
| Partial or missing data (readings from M5, positions from M6) | A matte panel line, plus Stale or No data per item. Never hide the item. |
| Not permitted | The 403 panel (§8.5) |
| Not found | "We couldn't find that record." plus a link back to the list. It never reveals that another company's record exists. |

---

## 10. App shell: a two-tier top bar (resolves B's navigation risk)

**The problem.** B has no sidebar, but there are more than 11 role-dependent destinations, and more arrive with each milestone. A single row of tabs can't hold them.

**The answer.** Navigation is two tiers, both standard web patterns:
1. **Groups** in the dark steel top bar.
2. **Sections** as tabs under it.

Each group in the top bar opens a small panel listing its sections, so every destination the user may open is visible within one click.

### 10.1 Navigation data (the architect's model)

Navigation is data: `{ group, href, label, icon, anyOf: Permission[], match: string[], visibleWhen? }`.
- `anyOf` because today's checks are OR-ed (`fleet.view` or `fleet.costs.view`). `match` lists the paths that make the item current. `visibleWhen` is a data condition, such as Containers' first container unit.
- An item is added when its route ships; there is no milestone flag at runtime.
- The same predicate is exported for the page guards, so the navigation and the 403 checks can't drift apart.
- An item appears only when the viewer holds one of its permissions.
- There are no greyed-out or "coming soon" items.
- A group with no permitted items doesn't appear.
- A group with exactly one permitted item renders as a plain link to it.

| Group | Sections (D1) | Later |
|---|---|---|
| Dashboard (a link, no panel) | – | – |
| **Operations** | – (appears at M3) | Shipments `/shipments`, Trips `/trips`, Dispatch (M3); Containers (M5, shown once the company has recorded a container unit; derived from data, never a hand-set flag) |
| **Fleet** | Vehicles, Trailers, Expiring documents, Document types (`/fleet/document-types`, redirected from `/settings/document-types`), Import | Inspections and Defects (M4), Maintenance (M7), Fuel and expenses (M7, `expenses.view`, so Finance gets Fleet) |
| **Directory** | Drivers, Customers, Locations, Subcontractors | – |
| **Settings** | Company, Members, Audit log | Billing and AI usage (M10, M11, `billing.view`); Data and privacy (M12, `org.export` or `dsr.manage`) |
| Insights | – | Reports (M8), Daily brief (M11) |
| Alerts | – | From M6: a top-bar item on the right with a count plate, not a group |
| Search | – | Undated (decision 16). If added: a field on the right of the top bar, filtered on the server by permission |

Drivers (M4), customer viewers (M9) and platform admin (M10) get their own shells. M9 adds no group: portal users are managed on the customer's detail page, and POD share links live on the shipment.

**Containers.** Shown when an indexed EXISTS finds any container unit or container record inside `withTenant`, archived included and sample rows excluded, so the section never disappears again. The action that records the first container revalidates the layout. Hiding the link is not access control: `/containers` still works for permitted users, with an empty state. The shipment unit form always offers the Container type, so a first container can be recorded.

**Permissions still to add.** View permissions for inspections, defects and maintenance don't exist yet; they are needed before M4 and M7.

### 10.2 Tier 1: the top bar (from 1024 px)

The top bar is `shell`, 52 px tall, full width and sticky. From left to right:

1. **Mark and wordmark** (§4.5), linking to the dashboard. From 1024 to 1279 px only the mark shows; the link keeps the accessible name "SmartFleet, dashboard".
2. **Groups.** Each is `nav` type in `on-shell`, padded 12 px each side, with a square chevron.
   - Each group is a native `<details name="primary-nav">` whose `<summary>` is the group name. This works without JavaScript, and the shared `name` keeps one panel open at a time.
   - A small client component adds three things: Escape closes the panel and returns focus to its summary; a click outside closes it; navigating closes it.
   - The panel is `raised`, elevation 2, `radius-sm`, `w-navpanel`, and opens under the group, starting at its left edge. It is positioned absolutely, so the bar must not clip it: no `overflow: hidden` on the bar. It holds a list of links (icon plus label, 36 px rows) and is not `role="menu"`.
   - **Current group:** `on-shell` at 600, a 3 px `shell-indicator` bar along the bar's bottom edge, and `aria-current="true"` on the summary.
   - **Hover and open:** `shell-raised`.
3. **Right cluster.**
   - **Company control:** a `<details>` whose summary shows two lines. The first is the company name (600, truncated at 200 px, full name in `title`). The second, in `on-shell-muted`, is the role and the trial line ("Owner · Free trial, 9 days left").
     - Its panel holds "Switch company" (the other companies as form buttons, at least 36 px each) and "Company settings" (if permitted).
     - It replaces today's inline select and Switch button.
   - **Account control:** an initials square ("AS" for A. Sample), 32 px, `radius-xs`, `shell-raised` fill, with the accessible name "Account: A. Sample".
     - Its panel shows the name and email (`muted`) and "Your account", then "Sign out" below a rule (kept apart from ordinary items).
   - **No attention counts on groups.** The layout doesn't re-render on client navigation, so a count would stay stale after the action that fixes it, it would repeat the dashboard, and it would show yellow to roles that can't act. From M6 the only count in the top bar is Alerts.

**Width check at 1024 px.**

| Part | Width |
|---|---|
| Available (1024 minus 2 × 24 padding) | 976 px |
| Mark | 40 px |
| Five groups (Dashboard, Operations, Fleet, Directory, Settings) in Semi Condensed | about 500 px |
| Right cluster | about 240 px |
| **Total in D1** | **about 780 px** |

Later items: Insights (M8), Alerts (M6) and, if it is ever added, Search would take an owner's bar to about 1,050 px. So **below 1280 px, Search is an icon button** (with an accessible name) that opens the field, and Alerts is an icon with its count.
- If a company's name or a later group pushes the bar past its width, the company name truncates first.
- If that isn't enough, the bar drops to the Menu-sheet layout.

The bar never wraps onto two lines.

### 10.3 Tier 2: section tabs

- **Row:** directly under the top bar, 40 px, `surface` with a 1 px `rule` under it, `radius-0`.
- **Contents:** the current group's sections, as links styled as tabs (`nav` type, `muted`), not ARIA tabs.
- **Current tab:** `ink` at 600, a 3 px `primary` bar under it, and `aria-current="page"`.
- **Narrow screens:** the row scrolls sideways with an edge fade, and never wraps into pill rows.
- **Pages without a group** (Dashboard, Your account) have no tier 2.

### 10.4 Below 1024 px

| Width | Shell |
|---|---|
| **390** | A sticky `shell` top bar, 56 px. On the left, a "Menu" button (44 × 44, icon plus visible label). Then the current group's name (truncated) and, on the right, the initials square. Tier 2 sits under it. "Menu" opens a **full-height sheet from the left**, at most 320 px wide, as a `<dialog>` (focus trap, Escape, scrim tap, focus returned to the button). The sheet holds the company block (with switching), every group expanded with its sections, then Your account and Sign out. Content padding is 16. Tables become stacked rows, and forms are one column with full-width buttons. `scroll-padding-top: 112px` (bar plus tabs), so focus is never hidden. |
| **768** | As 390, with the company name shown in the bar. Content padding is 24. Details lists and forms use two columns, and tables show up to six columns before scrolling sideways. |
| **1024** | Tier 1 in full (§10.2) with mark only, and tier 2 under it. Work-area padding is 24, and secondary panels stack under the main ones. |
| **1440** | Mark and wordmark, work-area padding 32. Lists run full width (`w-list`) and meet the 16-row target. Detail pages use `w-page` with the 360 px right column. |

### 10.5 Page anatomy (every app page)

1. Top bar, then section tabs (if the page has a group).
2. The sample band, if any.
3. Breadcrumb (detail and nested pages only), `text-small` `muted`, the last item not a link.
4. Page header: h1, a one-line `muted` purpose, and the primary action on the right (under the text and full width below 640 px).
5. The attention line, if any: one line of plates such as "2 expired · 5 expiring within {window} days", each linking to its filtered list. The window is the company's own setting (default 30), never hard-coded.
6. Filters, then content.

### 10.6 Dashboard information hierarchy for M0 to M2 (architect to confirm)

The dashboard answers only what today's data can answer, in this order:

1. **Needs attention.** A ledger of lines, each a plate or mark with a `figure` count, opening the exact filtered list:
   - expired and due documents by subject;
   - vehicles and trailers out of service or in maintenance, labelled as set availability;
   - data gaps: vehicles with no odometer reading, and depots with no map position;

   Every line needs the permission of the list it opens; a line the viewer can't open is left out, not shown as 0. Driver credentials need `drivers.contact.view`. Data-gap lines are matte, listed last, and shown only with `fleet.manage` or `locations.manage`.

   With nothing to show, it reads in matte: "Nothing needs attention."
2. **Set up your company.** The existing checklist, plus pending invitations for viewers with `users.view` (admin work, not operations). A step shows done or not done only where records prove it. Until the driver app exists (M4), the invite step says "Invite your dispatchers and fleet manager", not "and drivers".
3. **Your records.** Counts of vehicles, trailers, drivers, customers and locations (`figure` type, each linking to its list, sample rows not counted), labelled "Vehicles on record", never "vehicles monitored".

No tiles for shipments, trips, maps, readings or AI until their milestones. Later:
- "Happening now" (M3 and M4) goes above Needs attention;
- condition and inspection follow-ups (M6 and M7) go below it.

The tier rules stay the same.

---

## 11. Motion principles (the motion engineer owns values and implementation)

1. **Motion shows a change of state, and nothing else:** a nav panel or disclosure opening, the sheet or a dialog entering, a toast arriving, a row being added, a pressed button.
2. **Fast and square.**
   - Colour and hover changes: about 120 ms.
   - Nav panels and disclosures: about 150 ms (opacity plus a 4 px drop).
   - Sheets, dialogs and toasts: enter in about 200 ms, leave faster.
   - Ease-out, no bounce and no overshoot, in keeping with B's hard edges.
3. **Never:**
   - page-load choreography or section fade-ins;
   - count-up numbers;
   - looping or pulsing anything, including Live and the plates;
   - parallax or scroll-linked effects;
   - skeleton shimmer under reduced motion.
4. **Instant on purpose.** Focus rings, validation messages, status changes, and the current-tab and current-group bars (they don't slide between items).
5. **Interruptible.** A sheet closed while opening reverses from where it is. Prefer CSS transitions; Motion for React only where CSS can't do the job (no dependency is implied here).
6. **Reduced motion.** Transforms become opacity or nothing, and nothing essential waits for an animation.

---

## 12. Sign-in, sign-up, verify, invite, MFA and choose company

Plain, honest forms. The real form is always the first thing that works.

**Below 1024 px.** One column on `ground`: the mark and wordmark in `ink`, then a `surface` panel (`radius-sm`, 1 px `rule`, padding 24, or 32 from 640, `w-auth`) holding:
- the h1 (`text-title`);
- one `muted` sentence;
- the fields;
- a full-width primary button.

**From 1024 px.** A two-part screen.
- **Left 40 %:** the `shell` steel panel with the mark, the wordmark and one plain sentence on what SmartFleet does, describing only what has shipped. No imagery, figures or fleet visuals.
- **Right:** the form panel, centred.

The steel panel is where the post-M12 sign-in story would live; the form never moves.

**Details.**
- Password fields have a "Show" toggle (`aria-pressed`).
- The one-time code is one input (`inputmode="numeric"`, `autocomplete="one-time-code"`).
- Sign-in errors stay generic, and rate-limit messages say when to try again.
- **Invite acceptance** first shows, as a matte summary, the company and the role offered.
- **Choose company** lists companies as full-width rows (name, then role), each a button at least 48 px tall, with rules between them.
- **MFA enrolment** shows the QR code on a white tile in both modes, with the manual key in `ident` style and a copy button.

---

## 13. Open decisions

| # | Decision | Owner |
|---|---|---|
| 1 | **Approved (Owen, 20 Dec 2026):** this B build spec (§3.4 to §12), after the lead agent's, product architect's and domain specialist's reviews. | Lead agent, then Owen |
| 2 | ~~Action colour~~ **Decided:** container blue `#1D4E89` instead of oxide red (§4.3, §16). | Owen |
| 3 | **Decided (lead agent):** Barlow plus Barlow Semi Condensed through `next/font/google`, as Manrope is served today (both families are in the installed Next.js font data; files are self-hosted at build time). `frontend-engineer` runs the two checks in §5 first; IBM Plex Sans Condensed is the data fallback. | Lead agent |
| 4 | ~~The neutral mark~~ **Decided:** the stack tile (§4.5, §16). | Owen |
| 5 | **Agreed (architect),** with Document types moved to Fleet, the `anyOf` nav model, the full later-items list and Search as an icon below 1280 px (§10). | Product architect |
| 6 | ~~General cargo and the Containers section~~ **Decided:** hidden until the company records its first container unit (§16). | Owen |
| 7 | **Agreed (architect):** not in D1; built for Trips and Dispatch in M3, with a safe `from` back link (§7). | Product architect |
| 8 | **Decided (lead agent):** author one inline SVG set (square caps, about 30 icons including chevron, menu and close). No new dependency. | Lead agent |
| 9 | **Decided (architect):** permission-gated dashboard lines (§10.6), no attention counts on groups (§10.2), trial line matte until M10 (§8.5). | Product architect |
| 10 | **Agreed (domain specialist),** with Archived removed from availability, fleet numbers in `ink`, the unfilled plate frame and the expiry wording from `dates.ts` (§8, §9.9). Renaming "Available" is item 13. | Domain specialist |
| 11 | **Decided (architect):** follow the system. A per-user setting needs a new column, flickers on first paint and can't reach the sign-in screens. Revisit after the pilot. | Product architect |
| 12 | An Impeccable `PRODUCT.md` at the repo root, from a short interview with Owen, so later critique and audit runs use confirmed product facts. | Lead agent and Owen |
| 13 | **Decided (Owen):** "Available" becomes "Operational" (§8.3, §16 row 11). | Owen |
| 14 | **Decided (Owen):** superlinks split into front and rear trailers like interlinks (§16 row 12). | Owen |
| 15 | **Decided (Owen):** full access continues after a trial ends until billing exists (§16 row 13). | Owen |
| 16 | **Decided (Owen):** global search stays undated; lists keep their own search and filters (§16 row 14). | Owen |

## 14. Mapping from today's tokens (for `frontend-engineer`)

| Today (`globals.css`, `layout.tsx`, components) | Becomes |
|---|---|
| `canvas` `#ecedef` | `ground` `#E3E6E9` |
| `panel` | `surface` |
| `line` `#dcdee2` | `rule` `#C5CBD2` for rules and panel edges, plus `line-strong` for control borders |
| `ink`, `muted` | Same names, new values (§4.1, §4.2) |
| `accent` (orange) as button, link and focus colour | `primary` (container blue) |
| `accent-ink` | `primary` |
| `accent` in trial and step-up tints | Matte, or `primary-subtle` |
| Dark overrides in `@media (prefers-color-scheme: dark)` | The full dark set in §4.2, including the new `band`, `hover`, `raised` and `shell` values |
| `--radius-panel` 20 px | `radius-sm` 4 px for panels; controls' `rounded-lg` and `rounded-xl` become `radius-xs` 2 px |
| `--font-sans: var(--font-manrope)` | `--font-text` (Barlow) and `--font-data` (Barlow Semi Condensed) (decision 3) |
| `font-extrabold` (800) headings in `frame.tsx` and pages | 600 (§5); 800 isn't loaded |
| `Wordmark` with `fill-accent` and `rx=8` | The neutral mark in `currentColor` (§4.5) |
| `(app)/layout.tsx` sidebar `<aside>` and flat `nav` array | The two-tier top bar with the grouped nav data (§10) |
| Inline company `<select>` plus Switch button | The company control in the top bar (§10.2) |
| Trial `<p>` band with `bg-accent/10` | The trial line in the company control (§8.5) |
| `main` with `max-w-5xl` | `w-list`, `w-page` or `w-form` by page type (§7) |
| Footer "Account and sessions" link | The account control (§10.2) |
| Tailwind `emerald`, `amber` and `red` classes in `Badge`, `Message`, `SampleBanner` and `SubmitButton` | Semantic tokens and the tier rules (§8) |
| Spinner in `(app)/loading.tsx` | Ledger skeleton (§9.10) |
| `DataTable` minimum width plus hidden columns on phones | Ledger table (§9.5) with stacked rows below 640 px |
| `formatDate` long month | Short month: `20 Dec 2026` (§15) |

## 15. Review findings folded in (lead agent, 20 Dec 2026)

### Product architect
- **Navigation** follows the architect's grouping and data model (§10).
- **No top bar and no global search** in D1 (the top bar was later agreed under decision 5). Search, if it is scheduled later (decision 16: undated), is filtered on the server by permission and never matching driver personal fields for roles without `drivers.pii.view`.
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
4. **Subcontractor goods-in-transit (GIT) insurance expiry.** Is it in MVP scope? *(Answered: yes, §16 row 10.)*
5. **Driver role** gets its own `/driver` app at M4 and stays out of the office shell. Recommendation: yes.

## 16. Owen's decisions (20 Dec 2026)

| # | Question | Decision |
|---|---|---|
| 1 | Direction | **B, Container stack**, over the recommended A. The design director reworks §4 to §14 for B and must resolve B's risks listed in §3.1. |
| 2 | Orange in the logo | **Dropped**, because it would clash with the status and action colours. |
| 3 | Interlinks | **Split** into front and rear trailers, each with its own licence disc and COF. Planned in M3. |
| 4 | Licence code and PrDP category | **Mandatory for every driver.** Planned in M3, with the "may this driver drive this vehicle" check. |
| 5 | Starter terminals | **City Deep added** (seven terminals). Richards Bay keeps its name. |
| 6 | Subcontractor goods-in-transit insurance expiry | Answered later the same day: row 10. |
| 7 | Action colour (§4.3) | **Container blue `#1D4E89`**, not oxide red, so actions and critical red stay apart in lightness and for red-weak vision. |
| 8 | The mark (§4.5) | **The stack tile**, neutral ink, kept. |
| 9 | Containers section for companies without containers | **Hidden until the company records its first container unit**, then shown automatically. No settings switch. |
| 10 | Subcontractor goods-in-transit insurance | **In the MVP, as a document.** Subcontractors can hold documents; a company adds a "Goods-in-transit insurance" type and sees its expiry in the expiring list. It blocks dispatch only if the company turns that on. Planned in M3, which must add a subcontractor document subject (today only driver, vehicle and trailer) and a link from a trip to its subcontractor. |
| 11 | Availability label "Available" | **Becomes "Operational".** From M3 a truck on a trip would still say "Available", which reads as free to load. |
| 12 | Superlinks | **Split** into front and rear trailers, each with its own licence disc and COF, like interlinks. Planned in M3. |
| 13 | A free trial ending before billing exists (M10) | **Full access continues.** The company line reads "Free trial ended {date}"; nothing is blocked. |
| 14 | Global search in the top bar | **Undated.** Not in M3; each list keeps its own search and filters. |

### What B must resolve while keeping its look
- **Navigation for 11 or more role-dependent sections.** A top bar with section tabs can't hold them. Options: grouped top-bar menus (Fleet, Directory, Settings) with the section tabs below, or a slim left rail kept for wide screens. The architect's groups and data model (§10, §15) still apply.
- **Oxide red as the action colour versus critical red.** They must differ clearly in lightness and in use, or the action colour moves to another painted-container colour (for example deep container blue or green). Status is never colour alone either way.
- **Dark mode in steel grey** must keep panels, rows and plates distinct, with every pair measured as in §4.3.
- **General cargo.** The stencil rule applies to every identifier (registrations, fleet numbers, container numbers), so the look still holds for customers who never move a container.
- **Keep from A:** status in three tiers (plate, marked, matte), no pulsing, at most one plate per row, green only to confirm the user's own action, and the honesty rules in §8.

