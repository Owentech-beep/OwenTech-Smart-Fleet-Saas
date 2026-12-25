# SmartFleet app design blueprint (D1, revised 21 Dec 2026)

> **Status: draft for Owen's approval (21 Dec 2026).** This revision moves the look to Owen's reference image, as decided on 21 Dec 2026 (`docs/planning/README.md`, "Answered 21 Dec 2026"; `PRODUCT.md`, Brand Commitments). It replaces direction B's look; B's rules for honesty, identifiers, forms and accessibility carry over. The previous text is in this file's git history (last at commit `317f5b2`).

**Scope.** The signed-in app: the shell and the M0 to M2 screens under `src/app/(app)`, the sign-in, sign-up, verify, invite, MFA and choose-company screens, and the M3 slots each screen will grow. The public website is a separate site with its own plan (doc 06). The WebGPU sign-in story waits until after M12.

**Ground rules this design keeps** (from `CLAUDE.md` and doc 06):
- No invented data. Every slot holds a recorded fact or an honest No data or Sample state.
- Status and provenance are shown as text and icon, never colour alone.
- Screens for features that don't exist yet aren't drawn; their slots say so or wait.
- Permission checks stay on the server. A figure the viewer can't open is left out, never shown as 0.
- No new dependency, font licence or asset without the lead agent's approval; paid services need Owen's.
- The repository is public: no prices, costs or plan limits anywhere in this file.

---

## 0. What changed on 21 Dec 2026

**Superseded: direction B's look.** The dark steel top bar, square corners, ledger column rules, container-blue actions, Barlow faces and the "no soft cards" thesis are gone. Owen found the built D1 screens not premium enough, and the reference image is what decision D14 (19 Dec) had pointed at from the start.

**The new look in one line.** A light, warm canvas with soft rounded white cards, a left icon rail, big calm figures, one hero drawing per overview and detail screen, a recent-items rail on the right, near-black ink buttons and one orange accent that only ever means "you are here".

**What carries over unchanged in substance:**
- `CLAUDE.md` rules: no fake live data; provenance as text and icon; derived statuses never set by hand; the sample banner.
- Road, not rail (D4). The container sits on a road trailer.
- Identifiers set like their physical originals: `ABCU 123456 7` with the check digit boxed, registrations as entered, fleet numbers in ink (§9.9). IBM Plex Sans Condensed 600 sets identifiers.
- Three status tiers (attention, marked, plain), now drawn as pills (§8.1).
- Form behaviour: labels above, errors under the field on submit, error summary, kept input, results beside or below the button (§9.2, §9.8).
- The navigation data model and its permission predicate (§10.1).
- Accessibility: WCAG 2.2 AA, checks at 390, 768, 1024 and 1440, reduced motion, nothing under 13 px.
- The voice: plain, sentence case, short, nothing claimed that isn't recorded.

**Section numbers.** Code comments cite §4 to §12; those numbers keep their subject. Where the content under a number changed meaning, the table says so.

| § | Subject (kept) | What changed |
|---|---|---|
| 3.4 | The chosen direction | Was B, Container stack. Now the reference direction (§3.4, §3.5). |
| 4.1, 4.2 | Light and dark colour tokens | New values. Most token names kept so code churn is small (§14.1). |
| 4.3 | The action colour | Was container blue. Now ink buttons and the orange accent's rules. |
| 4.5 | The mark | Same geometry; colour is open for Owen (§13.1). |
| 5 | Typography | Geist for text and figures (for Owen to confirm); Plex Sans Condensed for identifiers. Barlow retired. |
| 6 | Spacing, radius, elevation | Square and flat became rounded with soft shadows. |
| 8.1 | Status tiers | Plates, marks and matte became attention, marked and plain pills. |
| 9.5 | Tables | The ruled ledger became a ledger inside one rounded card. |
| 9.6 | Panels and detail pages | Panels became cards; detail pages became a three-zone bento. |
| 10.2 | Shell tier 1 | Was the top bar. Now the icon rail and the top strip. |
| 10.3 | Shell tier 2 | Was a tab row. Now a pill segmented row in the page header. |
| 12 | Auth screens | The steel panel became a brand card with a still drawing. |
| 9.11 to 9.16, 17, 18 | New | Tiles, hero slot, segmented control, recent rail, schematic map, keyboard; Owen's 21 Dec decisions; screen layouts and slot tables. |

---

## 1. Method and evidence

### 1.1 This revision (21 Dec 2026)

| Skill | What I read | What it produced here |
|---|---|---|
| UI UX Pro Max | `SKILL.md`; ran `--design-system` (density 7, variance 4, motion 2) and two `--domain` searches | The design-system run proposed "HUD / Sci-Fi FUI" with terminal green, which `PRODUCT.md` forbids ("a sci-fi cockpit"), so it was rejected, as on 20 Dec. Its **pattern** holds: app shell with sidebar, filterable table and detail panel. The narrower style search returned **Bento Box Grid** (16 to 24 px radius, light neutral ground, soft shadow, varied tile spans), which matches the brief and sets this blueprint's structure. Its hover scale of 1.02 is replaced by a 2 px lift (Taste). The UX searches gave "never colour alone" and "map symbology needs a second cue besides hue" (§9.15). |
| Taste (`design-taste-frontend`) | `SKILL.md`; `references/layout-v4.md` §5 (type) | Taste targets marketing pages, so its scripts and gate were not run. Its system rules carry over: a linked card lifts 2 px; one button pair, one card style, one radius scale; two boxes deep at most; labels 13/500 in sentence case; nothing under 13 px; large type carried by size and tracking, not weight; no violet. Its type ban list rules out Plus Jakarta Sans (§5). It deals Geist first for software. Also used for the three takes in §3.5. |
| Impeccable | `SKILL.md`; `reference/operate.md` | Operate mode: one family, fixed rem scale at a ratio of about 1.2, accent only for actions, selection and state, skeletons not spinners, 150 to 250 ms motion, every component with all seven states. "The brief wins": Owen pinned the material, layout and accent, so I specify them rather than redirect them. The CLI launcher (`impeccable context`, `critique`, `audit`) was **not run** in this revision; critique and audit run on the rebuilt pages (Phase D, §14.2). |
| `emil-design-eng` | `SKILL.md` | Motion values and rules in §11: ease-out curves, press scale 0.97, exits faster than entries, no animation on keyboard-initiated actions, hover effects gated to fine pointers, transitions over keyframes. |

**Inputs.** Owen's reference image (viewed, git-ignored; its name, logo and arrow motif are not used anywhere), `PRODUCT.md`, the 21 Dec decisions, my 21 Dec critique of the built D1 screens (Assessment A and its addendum, summarised in §15.3), and commit `317f5b2` (no layout shift from late form results).

**Measured, not estimated.** Every contrast ratio in §4.4 was computed with the WCAG 2.x formula. Colour-vision separation uses Machado 2009 at full severity, distance in OKLab × 100 (about 2 is a just-visible difference).

### 1.2 The 20 Dec record (direction B)

On 20 Dec I used UI UX Pro Max (design-system runs), Taste (`start.mjs deal`) and Impeccable (`concept-seed`, seed `seed:3c7e8cd06e77882f`) to produce three directions. That record is condensed in §3.1 to §3.3.

---

## 2. The scene, and why light comes first

A dispatcher works at a desk in a depot office under fluorescent light, from about 04:30 when trucks roll out until the evening, with phone calls and WhatsApp messages breaking in all day. A fleet or ops manager checks exceptions on a laptop between calls, and on a phone in a sunlit yard. The owner first sees SmartFleet in Owen's demo, often on a projector, where dark screens wash out.

So **light is the default; dark follows the system setting** and is composed separately to the same standard (§4.2).

---

## 3. Directions

### 3.1 to 3.3 The 20 Dec record (condensed)

| Direction | Idea | Score (of 30) | Outcome |
|---|---|---|---|
| 0. The usual | White and slate, trust blue, Inter | 18 | Reference only |
| A. Road reflectors | Matte by default; exceptions lit like reflectors | 26 | Recommended; not chosen |
| B. Container stack | Identifiers as door stencils, square ledger, steel greys | 24 | Chosen 20 Dec; superseded 21 Dec |
| C. Corridor | Road direction boards and strip maps | 23 | Declined |

What survives from that round: A's three status tiers and its rule that colour appears only where someone must act; B's identifier rule; Impeccable's raises (one job per colour, no panel inside a panel, density courage, a 4 px grid, hierarchy from size and weight only).

### 3.4 Choice: the reference direction (Owen, 21 Dec 2026)

**Why it suits the product, beyond Owen's preference.**
1. **It wins the demo.** The owner judges in minutes (`PRODUCT.md` principle 3). A calm console with one large drawing of their own truck reads as finished; a grey ledger reads as an ERP.
2. **It has a slot for every kind of fact SmartFleet records.** Big figures fit counts and readings, the hero fits the record itself, and the recent rail fits change history. Each slot either holds a recorded fact or says No data, so the layout can't tempt us to invent one.
3. **It keeps the dispatcher's density where the dispatcher works.** Overviews and detail pages are bento; lists stay dense tables inside one card (§9.5).

**Direction contract.**
- **Thesis.** A calm operations console. Every card holds one recorded fact or one honest gap. The record itself, drawn from its recorded type, is the hero.
- **Colour.** Warm off-white canvas, white cards, near-black ink, one orange accent for "where you are". Yellow and red only on status pills.
- **Type.** Geist for text and figures (for Owen to confirm); IBM Plex Sans Condensed 600 for identifiers.
- **Form.** 20 px cards, 14 px inner tiles, pill controls, soft two-layer shadows, few borders.
- **Refuses.** Invented health percentages, glows, gradients, glass, emoji, auto-spinning 3D, decorative maps, the reference's name, logo and arrow motif.

### 3.5 Three takes on the reference, and the one chosen

Taste asks for genuinely different options before settling. Within Owen's fixed material, three takes differ in density and emphasis:

| Take | What it does | Verdict |
|---|---|---|
| **Showroom** | Literal to the reference: 24 px radius, 32 px gaps, the hero takes 60 % of the first screen, tables become cards | Rejected. Lovely in a demo, slow at a desk: a fleet list as cards shows about 6 records per screen. |
| **Console** (chosen) | The reference's material and layout at working density: 20/14 px radius, 16 to 20 px gaps, hero at 16:7, lists as a dense table inside one card | Chosen. Keeps the demo impression and the dispatcher's density (13 or more rows at 1440 × 900, §9.5). |
| **Night yard** | Dark-first: charcoal canvas, orange glowing on dark | Rejected. Office light and projectors favour light; orange on dark drifts towards the sci-fi cockpit `PRODUCT.md` forbids. Dark stays a composed second mode. |

---

## 4. Colour tokens

Names are for Tailwind 4 `@theme static` in `src/app/globals.css`; `frontend-engineer` implements them. Names that already exist keep their name where the job is the same (§14.1), so components change values, not class names.

**Hue logic.** Neutrals are warm (hue about 90 to 100, chroma under 0.01), so the canvas reads as paper, not slate. Orange sits at h ≈ 45. Status yellow (h 90) and red (h 30) are unchanged from the 20 Dec measurements. Nothing is violet or blue.

### 4.1 Light

| Token | Value | Use |
|---|---|---|
| `ground` | `#F3F3F1` | Page canvas |
| `surface` | `#FFFFFF` | Cards, the rail, inputs, menus |
| `band` | `#F5F5F3` | Inner tiles, table header strip, read-only fields, secondary icon chips |
| `hover` | `#FAFAF8` | Row and menu-item hover inside a card |
| `track` | `#EAE9E5` | Segmented-control track, skeleton bars, bar-chart track |
| `raised` | `#FFFFFF` + elevation 2 or 3 | Menus, popovers, dialogs, toasts, the sheet |
| `ink` | `#1A1A17` | Text, icons, the primary button fill, the focus ring |
| `muted` | `#5C5B56` | Labels, meta, hints, empty values |
| `rule` | `#E8E7E3` | Dividers inside cards (decorative) |
| `line-strong` | `#8A8983` | Input, checkbox, secondary-button and check-digit edges (3:1 or better) |
| `neutral-pill` | `#EFEEEA` | Ground of plain pills in cards and the rail |
| `bar` | `#D6D5CF` | Readiness bars (decorative; the count is always printed) |
| `primary` | `#1A1A17` | Primary button fill (ink) |
| `primary-hover` | `#3A3A35` | Primary button hover |
| `on-primary` | `#FFFFFF` | Text on the primary button |
| `accent` | `#F26A21` | Orange: brand, current rail item, selected card ring, "this unit" in the hero drawing |
| `on-accent` | `#FFFFFF` | Icons (never text) on an accent fill |
| `accent-text` | `#C2410C` | Only if orange text is ever unavoidable; not used in D1 |
| `accent-subtle` | `#FDEEE4` | Fill of "this unit" in a hero drawing; expanded-rail current row |
| `signal` | `#F5C400` | Attention pill fill |
| `on-signal` | `#1B1700` | Text and icon on `signal` |
| `signal-edge` | `#8C6B00` | 1 px edge of attention pills and the sample band |
| `warning-ink` | `#765500` | Text of marked warning pills |
| `warning-subtle` | `#FFF3C4` | Ground of marked warning pills and sample pills |
| `critical` | `#B42318` | Critical pill fill; danger-confirm button |
| `on-critical` | `#FFFFFF` | Text on `critical` |
| `critical-text` | `#B42318` | Critical text and icons, field errors |
| `critical-edge` | `#B42318` | 1 px edge of critical pills and invalid inputs |
| `critical-subtle` | `#FBE8E6` | Marked critical pill ground, error message ground |
| `success` | `#1C6B45` | Confirms the user's own action only |
| `success-subtle` | `#E4F2EA` | Ground of that confirmation |
| `focus` | `#1A1A17` | Focus ring (2 px, 2 px offset) |
| `scrim` | `rgb(26 26 23 / 0.48)` | Behind dialogs and the sheet |
| `elevation-container` | `#C9C8C2` | The neutral container box in hero drawings (M3) |

### 4.2 Dark (composed separately, not inverted)

| Token | Value | | Token | Value |
|---|---|---|---|---|
| `ground` | `#121211` | | `primary` | `#EDEDEA` (light ink button) |
| `surface` | `#1C1C1A` + 1 px `rule` edge | | `primary-hover` | `#D6D5D0` |
| `band` | `#262623` | | `on-primary` | `#121211` |
| `hover` | `#232321` | | `accent` | `#F47A3A` |
| `track` | `#2B2B28` | | `on-accent` | `#121211` (icons) |
| `raised` | `#262623` + 1 px `rule` edge | | `accent-text` | `#FF9B63` |
| `ink` | `#EDEDEA` | | `accent-subtle` | `#3A2416` |
| `muted` | `#A3A29B` | | `signal`, `on-signal` | unchanged |
| `rule` | `#33332F` | | `signal-edge` | `#F5C400` |
| `line-strong` | `#7C7B75` | | `warning-ink` / `warning-subtle` | `#F0C548` / `#30270E` |
| `neutral-pill` | `#2B2B28` | | `critical` (fill) | `#C9302C` |
| `bar` | `#4A4944` | | `critical-text`, `critical-edge` | `#FF8F85` |
| `focus` | `#EDEDEA` | | `critical-subtle` | `#3B1816` |
| `elevation-container` | `#9E9D97` | | `success` / `success-subtle` | `#5FC892` / `#13301F` |

**How dark stays distinct.**
- Surfaces get lighter as they come forward: ground, surface, band, raised.
- Shadows hardly show on dark grounds, so every card, menu and dialog carries a 1 px `rule` edge and cards have no shadow.
- Buttons invert: the primary button is light ink with dark text.
- Orange is lighter (`#F47A3A`) and carries dark icons, not white.
- Critical splits into a fill (`#C9302C`, white text) and a lighter text colour (`#FF8F85`), as on 20 Dec.

### 4.3 Ink actions and the orange accent

**Ink is the action colour.** The primary button is near-black ink with white text (17.44:1). Links are ink and underlined in running text; an identifier link in a table's first column is ink at 600, underlined on hover. Nothing is blue.

**Orange means "you are here" and nothing else.** It appears only on:
- the current item in the rail (accent circle, `on-accent` icon);
- the selected card in a rail or list (a 2 px inset accent ring, plus `aria-current` or `aria-selected`);
- the unit the page is about inside a hero drawing (`accent-subtle` fill, 2 px `accent` outline);
- the mark, if Owen confirms (§13.1).

**Orange never:**
- marks a status, a deadline or a warning (yellow and red do that);
- carries text of any size: white on orange is 3.06:1 and fails text contrast; `accent-text` `#C2410C` (5.18:1 on white, 4.66:1 on the canvas) is the fallback if orange text is ever unavoidable;
- sits on the canvas as the only cue: orange on `ground` is 2.76:1, under the 3:1 needed for a graphic. So the rail is a white card (orange on white is 3.06:1) and selection rings are inset on white cards.

**Orange against the status colours** (OKLab distance × 100: normal / protan / deutan / tritan):

| Pair | Light | Dark |
|---|---|---|
| Accent vs signal yellow | 21.1 / 21.9 / 15.6 / 20.4 | 18.3 / 18.4 / 13.3 / 16.9 |
| Accent vs critical red | 18.8 / 20.0 / 18.6 / 15.0 | 17.1 / 19.1 / 16.1 / 13.6 |
| Accent vs success green | 32.1 / 12.5 / 25.2 / 35.9 | – |

Every pair stays far above the visible-difference threshold of about 2 under all three deficiencies. Shape separates them as well: status is always a pill with an icon and words; orange is never a pill.

**Yellow and red** appear only on status pills, the sample band and sample pills, field errors, and the last step of a destructive confirmation.

### 4.4 Contrast ratios (WCAG 2.x, computed)

**Text** (needs 4.5):

| Pair | Light | Dark |
|---|---|---|
| ink on ground / surface / band / hover | 15.70 / 17.44 / 15.98 / 16.69 | 15.98 / 14.55 / 12.94 / 13.42 |
| ink on track / neutral-pill / accent-subtle | 14.36 / 15.02 / 15.39 | 12.11 / 12.11 / 12.40 |
| muted on ground / surface / band / hover | 6.13 / 6.81 / 6.23 / 6.51 | 7.32 / 6.66 / 5.92 / – |
| muted on track / neutral-pill / accent-subtle | 5.60 / 5.86 / 6.00 | – / 5.54 / – |
| on-primary on primary / primary-hover | 17.44 / 11.43 | 15.98 / 12.75 |
| on-signal on signal | 10.93 | 10.93 |
| warning-ink on surface / band / warning-subtle | 6.84 / 6.27 / 6.15 | 10.39 / – / 8.99 |
| critical-text on surface / band / critical-subtle | 6.57 / 6.02 / 5.57 | 7.74 / 6.88 / 7.17 |
| on-critical on critical | 6.57 | 5.33 |
| success on surface / success-subtle | 6.48 / 5.62 | 8.26 / 6.91 |
| accent-text on surface / ground / accent-subtle | 5.18 / 4.66 / 4.57 | 8.23 / 9.03 / – |
| ink on the container box (M3 drawing) | 10.40 | 6.41 (dark ink on `#9E9D97`) |

**Graphics and control edges** (needs 3.0):

| Pair | Light | Dark |
|---|---|---|
| line-strong on surface / band / ground | 3.51 / 3.21 / 3.16 | 4.02 / 3.57 / 4.42 |
| focus ring on surface / ground | 17.44 / 15.70 | 14.55 / – |
| accent on surface (rail item, inset ring) | 3.06 | 6.25 |
| on-accent icon on accent | 3.06 | 6.87 |
| signal-edge on surface / band | 4.98 / 4.56 | 10.39 / – |
| critical-edge on surface / band | 6.57 / 6.02 | 7.74 / 6.88 |

**Separation of surfaces** (decorative, no WCAG minimum; never the only cue):

| Pair | Light | Dark | Carried by |
|---|---|---|---|
| surface against ground | 1.11 | 1.10 | Light: the two-layer shadow. Dark: a 1 px `rule` edge (1.35). |
| band against surface | 1.09 | 1.12 | Tiles are content groups, not controls |
| track against surface | 1.21 | – | The segmented thumb is white with a shadow |
| bar against surface | 1.47 | 1.89 | Bars are `aria-hidden`; the count is printed beside each |

**Banned pairs** (measured):
- White or any text on `accent`: 3.06. Orange carries icons only.
- `accent` on `ground` as the only cue: 2.76.
- `accent` outline against `accent-subtle` as the only cue in light: 2.70. The drawing also names the unit in text.
- `signal` as text or icon on a light ground: 1.64 on white.
- Light-mode values used in dark, and the reverse (measured on 20 Dec; still true).
- `rule` as a control's only edge: 1.24.

### 4.5 The mark

**Geometry is unchanged** from 20 Dec: a 24-unit square tile with three bars cut out (bottom and middle full width, top shorter and left-aligned), one `evenodd` path in `currentColor`. It reads as a stack of loads and as rows of a ledger, and it is original (no third-party asset).

**Corner radius** moves from 2 to 6 units to match the rounded material.

**Colour (open for Owen, §13.1).** On 20 Dec orange left the logo; on 21 Dec orange returned as the brand colour. Proposal: the tile in `accent` on light grounds and on the rail; `ink` in print and on the auth form card; the wordmark "SmartFleet" always in `ink`, Geist 600, 18 px, 8 px after the tile. The mark is decoration, not a status, so orange on it follows §4.3.

---

## 5. Typography

### 5.1 Faces

| Face | Licence | Job | Files |
|---|---|---|---|
| **Geist** (recommended; for Owen to confirm) | SIL OFL 1.1 | All text, headings, labels, buttons, figures (tabular), table cells | One variable file (`wght` 100 to 900; we use 400, 500, 600) |
| **IBM Plex Sans Condensed** | SIL OFL 1.1 | Identifiers only: registrations, fleet numbers, container numbers, references, identifier inputs | One static file (600) |

Both come through `next/font/google`, which downloads them at build time and self-hosts them, so browsers never contact Google and no npm dependency is added. Both are present in the installed Next.js font data (checked). Latin subset, `display: 'swap'`, `adjustFontFallback` on. Exposed as `--font-text` and `--font-ident`. Barlow and Barlow Semi Condensed are retired, so the app goes from six font files to two.

**Why Geist** (the choice among Manrope, Plus Jakarta Sans and Geist):
1. **Built for interface sizes.** It holds up at 13 to 15 px in tables and labels, where the dispatcher spends the day (principle 1). It has tabular figures for counts, readings and times.
2. **It matches the reference's geometric grotesk** without Manrope's wider, rounder build, which costs width in table columns.
3. **It sits in Owen's quality bar.** It is the face of the Vercel dashboard, one of his named references.
4. **One variable file** serves every weight we use.
5. **Taste deals it first for software.** Taste bans Plus Jakarta Sans as an overused template face, so Jakarta is out.

**The risk, stated.** Geist is the default face of a new Next.js project, so developers may recognise it. Identity here comes from the material, the hero drawings and the identifier rule, not the face. If Owen wants the reference's rounder feel, **Manrope** (OFL, also present, variable) is the alternative. `frontend-engineer` renders a side-by-side specimen of both (a figure tile, a table row and an identifier hero) for Owen's pick. Swapping is one line in `layout.tsx` because every style uses `--font-text`.

**Checks before adoption** (for `frontend-engineer`):
1. `font-variant-numeric: tabular-nums` takes effect in the served Geist subset.
2. Plex Sans Condensed 600 still separates I, l and 1 at 15 px (passed on 20 Dec).

The fallback stack is `ui-sans-serif, system-ui, sans-serif`.

### 5.2 Scale

A fixed rem scale with no fluid sizes. Large type gets its weight from size and tracking, not from boldness (Taste).

| Token | Face | Size / line height | Weight, tracking | Use |
|---|---|---|---|---|
| `text-display` | Geist | 40/44 (32/36 at 768 to 1023, 28/34 below 768) | 500, −0.025em | Dashboard h1 (the company name) |
| `text-title` | Geist | 28/34 (24/30 below 640) | 600, −0.015em | h1 on list, form and settings pages |
| `text-heading` | Geist | 20/26 | 600, −0.01em | Dialog titles, form section headings (h2) |
| `text-card-title` | Geist | 16/22 | 600 | Card and tile titles (h2 or h3) |
| `text-body` | Geist | 15/22 | 400 | Running text, table cells, detail values |
| `text-input` | Geist | 16/24 | 400 | Input text (16 or more, so phones don't zoom) |
| `text-ui` | Geist | 15/20 | 500 | Buttons, segmented items, rail labels in the sheet |
| `text-field-label` | Geist | 14/20 | 500 | Form labels (ink) |
| `text-label` | Geist | 13/18 | 500 | Tile labels, detail-list labels, table headers (muted) |
| `text-small` | Geist | 13/18 | 400 | Hints, meta, provenance lines, field errors (the floor: nothing smaller) |
| `text-figure` | Geist | 28/32 | 500, −0.01em, tabular | Tile figures, counts |
| `text-pill` | Geist | 13/16 | 500; 600 on attention pills only | Status, provenance and sample pills |
| `ident` | Plex Sans Condensed | 15/20 | 600, +0.02em, tabular | Identifiers in tables, rails and text |
| `ident-lg` | Plex Sans Condensed | 22/28 | 600, +0.02em | Identifiers in card titles and the hero's linked units |
| `ident-hero` | Plex Sans Condensed | 64/68 at 1440 and up; 48/52 at 1024 to 1439; 40/44 at 768 to 1023; 36/40 below 768 | 600, +0.01em, tabular | The identifier in a hero card (the h1 of a detail page) |

**Rules.**
- Sentence case everywhere; no tracked capitals. Identifiers keep the capitals they carry as data.
- Tabular figures wherever numbers line up.
- Prose is 72ch at most. Page intros and empty-state sentences use `text-wrap: pretty`; headings use `text-wrap: balance`.
- Headings are never coloured.
- Units stay on the line with their number, from `src/domain/format.ts`: `412,345 km`, `34,000 kg`, `R1,234.56`, `21 Dec 2026`, `21 Dec 2026, 14:05` in Africa/Johannesburg. A missing value is never 0.

---

## 6. Spacing, radius, elevation

### 6.1 Spacing (4 px base)

Steps: 2, 4, 8, 12, 16, 20, 24, 32, 40, 48.

| Context | Value |
|---|---|
| Outer margin of the shell (canvas around the rail) | 16 |
| Work-area padding | Right edge: 16 below 640, 24 from 640, 32 from 1440. Left edge: the same below 1024; from 1024, 24 after the rail |
| Gap between cards | 16; 20 from 1440 |
| Card padding | 20; 24 from 1440 |
| Inner tile padding | 16 |
| Gap between inner tiles | 12 |
| Card title to content | 16 |
| Field label to input | 6 |
| Between fields | 16 (20 in two-column forms) |
| Page header to content | 20 |
| Space above a heading | always more than below it |

### 6.2 Radius

| Token | Value | Use |
|---|---|---|
| `radius-card` | 20 | Cards, the rail, dialogs, the sheet's inner edge, the sample band |
| `radius-tile` | 14 | Inner tiles, the table header strip, menus, popovers, toasts, the hero stage, map stage |
| `radius-control` | 12 | Inputs, selects, text areas, file drop zone |
| `radius-pill` | 9999 | Buttons, pills, segmented control and thumb, rail items, search field, icon chips, avatars |
| `radius-xs` | 4 | Check-digit box, registration frame, checkboxes, keyboard-key chips |

Nested radii follow outer radius minus padding, so a 14 px tile sits 6 px or more inside a 20 px card without a mismatched curve.

### 6.3 Elevation (soft, two layers; light mode)

| Level | Use | Shadow |
|---|---|---|
| 0 | Inner tiles, table rows, the header strip | none |
| 1 | Cards and the rail at rest | `0 1px 2px rgb(26 26 23 / 0.04), 0 4px 16px rgb(26 26 23 / 0.05)` |
| 1-hover | A linked card under a fine pointer (with the 2 px lift, §11) | `0 2px 4px rgb(26 26 23 / 0.05), 0 12px 28px rgb(26 26 23 / 0.08)` |
| thumb | The segmented control's current item | `0 1px 2px rgb(26 26 23 / 0.08), 0 1px 1px rgb(26 26 23 / 0.04)` |
| 2 | Menus, popovers, toasts, the company menu | `0 2px 6px rgb(26 26 23 / 0.08), 0 12px 32px rgb(26 26 23 / 0.12)` |
| 3 | Dialogs, the phone sheet | `0 4px 12px rgb(26 26 23 / 0.08), 0 24px 64px rgb(26 26 23 / 0.20)` plus `scrim` |

**Dark:** levels 0, 1 and thumb have no shadow; cards and the rail get a 1 px `rule` edge, the thumb is `band` on `track`. Levels 2 and 3 use `raised`, a 1 px `rule` edge and `0 12px 32px rgb(0 0 0 / 0.5)`.

**Few borders.** Light-mode cards have no border; the shadow separates them. Borders appear on inputs, secondary buttons and the check-digit box only. Under `forced-colors: active`, cards and tiles get a 1 px `CanvasText` border so they don't vanish.

No glows, glass, gradients or textures.

---

## 7. Layout widths and breakpoints

| Token | Value | Use |
|---|---|---|
| `w-rail` | 72 collapsed; 232 expanded | The icon rail (§10.2) |
| `w-zone` | 320 from 1440; 300 at 1280 to 1439 | Left and right zones of the bento |
| `w-list` | full work area, up to 1600 | List pages |
| `w-page` | full work area, up to 1600 | Dashboard and detail bento |
| `w-form` | 640 | Create and edit forms |
| `w-read` | 43.2em (72 characters of Geist) | Prose |
| `w-auth` | 400 | The auth form card |
| `w-dialog` | 480 | Dialogs |
| `w-drawer` | 480 (full screen below 640) | Right drawers, from M3 |
| `w-sheet` | 320 at most | The phone navigation sheet |

Breakpoints are Tailwind's (`sm` 640, `md` 768, `lg` 1024, `xl` 1280), plus `2xl` 1440 for the larger card padding and 1600 for the pinned rail.

**The bento grid (dashboard and detail pages).**

| Width | Columns | Measured |
|---|---|---|
| 1600 and up | Left zone 320 · centre · right zone 320; rail pinned open | Work area 1600 − 16 − 232 − 24 − 32 = 1296; centre 1296 − 640 − 40 = 616 |
| 1440 to 1599 | Same three zones; rail collapsed | 1440 − 16 − 72 − 24 − 32 = 1296; centre 616 |
| 1280 to 1439 | Three zones at 300 | 1280 − 16 − 72 − 24 − 24 = 1144; centre 1144 − 600 − 32 = 512 |
| 1024 to 1279 | Left zone 300 · centre; the right rail moves below, full width, as a three-column grid | 1024 − 16 − 72 − 24 − 24 = 888; centre 572 |
| 768 to 1023 | One column, hero first; tiles four across; two cards side by side below; the recent rail as a two-column grid | 768 − 48 = 720; tiles 168 each |
| Below 768 | One column, hero first; tiles 2 × 2; everything stacked | 390 − 32 = 358; tiles 171 each (16 px gap) |

**Why the rail is pinned open only from 1600** (not 1440, as my critique first proposed): at 1440 an open 232 px rail leaves the centre zone 456 px, too narrow for the hero. Users can still pin it at any width from 1024; the choice is kept in a cookie read by the server layout, so it never flickers, and needs no new column.

---

## 8. Status and provenance patterns

### 8.1 The three tiers, as pills

| Tier | Meaning | Look |
|---|---|---|
| **Attention pill** | Someone must act | Solid fill: `signal` with `on-signal`, or `critical` with `on-critical`. 1 px `signal-edge` or `critical-edge`. `text-pill` at **600** (the only bold pills). Icon plus text. 24 px tall, 10 px side padding, `radius-pill`. |
| **Marked pill** | Notable known state; no action due | Tint (`warning-subtle` or `critical-subtle`) with `warning-ink` or `critical-text`, 500, icon plus text, no edge |
| **Plain** | Normal or neutral | In tables: icon plus text in `ink` or `muted`, no ground. In cards and rails: `neutral-pill` ground, `ink` text, 500. |

**Rules.**
- At most one attention pill per table row and per rail item.
- Pills never pulse, blink or animate in.
- "Fine" is plain: a list where everything is valid shows no yellow or red.
- Green confirms the user's own action ("Vehicle added") and never a steady state.
- Orange is never a pill (§4.3).

**Icons.** One stroke set, authored inline (decision 8 of 20 Dec stands): 20 px in the rail, 16 px elsewhere, 1.75 px stroke, **round caps and joins** to match the rounded material, `currentColor`, `aria-hidden`. Shapes differ by meaning, so the meaning survives greyscale and every colour-vision deficiency. The text beside the icon carries the meaning.

### 8.2 Document expiry (labels from `src/domain/dates.ts`)

| State | Tier | Icon | Text |
|---|---|---|---|
| Expired | Critical attention pill | Octagon with a cross | "Expired 3 days ago" / "Expired yesterday" |
| Due (inside the company's window) | Signal attention pill | Triangle with an exclamation mark | "Expires today" / "Expires tomorrow" / "Expires in 12 days" |
| Valid | Plain | Check | "Valid"; detail pages "Valid until 12 Mar 2027" |
| No expiry date | Plain, muted | Circle with a dash | "No expiry date" |

**Dispatch wording** (unchanged): until M3, an expired document whose type blocks dispatch adds a lock icon and "Will block dispatch once trips are switched on" in `muted`. From M3: "Blocks dispatch". Valid documents carry no dispatch line. Optional blocking (goods-in-transit insurance) shows the line only when the company has turned it on.

**Documents column** (unchanged): the worst current expiry state, on vehicles and trailers lists for `fleet.view`, on drivers for `drivers.contact.view`, and from M3 on subcontractors for the goods-in-transit insurance type.

### 8.3 Availability (`AVAILABILITY_LABELS`)

| State | Tier | Icon | Text |
|---|---|---|---|
| Operational (code `available`) | Plain | Circle with a check | "Operational" |
| In maintenance | Marked warning | Wrench | "In maintenance" |
| Out of service | Marked critical | Circle with a slash | "Out of service" |

Availability is set by a person, so it is known, not an alarm. Detail pages show who set it, when and why: "Out of service since 18 Dec 2026 · {reason}". It becomes an attention pill only where it causes a conflict (a dispatch conflict, from M3).

**Activity is separate and derived** (rule 4). Until M3 the vehicle detail says "Activity: No data (trips not yet connected)". From M3 it reads "On trip T-0012" or "Not on a trip", derived from trips, never set by hand.

Record status reads "Active" or "Archived"; drivers may use "Inactive" where the filter says the same.

### 8.4 Data provenance (rule 2)

Every location or reading shows one of these, as a pill (cards, tiles, rails) or icon plus text (tables), always with its time or source:

| State | Tier | Icon | Text |
|---|---|---|---|
| Live | Plain, `ink` | Dot with two arcs | "Live · 2 min ago". Only from a configured, validated integration (M6 and later). No pulse, no animation, not orange. |
| Manual | Plain | Pencil | "Manual · A. Sample, 18 Dec 2026, 14:05". Master data entered before who-and-when was recorded shows only "Manual". Readings (M5 and later) always carry who and when. |
| Stale | Signal attention pill | Clock with an exclamation mark | "Stale · last reading 3 h ago" |
| Sample | Marked warning with a **dashed** 1 px `signal-edge` | Dashed square | "Sample" |
| No data | Plain, `muted` | Empty circle | "No data", or a specific line such as "No reading recorded". Never a bare `—` in a reading slot, never 0. |

**The sample band.** Shown whenever any visible record has `is_sample = true`: a full-width band at the top of the work area, `signal` ground, `radius-card`, dashed 1 px `signal-edge`, `on-signal` text: "Sample data: some records on this page are examples, not your fleet." `role="note"`. Each sample record also carries the Sample pill beside its identifier, including in the hero and the recent rail. Sample rows are never counted in dashboard figures.

### 8.5 Page-level notices

| Notice | Look |
|---|---|
| Trial | A plain line in the company control's second line: "Owner · Free trial, 9 days left", or "Free trial ended 3 Jan 2027". Never blocks anything before billing exists (M10). From M10 the rules of 20 Dec apply (attention pill for `billing.manage` from the warning window; a plain note to every role that trips in progress and PODs carry on). |
| Archived record | A plain card line under the page header: archive icon, date and reason, and the restore action. |
| Permission denied (403) | A card with a lock icon. The copy names the permission and who can grant it. |

---

## 9. Component rules

Every interactive component has default, hover, focus-visible, active, disabled, loading and error states. **Focus** is a 2 px `focus` ring at a 2 px offset; inside the rail and on pills it follows the pill shape. It never animates and is never removed.

### 9.1 Buttons

| Property | Rule |
|---|---|
| Height | 40 px with a fine pointer; 44 px on `(pointer: coarse)` |
| Shape | `radius-pill`, `text-ui`, 16 px side padding, optional 16 px icon on the left |
| Small | 32 px tall (card-header actions such as "View all"), with a 44 px hit area from a transparent pseudo-element on coarse pointers |
| Text | Verb and object, sentence case: "Add vehicle", "Record reading", "Send invite" |

| Variant | Look | Use |
|---|---|---|
| Primary | `primary` (ink) fill, `on-primary` text | One per view: the page's main action |
| Secondary | `surface` fill, 1 px `line-strong` edge, `ink` text | Every other action |
| Quiet | `ink` text, no fill, underline on hover | Cancel, tertiary actions |
| Icon | 40 × 40 (44 coarse) circle, `band` fill, `ink` icon; `aria-label` plus tooltip | Hero controls, rail toggle, close |
| Danger | Secondary shape, `critical-text` and `critical-edge` | Entry point to a destructive action |
| Danger confirm | `critical` fill, `on-critical` text | Only the last step, inside the dialog that names the consequence |

**States.** Hover: primary to `primary-hover`, secondary and icon to `hover`/`track`. Pressed: `scale(0.97)` (§11). Disabled: `band` fill, `muted` text, `cursor: not-allowed`, never an opacity wash. Loading: width kept, label becomes the pending text ("Saving…"), `aria-busy="true"`, double submit blocked.

**Cancel sits beside submit**, to its right, as a quiet button, at the foot of every form. On phones both are full width, submit first.

### 9.2 Fields

- **Layout:** `text-field-label` above, then the input, then the hint (`text-small`, `muted`), then the error.
- **Input:** 40 px (44 coarse), `radius-control`, `surface` fill, 1 px `line-strong`, `text-input`, 12 px side padding. Read-only: `band` fill, no edge.
- **Identifier inputs** (registration, fleet number, container number) type in `ident` style and keep exactly what was typed.
- **Optional fields** say "(optional)" in the label. No asterisks.
- **Errors** (unchanged): checked on submit; shown under the field in `critical-text` with an icon; the edge becomes `critical-edge`; `aria-invalid` and `aria-describedby` set.
- **Error summary:** forms with more than four fields get one at the top (`role="alert"`, a count, links to each field). Focus moves to it, or to the first invalid field on short forms. This summary is the only message allowed above the fields, and it appears only after a submit whose result moved focus to it.
- **Form results never move the control just pressed** (commit `317f5b2`): form-level messages sit beside or below the submit button; new content (an invitation link, an import result) renders under the form; a card never re-centres when its height changes.
- **Kept as they are:** a failed submit keeps what was typed; autocomplete values (`email`, `current-password`, `new-password`, `one-time-code` with `inputmode="numeric"`).
- **Checkbox and radio:** native at 18 px, `radius-xs`, `accent-color: var(--color-ink)`. The label is the hit area, at least 40 px tall.
- **File input:** a drop zone in `band` with a dashed 1 px `line-strong` edge, `radius-control`, and a "Choose file" secondary button; the chosen file's name and size in a plain line.
- **Date:** native `type="date"`, shown as `12 Mar 2027`; date-time inputs carry "South African time (SAST)".
- **Empty fields fold on detail pages** (not in forms): a detail list shows filled fields; empty optional ones collapse into one quiet disclosure, "Show 4 empty fields".

### 9.3 Selects

A native `<select>` with input metrics and a 16 px rounded chevron. Searchable comboboxes (drivers, vehicles, locations from M3) follow the WAI-ARIA combobox pattern; their listbox is `raised`, level 2, `radius-tile`, and escapes its card (popover API or portal), never clipped.

### 9.4 Search and filters

- **The filter row lives inside the list card's top**, above the table: a search field (`radius-pill`, leading search icon, a trailing `/` key chip in `radius-xs` showing the shortcut), then selects, then one secondary "Show" button. The URL keeps the filters.
- **Result line** under the row, `text-small` `muted`, only while filters are active: "Showing 12 of 48 vehicles · Clear filters".
- **Below 768 px:** everything except search goes into a disclosure titled "Filters (2)".
- **Global search** (the central search pill in the reference) stays undated (decision 16 of 20 Dec). The top strip reserves its place (§10.2) and shows nothing there until Owen dates it (§13.1).

### 9.5 Tables: the ledger inside one card

**Structure.** A real `<table>` with a `<caption>` (it may be visually hidden) and `scope="col"`, inside one list card. No column rules, no zebra stripes.

**Look.**
- The **header** is a `band` strip inset 8 px from the card's edges, `radius-tile`, `text-label` in `muted`, 40 px tall. It is sticky under the top strip once the list scrolls (the strip and the card keep their gaps).
- **Rows** are 44 px (48 on coarse pointers), separated by 1 px `rule`, with `hover` on hover. A selected row (from M3) gets a 3 px `accent` bar on its left edge inside the card, `band` ground and `aria-selected`.

**The identifier cell.** First column, sticky when the table scrolls sideways. A 48 × 28 `band` tile (`radius-xs`) holding the record's silhouette (§9.12's drawings at thumbnail scale, `muted` strokes, no accent), then the identifier in `ident` as an `ink` link. Records with no drawing (customers, locations, drivers) skip the thumbnail; drivers never get a picture or an avatar of a person.

**Column order.** Identifier, then status (Documents or Availability, so exceptions scan down one column), then detail columns. Numbers right-aligned with tabular figures and units in the cell. An empty optional cell shows `—` in `muted`; reading cells use No data.

**Density.** At 1440 × 900, with the section pills in the title row (§10.5), rows start at y = 254 (strip 56, gap 16, header 58, gap 20, filter row 56, table header 40, card top 8), so 14 full rows show; with the pills on their own row (below 1280), 13. Both meet the target of 13.

**Below 640 px.** Tables of up to six columns become stacked records inside the same card: each record a block between `rule` lines, identifier and status on the first line, label and value pairs below in two columns. Wider tables scroll sideways inside the card with an edge fade and the identifier column sticky.

**Sorting** (when added): header buttons with `aria-sort` and a 12 px chevron.

### 9.6 Cards, and detail-page anatomy

**Card.** `surface`, `radius-card`, level 1, padding per §6.1.
- Header row: an optional 32 px icon chip (`band` circle, 16 px `ink` icon), the card title (`text-card-title`, an h2 or h3), then card actions on the right (small secondary buttons or one quiet link).
- Content: inner tiles (§9.11), a detail list, a ledger (§9.5) or a drawing.
- **Two boxes deep at most:** card, then tile. Never a card inside a card or a tile inside a tile. Sub-sections inside a card use a heading and 20 px of space.
- **A linked card** (the whole card opens a record or a filtered list) is one `<a>` with its title as the accessible name, lifts 2 px on hover (§11) and shows a 16 px chevron at the top right in `muted`.

**Detail list.** A `<dl>` in `band` tiles of label (`text-label`, `muted`) and value (`text-body`, or `ident` for identifiers), two columns from 640 px inside wide cards, one column in zone cards. Empty optional fields fold (§9.2).

**Detail page anatomy** (vehicles, trailers; drivers adapt it, §18.5).
1. Breadcrumb and the page action row: the breadcrumb left; on the right the **primary action** (for example "Record reading") and a "More" menu (Change availability, Archive).
2. **Left zone:** four figure tiles (2 × 2), then the details card.
3. **Centre:** the hero card (the h1 is the identifier in `ident-hero`, §9.12), then the record's working cards (Documents, readings).
4. **Right zone:** the history rail for this record (§9.14).

Below 1280 px the right zone moves under the centre; below 1024 the page is one column, hero first (§7).

### 9.7 Disclosures, dialogs, drawers

**Inline first.** The `<details>` pattern (archive, change availability, record reading) stays the default, drawn as a full-width row inside a card: a 16 px chevron, the title, and the form opening in place below the row (never above it).

**Dialog.** Native `<dialog>` with `showModal()`, only for a destructive confirmation whose consequence must be read, or an interruption the user must answer. `w-dialog`, `radius-card`, level 3, padding 24: title (`text-heading`), one paragraph, actions on the right (Cancel quiet, then the danger confirm).

**Drawer.** Right side, `w-drawer`, level 3, `radius-card` on its inner edge. Specified for M3.

### 9.8 Toasts and inline messages

**Inline messages** are the default for form results (the `Message` component): an error in `critical-subtle` with `critical-text`, an icon and `role="alert"`; a notice in `success-subtle` with `success`, an icon and `role="status"`. `radius-tile`. They sit beside or below the button that caused them (§9.2), and their space is reserved where the result is expected, so nothing below them jumps.

**Toasts** only confirm an action after a redirect ("Driver added"). Bottom right (bottom centre above the safe area on phones), `raised`, level 2, `radius-tile`, `role="status"`, 5 s, paused on hover and focus, a "Dismiss" button, one at a time. Errors are never toasts.

### 9.9 Identifiers (every kind of cargo)

Every identifier is set in an `ident` style and segmented only where its real-world format defines segments.

| Identifier | Shown as | Treatment |
|---|---|---|
| Container number | `ABCU 123456 0` | Owner code and category, serial, then the check digit in a 1 px `line-strong` box (`radius-xs`, 0.2em side padding, same text colour). A failed ISO 6346 check warns and doesn't block: "Check digit doesn't match. Check the number on the container." Attention pill on forms and detail pages; marked pill in lists. Examples use `ABCU 123456 0`, whose check digit is valid. |
| Vehicle and trailer registration | `XX 000-000`, exactly as entered | `ident`. In the hero it is the h1 in `ident-hero`, unframed. In combination displays (M3) each registration sits in a frame: 1 px `line-strong`, `radius-xs`, 2 × 6 px padding, never filled, never yellow or white, so it doesn't imitate a number plate. |
| Fleet number | `H07`, as entered | `ident` in `ink`, after the registration: `XX 000-000 · Fleet no. H07`. From M3, pickers and combinations lead with it when there is one: `H07 · XX 000-000 + XX 000-000`. |
| Shipment, trip, POD and seal references (M3 to M5) | Each milestone's format | Segmented only if the format defines segments. Customer references as entered. |

**Behaviour.** Segment spaces are real characters, so copying gives `ABCU 123456 0`. The box is a CSS border on a span, so screen readers read the number plainly. Search tolerates missing spaces and a missing check digit.

**General cargo.** A company that never moves a container still sees the rule on every list's first column and every hero. The Containers section (M5) stays out of the navigation until the company records its first container unit (Owen, 20 Dec).

### 9.10 Empty, loading and error states

| State | Pattern |
|---|---|
| First run (no records) | A card: one sentence on what the list holds and why it matters, then the primary action and a secondary one ("Import from a spreadsheet"). In hero slots, the stage shows a dashed `line-strong` outline of the slot, not a drawing, with the sentence inside. No illustrations. |
| No results after filtering | "No vehicles match these filters." plus a "Clear filters" quiet button, inside the list card |
| Loading | **A skeleton per shape**, built from the same components at the same sizes: tile (32 px chip circle, a 40 % label bar, a 28 px figure bar), hero (title bar, then a `track` stage at the hero's exact aspect ratio), list card (filter row, header strip, ten 44 px row bars), rail items (four item outlines). Bars are `track` on `surface`. **Static**: no shimmer in any mode. Space is reserved, so nothing shifts when data arrives. |
| Page error | "This page didn't load… Your data is safe." in a card, with "Try again" (secondary) and "Back to the dashboard" (quiet) |
| Partial or missing data | The slot stays, with Stale or No data per item (§8.4). Never hide the slot to avoid an empty state. |
| Not permitted | The slot or card is left out entirely and the grid reflows; whole pages show the 403 card (§8.5) |
| Not found | "We couldn't find that record." plus a link back to the list. It never reveals that another company's record exists. |

### 9.11 Figure tiles (new)

The reference's small square cards, filled with recorded figures only.

- A linked card (§9.6) at least 128 px tall in a 2 × 2 grid (left zone) or a row of four (768 to 1023).
- Top: a 32 px icon chip (`band` circle, 16 px `ink` icon). Top right: the 16 px chevron when the tile opens something.
- `text-label` label ("Documents due"), then the figure (`text-figure`), then one line: a pill, a provenance line or a plain sub-line (`text-small`, `muted`).
- **The tile opens exactly what it counts.** "7 documents due" opens the documents list filtered to expired plus due within the company's window and shows exactly 7 rows (the same query, `listExpiringDocuments`, so they can't disagree).
- A figure is a count, a reading or a date. Never a percentage or score that isn't a defined KPI with a formula in doc 03 (D6: no unexplained composite scores).
- Not permitted: the tile is left out and the grid fills with the next tile. Zero is shown as 0 only when the viewer may open the list and it truly has none, with a sub-line such as "Nothing due in 30 days".

### 9.12 The hero slot, and the 2D to 3D contract (new)

**What it is.** One card per overview and detail screen whose stage shows the record itself, drawn from its recorded type. It is the page's one hero; no other card gets a drawing at this size.

**Anatomy.**
1. Header row: icon chip and card title ("Truck-tractor", "Next to act on"), and on the right, icon buttons for the hero's controls. In D1 there are none except "Previous" and "Next" on the dashboard's hero (§18.2). The "3D view" control appears only once a 3D view exists and works on this device.
2. The identifier: on detail pages the h1, in `ident-hero`, with its Sample pill if any, then a line of facts (`text-body`): fleet number, type, axles, and the availability pill.
3. The stage: `radius-tile`, `band` ground, a fixed **16:7 aspect ratio** (min height 200, max 320), the drawing standing on a `track` floor with a soft shadow under the wheels.
4. Below the stage, the nominal-dimensions line when the drawing shows one (M3 containers): "Nominal 40 ft high cube (45G1): 12.19 × 2.44 × 2.90 m", in `text-small` `muted`, always with the word "Nominal".

**The 2D drawings (now).** One SVG side elevation per recorded type, authored in-house (original, no third-party asset):
- Vehicles: truck-tractor, rigid truck.
- Trailers: tri-axle, skeletal 20, skeletal 40, skeletal combo, interlink, superlink, tautliner, reefer, flat deck, and a generic trailer for "other". From M3, interlinks and superlinks split into front and rear drawings (Owen, 20 Dec).
- From M3: a combination (truck-tractor plus 0 to 2 trailers) composed from its units, and a container on its trailer: an `elevation-container` grey box, 20 or 40 ft by its ISO size-type code, its number set on the side in `ident` with the boxed check digit, **no logo of ours or anyone's**.
- **Solid, shaded artwork** (changed 25 Dec 2026, was line work): flat fills with translucent light and shade, dark tyres and chassis, standing on a `track` floor with a soft shadow. Neutral parts use the `art-*` tokens. **The unit the page is about** has its body in solid `accent`; any other unit is `art-body` grey. The outlined version looked thin beside the reference's solid hero.
- **Fitted to the stage** (changed 25 Dec 2026, was one scale for every record): a drawing fills up to 88 % of the stage's width or 70 % of its height, so a truck-tractor is as present as an interlink. Units drawn together (M3 combinations) share one scale and keep their proportions.
- The drawing shows only what is recorded: its type, and its axle count if recorded. If the axle count isn't recorded, it draws the type's usual axles and the facts line says "Axles not recorded". The orange marks the record and never claims a paint colour. It never draws liveries, number plates, logos, people or cargo that wasn't recorded.
- `role="img"` with a text alternative built from the same data: "Side view drawing: truck-tractor XX 000-000".
- At list scale (§9.5) the same drawings render as 48 × 28 thumbnails, in the neutral `art-*` greys.

**The 3D upgrade contract (later, separate step; D14 guardrails).** The 3D view is not built in D1. When it is, it must:
1. **Use the same slot.** Same card, same 16:7 stage, same size before and after (no layout shift). The 2D SVG renders first on the server and stays in the DOM as the fallback.
2. **Take the same data.** It receives the same `units` description (type, axles, size-type code, which unit is "this one") that the 2D drawing receives, and nothing else. No position, no motion and no reading appears in 3D that the 2D doesn't show.
3. **Load only after the page works,** and only when the user presses "3D view". It never blocks an action. It falls back to the 2D drawing when WebGL is missing, the device is slow, the model fails, or `prefers-reduced-motion` is set (then 3D is offered but opens at a fixed angle with no camera tween).
4. **Never move by itself.** No auto-rotate, no idle spin, no animated driving. The camera opens at the 2D side-elevation angle; the user may orbit (damped) and press "Reset view". Vehicles appear only at recorded positions, and are never animated along a route without real data (rule 2).
5. **Keep the same meanings.** Orange marks "this unit" only; the identifier stays in HTML above the stage, not only painted on the model.
6. **Use a licensed model** approved by Owen (§13.1), within a size and frame budget the accessibility and performance engineer sets before the build.

### 9.13 Segmented control (new)

The section navigation inside a group (Vehicles, Trailers, Expiring documents, Document types, Import), drawn as a pill row in the page header.

- A `track` pill, 4 px padding; items are links, 36 px tall (44 coarse), 14 px side padding, `text-ui`.
- The current item: a `surface` thumb with the thumb shadow, `ink` at 600 and `aria-current="page"`. Other items: `muted`, `hover` turns them `ink`.
- It is navigation, not ARIA tabs; the thumb doesn't slide between items (each item is a page load).
- When it doesn't fit, it scrolls sideways with an edge fade; it never wraps.
- The same component, with buttons instead of links and `aria-pressed`, serves in-card switches later (for example "2D | 3D").

### 9.14 Recent rail (new)

A card in the right zone that lists recent records the viewer may open.

- Header: icon chip, title ("Recently changed"), and "View all" (small secondary) only where a full list exists and the viewer may open it.
- Items (up to 4 at 1280 and up; 6 in the grid below 1280): each is a linked `band` tile (`radius-tile`, padding 12):
  - line 1: the identifier in `ident`, a Sample pill if any, and on the right one pill (the worst status, or plain);
  - line 2: the type in `text-small` `muted`;
  - a white inner stage 72 px tall with the record's drawing at small scale (vehicles and trailers only);
  - last line: "Updated 21 Dec 2026, 14:05" in `text-small` `muted`, and what changed ("Availability set") when known.
- The item shown in the hero (dashboard) gets the inset accent ring and `aria-current="true"`.
- **Privacy.** The rail is built from records the viewer may list, ordered by their last update, not from the audit log. It names the person who made a change only for viewers with audit access, and it never shows driver personal fields.
- On a detail page the same card becomes **History** for that record (availability changes, documents added, readings), newest first.

### 9.15 Schematic map (new; no tiles)

Until Owen approves a tile provider (rule 9), maps show recorded pins on a plain schematic.

- A card titled "Locations on the map". The stage is `band`, `radius-tile`, 4:3.
- Pins are placed by an equirectangular projection with a cos(latitude) correction, fitted to the bounds of the recorded pins plus 10 % padding.
- **Optional outline:** South Africa's coastline and borders from Natural Earth (public domain) as a 1 px `rule` line. It is free and needs only the lead agent's asset approval, which is pending; without it, the stage shows pins and a scale bar only.
- Pin shape differs by location kind, with an icon inside (depot, terminal, empty depot, customer site, border post, weighbridge): `ink` fill, white icon, 24 px. A selected pin uses the accent. Labels give the town, beside pins, when there are 8 or fewer. Pins that would cover each other share one round pin with their number. The list below names up to four, then links to all.
- Under the stage: "6 locations with a position · 2 without", where "2 without" links to the filtered list, and a Manual provenance pill ("Positions typed in").
- **No vehicles on the map until positions are recorded** (driver events from M4, integrations from M6). Until then the card says "No vehicle positions recorded." No route lines, no movement, no animation.
- Keyboard and screen readers get the same pins as a list of links below the stage; the stage itself is `aria-hidden`.

### 9.16 Keyboard accelerators (new)

For the dispatcher's day. None of them animate (Emil: never animate keyboard-initiated actions).

| Keys | Does |
|---|---|
| `/` | Focuses the current list's search field |
| `n` | Opens the page's "Add …" action, on list pages where the viewer may add |
| `g` then `d` / `v` / `t` / `r` / `c` / `l` / `s` | Go to dashboard, vehicles, trailers, drivers, customers, locations, settings (only those the viewer may open) |
| `?` | Opens the shortcuts dialog |
| `Esc` | Closes the open menu, sheet or dialog |

- They never fire while focus is in an input, select, text area or `contenteditable`.
- **WCAG 2.1.4 (single-character shortcuts):** "Your account" gets a "Keyboard shortcuts" switch (on by default) to turn them off, kept in the browser's local storage (no new column).
- The shortcuts dialog lists only the shortcuts the viewer can use, with `radius-xs` key chips.

---

## 10. App shell

### 10.1 Navigation data (unchanged model)

Navigation is data: `{ group, href, label, icon, anyOf: Permission[], match: string[], visibleWhen? }`. An item appears only when the viewer holds one of its permissions; a group with no permitted items doesn't appear; a group with one item is a plain link; there are no greyed-out or "coming soon" items. The same predicate guards the pages, so navigation and 403 checks can't drift apart.

| Group (rail) | Sections (segmented row) | Later |
|---|---|---|
| Dashboard | – | – |
| Operations | – (appears at M3) | Shipments, Trips, Dispatch (M3); Containers (M5, once a container unit is recorded) |
| Fleet | Vehicles, Trailers, Expiring documents, Document types, Import | Inspections and Defects (M4), Maintenance (M7), Fuel and expenses (M7) |
| Directory | Drivers, Customers, Locations, Subcontractors | – |
| Insights | – | Reports (M8), Daily brief (M11) |
| Settings (rail foot) | Company, Members, Audit log | Billing and AI usage (M10, M11); Data and privacy (M12) |
| Alerts | – | From M6: an icon button with a count pill in the top strip, not a rail group |

**One noun for places: "Location".** The section, the forms and the map say "Location" ("Add location", "Locations on the map"). "Customer site", "Depot", "Terminal" and the rest are location kinds and appear only as kinds. "Place" and "site" are not used as general nouns (today "Add a place" on `/locations/new` changes to "Add location").

### 10.2 Tier 1: the icon rail and the top strip (from 1024 px)

**The rail.** A white card (`surface`, level 1, `radius-card`), 72 px wide, 16 px from the viewport's left edge, starting under the top strip and running to 16 px above the bottom, sticky.
- Items are 44 px circles centred in the rail, 8 px apart: a 20 px `ink` icon on `surface`; hover `band`.
- **The current group:** `accent` circle, `on-accent` icon, `aria-current="page"` on its link. That is the only orange in the shell.
- Collapsed, each item has a tooltip with its label (after 400 ms on hover, at once on keyboard focus; instant for neighbours once one is open).
- At the foot: Settings, then the expand toggle (icon button, `aria-expanded`, "Show labels").
- **Expanded** (232 px): rows 44 px tall, `radius-pill`, icon plus label (`text-ui`); the current row is `accent-subtle` with its icon circle in `accent` and its label at 600; the current group's sections are listed under it, indented 52 px, as plain links (`text-small`, current in `ink` 600). From 1024 to 1599 the expanded rail overlays the work area (level 2), closing on Escape, outside click or navigation. From 1600 it is pinned open and pushes the work area. The user's pin choice is kept in a cookie read by the server layout.
- Each group links to its first permitted section; there are no group panels.

**The top strip.** 56 px, on the canvas (no fill, no rule), not sticky beyond the rail's top.
- Left, above the rail: the mark and wordmark, linking to the dashboard ("SmartFleet, dashboard").
- Centre: reserved for global search when Owen dates it (§13.1). Empty until then; no placeholder.
- Right: from M6 the Alerts icon button with its count pill; then the **company control**, a `surface` pill (level 1) with the company name (14/600, truncated at 200 px, full name in `title`) and the role and trial line (`text-small`, `muted`), opening a menu (Switch company, Company settings); then the **account control**, a 36 px initials circle (`band`, `ink` 600), named "Account: A. Sample", opening a menu with name and email, "Your account", "Keyboard shortcuts", and "Sign out" below a rule.
- No attention counts on rail items (as decided on 20 Dec: they would go stale and repeat the dashboard).

### 10.3 Tier 2: sections in the page header

The current group's sections are the segmented control (§9.13) in the page header. From 1280 px it sits in the title row, right-aligned before the primary action; below 1280 it sits on its own row above the title. Pages without a group (Dashboard, Your account) have none.

### 10.4 Below 1024 px

| Width | Shell |
|---|---|
| **390** | A sticky top bar, 56 px, `surface` with a 1 px `rule` under it: a "Menu" button (44 × 44, icon plus visible label), the mark, the current group's name (truncated), and the initials circle on the right. "Menu" opens a full-height sheet from the left (`w-sheet`, `<dialog>`, focus trapped, Escape and scrim close it, focus returns to the button) holding the company block with switching, every group with its sections, then Your account, Keyboard shortcuts and Sign out. Content padding 16; one column; buttons full width. `scroll-padding-top` covers the bar so focus is never hidden. |
| **768** | As 390, with the company name in the bar. Padding 24. Tiles four across; detail lists and forms two columns. |
| **1024** | Rail (collapsed) and top strip. Padding 24. Bento in two zones (§7). |
| **1440** | Padding 32, card padding 24, gaps 20. Three zones. Rail collapsed (pinned from 1600). |

### 10.5 Page anatomy (every app page)

1. Shell: rail and top strip (or the phone bar).
2. The sample band, if any.
3. Breadcrumb (detail and nested pages), `text-small` `muted`, the last item not a link.
4. Page header: the h1 (`text-display` on the dashboard, `text-title` elsewhere; on detail pages the h1 is in the hero, §9.12) and a one-line intro in `muted` with `text-wrap: pretty`; on the right the segmented sections (from 1280) and the one primary action. Below 640 the primary action goes under the intro, full width.
5. The attention line, if any: pills such as "2 expired · 5 expiring within 30 days", each a link to its exactly-filtered list. The window is the company's own setting, never hard-coded.
6. Content: cards on the canvas.

### 10.6 Dashboard information hierarchy

The dashboard answers only what recorded data can answer, in this order. Its full layout and slot table are in §18.2.

1. **What needs someone now:** figure tiles for documents to renew and fleet not operational, and the hero's "Next to act on" record.
2. **Readiness:** availability counts as bars, by vehicles and trailers.
3. **Where things are:** locations with recorded positions.
4. **What changed:** the recent rail.
5. **Getting set up:** the set-up checklist, until each step is proven done by records; then it leaves.

Every figure needs the permission of the list it opens; a figure the viewer can't open is left out. Sample rows are never counted. No tiles for shipments, trips, readings, AI or vehicle positions until their milestones (§18.2 shows where each arrives).

---

## 11. Motion principles

Motion shows a change of state and nothing else. Restraint is the brand: the product loads into a task and nobody watches it load.

**Curves.** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for entries and feedback; `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` for the sheet; `ease` for colour changes. Never `ease-in` on UI.

| What | Motion | Duration |
|---|---|---|
| Colour and background on hover | colour only | 120 ms `ease` |
| A linked card or tile under a fine pointer | `translateY(-2px)` and shadow to level 1-hover | 160 ms ease-out; back in 120 ms |
| Button and pill press | `scale(0.97)` | 120 ms ease-out |
| Menus and popovers | opacity 0 to 1, `scale(0.97)` to 1 from the trigger's side | 150 ms in, 100 ms out |
| Expanded rail (overlay) | opacity and `translateX(-8px)` to 0 (never animating width) | 160 ms in, 120 ms out |
| Phone sheet | `translateX(-100%)` to 0 | 240 ms `ease-drawer` in, 180 ms out |
| Dialog | opacity and `scale(0.98)` to 1, centred | 180 ms in, 120 ms out |
| Toast | opacity and `translateY(8px)` to 0 | 200 ms in, 150 ms out |
| Hero 2D to 3D (later) | crossfade in the same box | 200 ms |
| 3D "Reset view" (later) | camera tween | 400 ms ease-in-out; instant under reduced motion |

**Rules.**
- Hover motion only under `@media (hover: hover) and (pointer: fine)`. Touch gets the press state only.
- Animate `transform` and `opacity` only; never width, height, top or margin.
- CSS transitions, not keyframes, so everything can be interrupted and reverses from where it is. Motion for React only where CSS can't do it (no dependency implied).
- Exits are faster than entries.
- **Instant on purpose:** focus rings, validation messages, status changes, the current rail item and segmented thumb, anything started from the keyboard (`/`, `g` sequences, `?`).
- **Never:** auto-spinning or idle-rotating 3D; count-up figures; staggered page-load or scroll fade-ins; parallax; pulsing Live dots or pills; skeleton shimmer; any movement of a vehicle without recorded positions.

**Reduced motion.** Transforms are removed: the card lift becomes the shadow change alone; presses have no scale; menus, sheet, dialogs and toasts fade in 120 ms or appear at once. Nothing essential waits for an animation.

---

## 12. Sign-in, sign-up, verify, invite, MFA and choose company

Plain, honest forms. The real form is always the first thing that works, and it never moves.

**Below 1024 px.** One column on `ground`: the mark and wordmark, then the form card (`surface`, `radius-card`, level 1, padding 24, or 32 from 640, `w-auth`) holding the h1 (`text-title`), one `muted` sentence, the fields and a full-width primary (ink) button. The card's top is set from the viewport (`svh`), not centred on its own height, so an error never re-centres it (commit `317f5b2`).

**From 1024 px.** Two cards on the canvas, 16 px apart, both `radius-card`:
- **Left, 45 %: the brand card.** `surface`, with the mark and wordmark, one plain sentence on what SmartFleet does (only what has shipped), and a large still 2D drawing of a truck-tractor and tri-axle trailer from the hero set, the tractor in `accent-subtle` with an `accent` outline. It is an illustration, so it carries no registration, figures, map or position. It doesn't animate. This is where the post-M12 sign-in story would live.
- **Right: the form card,** as above, its top fixed from the viewport.

**Details (unchanged).** Password fields have a "Show" toggle (`aria-pressed`). The one-time code is one input. Sign-in errors stay generic; rate-limit messages say when to try again. Invite acceptance first shows the company and the role offered. Choose company lists companies as full-width rows inside one card (name, then a role pill), each a button at least 48 px tall. MFA enrolment shows the QR code on a white tile in both modes, with the manual key in `ident` and a copy button whose label swap keeps its width.

---

## 13. Decisions

### 13.1 Open for Owen (answered 21 Dec 2026)

Owen's answers: **O1** Geist (picked from the side-by-side render with Manrope); **O2** and **O4** as recommended; **O3** yes, labelled and not counted in figures; **O5** orange tile, ink wordmark; **O6** approved. The lead agent approved §13.2 the same day. Record: `docs/planning/README.md`, "Answered 21 Dec 2026".

| # | Question | Recommendation |
|---|---|---|
| O1 | **The text face.** Geist or Manrope (both OFL, self-hosted through `next/font`, no new dependency). | **Geist** (§5.1). Decide from the side-by-side specimen `frontend-engineer` renders in slice 1. |
| O2 | **Global search.** The reference has a central search pill; global search is undated (decision 16 of 20 Dec). | Keep the slot reserved and empty in D1. Date it after M3, when shipments and trips make it most useful. It must be filtered by permission on the server and never match driver personal fields for roles without `drivers.pii.view`. |
| O3 | **Labelled sample records for demos.** The first minutes of a demo decide the sale, and an empty company makes the bento look bare. | A "Load sample fleet" action for demo companies only, creating `is_sample` rows: vehicles, trailers, drivers, locations with typed positions. Every one carries the Sample pill and the page band. Dashboard figures keep excluding samples, and the hero and rails show sample records with their pill. Owen confirms whether demo companies may count samples in figures (my advice: no, show "0 on record · 8 sample" instead). |
| O4 | **The 3D model source and licence** (for the later 3D step). | Author our own low-poly glTF models from the 2D drawings' dimensions, so we own them outright. Second choice: CC0 models. Avoid CC BY models that need an on-screen credit, and anything "free for personal use". |
| O5 | **The mark's colour.** Orange left the logo on 20 Dec; orange returned as the brand colour on 21 Dec. | The tile in `accent`, the wordmark in `ink` (§4.5). |
| O6 | **This blueprint** as the build spec for the redesign. | Approve, then build in the order of §14.2. |

### 13.2 For the lead agent (no cost; asset or approach approvals)

- The Natural Earth outline for the schematic map (public domain, §9.15).
- The pin cookie for the expanded rail (§10.2) and the local-storage switch for shortcuts (§9.16).
- Two new server reads, both inside `withTenant` and filtered by permission: "next to act on" (§18.2) and "recently updated records" (§9.14).

### 13.3 Earlier decisions (20 Dec 2026) and what happened to them

| # | Decision | Now |
|---|---|---|
| 1 | B build spec approved | Superseded by this revision once Owen approves it |
| 2 | Container blue for actions | Superseded: ink actions, orange accent (§4.3) |
| 3 | Barlow faces | Superseded: Geist (for Owen to confirm) and Plex Sans Condensed (§5) |
| 4 | Neutral stack-tile mark | Geometry kept; colour open (O5) |
| 5 | Architect's grouping and `anyOf` nav model | Kept (§10.1); groups now in the rail |
| 6 | Containers section hidden until the first container unit | Kept (§9.9) |
| 7 | List and detail split for Trips and Dispatch in M3, with a safe `from` back link | Kept; the split uses a 480 px list card beside the detail bento from 1280 px |
| 8 | One in-house SVG icon set | Kept; round caps and joins now (§8.1) |
| 9 | Permission-gated dashboard figures, no counts on groups, trial line plain until M10 | Kept (§9.11, §10.2, §8.5) |
| 10 | Domain wording (Operational, fleet numbers in ink, unfilled frame, expiry wording) | Kept |
| 11 | Dark mode follows the system | Kept |
| 12 | `PRODUCT.md` | Done |
| 13 to 16 | "Operational"; superlinks split; full access after a trial before billing; global search undated | Kept (search is O2) |

---

## 14. From today's code to this blueprint

### 14.1 Token mapping (for `frontend-engineer`)

| Today (`globals.css`, `layout.tsx`, components) | Becomes |
|---|---|
| `ground` `#e3e6e9` | `ground` `#F3F3F1` |
| `surface`, `raised`, `band`, `hover`, `ink`, `muted`, `rule`, `line-strong` | Same names, new values (§4.1, §4.2) |
| `primary` `#1d4e89` (blue) and `primary-hover` | `primary` `#1A1A17` (ink) and `#3A3A35` |
| `primary` as link colour | `ink` with an underline in running text |
| `primary-subtle` (selected row) | `band` plus the 3 px `accent` bar |
| `focus` blue | `focus` ink |
| `shell`, `shell-raised`, `on-shell`, `on-shell-muted`, `shell-indicator`, `shell-focus` | Removed; the rail is a `surface` card |
| – | New: `track`, `neutral-pill`, `bar`, `accent`, `on-accent`, `accent-text`, `accent-subtle`, `elevation-container` |
| `--radius-xs` 2, `--radius-sm` 4 | `radius-xs` 4, `radius-control` 12, `radius-tile` 14, `radius-card` 20, `radius-pill` |
| `--shadow-raised`, `--shadow-overlay` | Elevation levels 1, 1-hover, thumb, 2, 3 (§6.3) |
| `--font-text` Barlow, `--font-data` Barlow Semi Condensed | `--font-text` Geist; `font-data` uses become `font-text` with tabular figures |
| `--font-ident` Plex Sans Condensed | Unchanged |
| Type tokens `title`, `heading`, `subheading`, `body`, `ui`, `small`, `data`, `data-head`, `ident`, `ident-lg`, `figure`, `nav`, `plate` | The §5.2 scale: `display`, `title`, `heading`, `card-title`, `body`, `input`, `ui`, `field-label`, `label`, `small`, `figure`, `pill`, `ident`, `ident-lg`, `ident-hero` (`data` becomes `body`, `data-head` becomes `label`, `plate` becomes `pill`, `subheading` becomes `card-title`) |
| Top bar with group panels (`_shell/top-bar.tsx`, `primary-nav.tsx`) | The rail and top strip (§10.2) |
| Section tab row | The segmented control in the page header (§9.13) |
| `--app-sticky-top` values | Strip 56 from 1024; phone bar 56 below |
| Ledger table with column rules | Ledger inside a card (§9.5) |
| Panels (`radius-sm`, 1 px rule) | Cards (§9.6) |
| Plates and marks in `records.tsx` | Attention, marked and plain pills (§8.1) |
| Loading skeleton (one ledger shape) | Per-shape skeletons (§9.10) |
| Press `translateY(1px)` | `scale(0.97)` (§11) |
| `--default-transition-duration` 120 ms, `cubic-bezier(0, 0, 0.2, 1)` | 120 ms for colour; `--ease-out` for movement (§11) |

### 14.2 Implementation order (build slices)

Each slice ends with: `npm run check`, the e2e tests, the layout-shift harness (`tools/layout-shift`) at 390 and 1440 on Slow 4G, `ui-qa-engineer` screenshots at 390, 768, 1024 and 1440 in light and dark, an Impeccable critique and audit on the rendered pages (Taste's system rules as the checklist), a reduced-motion pass, and the security-leak review. Screens stay working between slices.

1. **Tokens and shell.** §4 to §6 tokens; Geist and Plex through `next/font` (plus the specimen for O1); the card, tile, pill, button, input, segmented control and icon-button primitives; the rail, top strip, phone bar and sheet; the per-shape skeletons; the mark. All existing pages render on the new material with no layout change yet.
2. **Dashboard.** Figure tiles, the hero slot with the 2D drawing set (vehicles and all ten trailer types), "Next to act on", readiness bars, the schematic map, the recent rail, the set-up card. Needs the two server reads in §13.2.
3. **Detail pages.** Vehicle and trailer detail in the three-zone bento with the hero and History rail; driver detail (§18.5); customer, location and subcontractor detail as two-zone cards; empty fields folded.
4. **Lists.** The ledger inside a card with thumbnails, the filter row, the attention line, exactly-filtered links from the dashboard, stacked records on phones, `/` and `n`.
5. **Auth screens.** The brand card and form card (§12).
6. **Forms and the rest.** Create and edit forms (Cancel beside submit), import, members, audit log, company settings, Your account; the `g` sequences, `?` dialog and the shortcuts switch.

---

## 15. Review findings folded in

### 15.1 Product architect (20 Dec 2026, still in force)
- Navigation grouping and data model (§10.1).
- URLs use the users' words: `/shipments`, `/trips`.
- The dashboard shows honest contents only; spec widgets wait for their milestones (active vehicles and trips M3, inspections M4, containers M5, map positions, KPIs and alerts M6, AI brief M11).
- Already fixed in code: no "Idle" badge (activity is derived), Fleet sections filtered by permission, trial wording only while on trial.

### 15.2 Logistics domain specialist (20 Dec 2026, still in force)
- One formatter (`src/domain/format.ts`) for numbers, mass, money and dates; missing values never 0.
- "Active" and "Archived"; drivers may say "Inactive".
- Dispatch wording until M3 (§8.2).
- The worst-expiry Documents column (§8.2).
- Map position reads "Manual · entered by {name}, {date}" once who-and-when is recorded.
- Example data is obviously fictional (`0XX XXX XXXX`, `XX 000-000`, "Sample Driver").
- Owen's answers on interlinks, superlinks, licence codes and PrDP, terminals, goods-in-transit insurance and the driver app are in §16 and planned in M3 and M4.

### 15.3 My critique of the built D1 screens (21 Dec 2026, Assessment A and addendum, summarised)

**Look (now resolved by this revision).**
- Material: canvas about `#F3F3F1`, white cards at radius 20 outer and 14 inner, a soft two-layer shadow, few borders; dark composed separately (§4, §6).
- Shell: an icon rail with a labelled expand, sections as a pill segmented row in the page header (§9.13, §10).
- Type ladder: display 40/44, title 28, card title 16/600, body 15, label 13 muted, figure 28/500 tabular, identifier hero 48 to 64 (§5.2).
- Colour: ink buttons; orange `#F26A21` as accent only; white on orange fails at 3.06:1, so never text; `#C2410C` if orange text is ever needed; status pills always icon and text, yellow for attention, red for critical, orange never a status (§4.3, §8.1).
- Layout: a three-zone bento for dashboard and detail from 1280, the right rail below at 768 to 1279, one column hero-first at 390 (§7).
- Lists: a dense table inside one rounded card, 44 px rows, a silhouette thumbnail in the identifier cell, 13 or more rows at 1440 × 900 (§9.5).
- Slots: each of the reference's slots mapped to a recorded fact, with its M3 equivalent (§18).

**Behaviour (still valid, folded in).**
- Only attention pills are bold (§8.1).
- Dashboard figures open exactly-filtered lists (§9.11).
- Detail pages get the primary action in the header and a right rail (§9.6).
- Empty fields fold (§9.2).
- Drivers without credentials show "No licence or PrDP recorded" as an attention pill (§18.5).
- Per-shape loading skeletons that match the new cards, and no layout shift: form results beside or below the button, cards never re-centre (§9.2, §9.10, commit `317f5b2`).
- Keyboard accelerators `/`, `n`, `g` plus a letter, `?` (§9.16).
- One noun for places: "Location" (§10.1).
- Cancel beside submit (§9.1).
- `text-wrap: pretty` on intros (§5.2).

---

## 16. Owen's decisions (20 Dec 2026), kept as the record

| # | Question | Decision | Status on 21 Dec |
|---|---|---|---|
| 1 | Direction | B, Container stack | Superseded (§17) |
| 2 | Orange in the logo | Dropped | Reopened (O5) |
| 3 | Interlinks | Split into front and rear trailers | In force (M3) |
| 4 | Licence code and PrDP category | Mandatory for every driver | In force (M3) |
| 5 | Starter terminals | City Deep added; Richards Bay keeps its name | In force |
| 7 | Action colour | Container blue | Superseded (§4.3) |
| 8 | The mark | The stack tile | Geometry in force |
| 9 | Containers section | Hidden until the first container unit | In force |
| 10 | Subcontractor goods-in-transit insurance | In the MVP, as a document type | In force (M3) |
| 11 | "Available" | Becomes "Operational" | In force |
| 12 | Superlinks | Split into front and rear trailers | In force (M3) |
| 13 | A trial ending before billing exists | Full access continues | In force |
| 14 | Global search | Undated | In force (O2) |

## 17. Owen's decisions (21 Dec 2026)

| # | Question | Decision |
|---|---|---|
| 1 | Direction | The reference image's look: soft rounded cards on a light canvas, left icon rail, big calm figures, one hero visual per overview and detail screen, a recent-items rail. Every slot holds recorded data or an honest No data or Sample state. |
| 2 | Rounded cards and orange | Both adopted. Orange is the brand and "where you are" colour only, never a status and never small text. |
| 3 | Primary buttons | Near-black ink |
| 4 | The hero | A 2D drawing now (truck-tractor and trailer; the container on its trailer from M3); 3D later as its own step, once a model and its licence are approved, under D14's guardrails |
| 5 | The map | Recorded pins without tiles until Owen approves a tile provider |

---

## 18. Screens: layouts and slots

Each screen lists its layout at 390, 768, 1024 and 1440, then its slots. "No data / Sample" says what the slot shows when nothing is recorded and when sample rows are present. A slot the viewer has no permission for is left out (not listed per row).

### 18.1 Sign-in (and the other auth screens)

| Width | Layout |
|---|---|
| 390 | Mark and wordmark (16 px from the top), then the form card full width with 16 px margins; button full width |
| 768 | The form card at `w-auth`, centred horizontally, its top at 12 svh |
| 1024 | Brand card (45 %) and form card side by side, both full height minus 32 px |
| 1440 | Same, with 32 px card padding; the drawing at about 560 px wide |

| Slot | D1 (M2) | M3 | Later | No data / Sample |
|---|---|---|---|---|
| Brand sentence | What SmartFleet does today: fleet, drivers, customers, documents | Adds shipments and trips once shipped | Post-M12 sign-in story | – |
| Brand drawing | Still truck-tractor and tri-axle trailer, no identifiers | Container on a skeletal trailer may replace it | WebGPU story (after M12) | Illustration, never data |
| Form | Email, password, Sign in; MFA and verify steps | – | – | Errors stay generic |

### 18.2 Dashboard

| Width | Layout |
|---|---|
| 390 | Header (display 28), then the hero, then tiles 2 × 2, readiness, map, set-up card, recent rail (stacked items) |
| 768 | Header (display 32), hero full width, tiles four across, readiness and map side by side, set-up card, recent rail two columns |
| 1024 | Left zone 300 (tiles 2 × 2, set-up card); centre (hero, then readiness and map stacked); the recent rail below, three columns |
| 1440 | Left zone 320 (tiles, set-up card); centre 616 (hero; readiness and map side by side under it); right zone 320 (recent rail, 4 items) |

**Header.** h1: the company name in `text-display`. Intro: "Monday, 21 Dec 2026 · times in South African time". The primary action is "Add vehicle" (for `fleet.manage`), else none.

| Slot | M2 shows | M3 changes | Later | No data / Sample |
|---|---|---|---|---|
| Tile: Documents due | Expired plus due within the window across vehicles, trailers (and driver credentials with `drivers.contact.view`); sub-line pills "2 expired" (critical) and "5 due" (signal); opens the exactly-filtered list | Adds subcontractor goods-in-transit insurance | – | "0" and "Nothing due in 30 days". Samples not counted. |
| Tile: Not operational | Vehicles and trailers in maintenance or out of service (set availability); sub-line links "2 vehicles" and "1 trailer", each to its exactly-filtered list. The split by state is in Fleet readiness (pills wrapped at this width). | Adds "1 blocks a trip" as an attention pill when it conflicts with a planned trip | – | "0" and "Everything is operational" (plain) |
| Tile: Vehicles | Count, sub-line "and 12 trailers" | Becomes **Trips today** (planned, in progress, done; derived) | – | "0" and "Add your first vehicle" link |
| Tile: Drivers | Count, sub-line "3 credentials due" for `drivers.contact.view` | Becomes **Shipments due today**, with "Late: due 14:00, not delivered" pills | – | "0" and "Add your first driver" |
| Hero: Next to act on | The vehicle or trailer with the most urgent recorded issue (oldest expired document, then soonest due, then longest out of service), drawn, its registration in `ident-hero`, the issue as an attention pill ("Licence disc expired 3 days ago"), actions "Open vehicle" and "Record renewal" (for `fleet.manage`); Previous and Next step through the list ("2 of 7"), never on a timer | Shipments join the list: a late shipment shows its container on its trailer, its container number on the box, "Late: due 14:00, not delivered" | 3D view (§9.12) | Nothing to act on: "Nothing needs attention." with the most recently updated vehicle drawn and labelled "Last updated: XX 000-000". No vehicles: the dashed empty stage and "Add your first vehicle". Sample record: its Sample pill beside the identifier. |
| Card: Fleet readiness | For vehicles and for trailers: the total, one stacked bar (`ink`, `signal`, `critical`), then a row per state (Operational, In maintenance, Out of service) with icon, label and count; each row opens its filtered list | Adds a second group, **Activity** (On a trip, Not on a trip), derived from trips | Condition (M6, M7: rule-based labels with factors, never a percentage) | "No vehicles recorded yet." |
| Card: Locations on the map | Pins of locations with typed positions; "6 with a position · 2 without"; Manual pill | Trip stops of today's trips may highlight their locations (recorded stops only, no lines) | Vehicle last-known positions with Live, Manual or Stale (M4 driver events, M6 integrations) | "No location has a map position yet." with "Add position" for `locations.manage` |
| Card: Set up your company | The checklist (company details, depot, vehicles, drivers, customers, invite dispatchers and fleet manager), each step done only when records prove it; pending invitations for `users.view` | Adds "Plan your first trip" | – | Leaves once every step is done |
| Rail: Recently changed | 4 most recently updated vehicles, trailers, drivers, customers or locations the viewer may list | Becomes **Recent shipments** (reference, customer, status derived from legs, due time) with "Recently changed" behind "View all" | Recent POD (M5) | "No changes yet." Sample items carry their pill. |

### 18.3 List page (vehicles as the example; every list follows it)

| Width | Layout |
|---|---|
| 390 | Header (title 24, intro, segmented row scrolling, full-width "Add vehicle"), attention line, then the list card with search and "Filters (2)", stacked records |
| 768 | Header with the segmented row above the title; list card; table up to six columns, then sideways scroll |
| 1024 | Same as 768 with the rail; full table |
| 1440 | Title row: h1 left; segmented control and "Add vehicle" right. Attention line. One list card full width; 14 rows visible |

| Slot | M2 shows | M3 changes | Later | No data / Sample |
|---|---|---|---|---|
| Identifier cell | Silhouette thumbnail by kind or trailer type, registration in `ident`, fleet number after it | – | – | Sample pill after the identifier |
| Documents column | Worst current expiry state (§8.2) | Blocks-dispatch line live | – | "No documents" plain, muted |
| Availability column | Operational, In maintenance, Out of service | – | – | – |
| Activity column | Not shown (no trips yet) | "On trip T-0012" or "Not on a trip", derived | – | – |
| Odometer column | Latest reading with its date | – | Readings from integrations with Live or Stale (M6) | "No reading recorded" |
| Attention line | "2 expired · 5 expiring within 30 days" | Adds dispatch conflicts | – | Hidden when nothing needs attention |

Other lists use the same card: trailers (type, container fits), drivers (driver code, Documents for `drivers.contact.view`, no photo), customers, locations (kind, province, position provenance), subcontractors, expiring documents, document types.

### 18.4 Vehicle and trailer detail

| Width | Layout |
|---|---|
| 390 | Breadcrumb and the action row ("Record reading" full width, More); hero (`ident-hero` 36); tiles 2 × 2; details card; Documents; readings; History |
| 768 | Hero; tiles four across; details and readings side by side; Documents; History two columns |
| 1024 | Left zone (tiles, details) and centre (hero, Documents, readings); History below |
| 1440 | Left zone 320 (tiles, details); centre 616 (hero, Documents, readings); right zone 320 (History) |

| Slot | M2 shows | M3 changes | Later | No data / Sample |
|---|---|---|---|---|
| Hero | The unit's side elevation in accent; the registration as h1; fleet number, kind or trailer type, axles, availability pill | When the unit is on a trip in progress, the drawing shows the combination, this unit in accent, the others neutral with their framed registrations; a container on the trailer when one is loaded on the current leg | 3D view | No axle count: "Axles not recorded". Sample: pill beside the h1. |
| Tile: Documents | Count, worst state as a pill | – | – | "No documents recorded" and "Add document" |
| Tile: Odometer (vehicles) | Latest reading, with Manual provenance (who and when where recorded) | – | Live or Stale from integrations (M6) | "No reading recorded" and "Record reading" |
| Tile: Container fits (trailers) | 1 × 20, 2 × 20, 1 × 40, 1 × 45 as recorded | – | – | "Not recorded" |
| Tile: Next expiry | The soonest-expiring document: its type, date and pill | – | – | "No expiry dates recorded" |
| Tile: Roadworthy | The roadworthy certificate (vehicles) or COF (trailers) document's validity, if the company has that document type | Feeds the dispatch check | – | "No roadworthy recorded" (marked warning) |
| Details card | Kind or type, make and model, year, VIN, ownership, subcontractor, tare and GVM; empty fields folded | – | – | Folded |
| Documents card | The ledger of this unit's documents (type, number, expiry pill), "Add document" | Blocks-dispatch line | – | First-run card |
| Readings card (vehicles) | Odometer history | – | Fuel, temperature for reefers (D5) | "No readings yet" |
| Truck-and-trailer card | Not shown (combinations don't exist yet) | "Last ran with: XX 000-000 + XX 000-000 on trip T-0012, 21 Dec 2026", derived from trips | – | "Not on any trip yet" |
| Right rail: History | Availability changes, documents added or replaced, readings, edits | Trips with this unit | Inspections and defects (M4), maintenance (M7) | "No history yet" |
| Activity | "Activity: No data (trips not yet connected)" in the facts line | Derived "On trip" or "Not on a trip" | – | – |

### 18.5 Driver detail

Drivers are people: no drawing, photo or avatar. The hero becomes the **credentials card**.

| Width | Layout |
|---|---|
| 390 | Action row; credentials hero; tiles 2 × 2; details; Documents; History |
| 768 | Credentials hero; tiles four across; details and Documents |
| 1024 | Left zone (tiles, details) and centre (credentials hero, Documents); History below |
| 1440 | Three zones as for vehicles; History on the right |

| Slot | M2 shows | M3 changes | Later | No data / Sample |
|---|---|---|---|---|
| Hero: credentials | The h1 is the driver's name (`text-title`) and driver code (`ident`); licence code and PrDP category set large in `ident-hero` inside two tiles, each with its expiry pill | Licence code and PrDP category become mandatory; adds "May drive: truck-tractor with up to two trailers (code EC)", derived from the code | Driver app status (M4) | **"No licence or PrDP recorded"** as a signal attention pill with "Add licence" (`drivers.manage`) |
| Tile: Credentials due | Count of expired and due credentials | – | – | "0 · all valid" |
| Tile: Licence expiry | Date and pill | – | – | "Not recorded" |
| Tile: PrDP expiry | Date and pill | – | – | "Not recorded" |
| Tile: Employment | Employee or subcontractor (with the subcontractor's name) | – | – | – |
| Details card | Contact fields only with `drivers.contact.view`; ID and personal fields only with `drivers.pii.view`; anything the viewer may not see is left out, not masked | – | – | Folded |
| Documents card | The driver's credentials and documents | – | Medical certificate if the company adds the type | First-run card |
| Right rail: History | Credential changes, edits (actor named only with audit access) | Trips driven | Inspections submitted (M4) | "No history yet" |

**As built (25 Dec 2026, slice 3).** Three changes from the tables in §18.4 and §18.5:

- Licence code and PrDP category aren't recorded until M3, so the driver's two credential tiles show the expiry date large, with its pill and, where the viewer may see it, the number. The figure tiles would then repeat them, so they are Credentials due, Next expiry, Employment and Home depot. When M3 records the codes, they take the large slot.
- Edit, change availability and archive are one card, "Change this vehicle", at the end of the centre zone: their forms need more room than the 320 px left zone. The header's More menu opens them there.
- At 768 px, details and readings are full width, one under the other: the readings table doesn't fit half the page.

People's names: History names who made a change only for viewers with audit access (§9.14). The availability line under the hero (§8.3) and the odometer reading's provenance (§18.4) name them for everyone who may open the vehicle, on purpose: who set a state or typed a reading is part of whether to trust it. A driver's archive or restore reason is free text about a person, so it shows only with `drivers.pii.view`.

History shows the last edit of the details as one line; the full list of edits stays in the audit log. A location's page shows its recorded position on the schematic map.

### 18.6 Forms (create and edit)

| Width | Layout |
|---|---|
| 390 | One column; the form card edge to edge with 16 px margins; buttons full width (submit, then Cancel) |
| 768 | The form card at `w-form`; two-column field rows where fields pair naturally (make and model, tare and GVM) |
| 1024 and 1440 | The form card at `w-form`, left-aligned in the work area under the page header; from 1280 a 320 px "About this record" card on its right with what the record is used for (no figures) |

- Field groups each in a titled section inside the one card (h2 `text-heading`), not separate cards.
- Error summary at the top after a failed submit (forms with more than four fields); field errors under their fields.
- Footer: primary submit and Cancel (quiet) beside it; the result message below them, its space reserved.

| Slot | M2 | M3 | No data / Sample |
|---|---|---|---|
| Identifier fields | Registration, fleet number in `ident` | Container number with the ISO 6346 warning | – |
| Location position | Latitude and longitude typed in, with "Manual" stated | Pick on the schematic map (still Manual) | – |

### 18.7 Import

| Width | Layout |
|---|---|
| 390 | Steps as a plain progress line ("Step 2 of 3: Check"), one card per step, results stacked |
| 768 to 1440 | A three-item step indicator (not links) above one card per step; the check results as a ledger inside the card |

| Slot | M2 | No data / Sample |
|---|---|---|
| Step 1: Upload | Choose the kind, download the template, the file drop zone | – |
| Step 2: Check | Rows with errors and warnings (row number, field, message), counts in tiles ("48 ready · 3 with errors") | "No rows found in this file" |
| Step 3: Import | Result line under the button ("45 vehicles added"); "Open vehicles" link | – |

### 18.8 Members

| Width | Layout |
|---|---|
| 390 | Members list card (stacked), then pending invitations, then the invite form card |
| 768 | Same, the list as a table |
| 1024 and 1440 | Centre: members ledger card and pending invitations; right zone 320: "Invite a member" form card; the new invitation link renders under that form |

| Slot | M2 | No data |
|---|---|---|
| Member row | Initials circle (not a photo), name, email (`muted`), role as a plain pill, MFA on or off (icon and text), last sign-in | – |
| Pending invitations | Email, role, sent date, expiry, Resend and Revoke | "No pending invitations" |
| Invite form | Email, role, Send invite; result and link below the button | – |

### 18.9 Audit log

| Width | Layout |
|---|---|
| 390 | Filters in a disclosure; entries as stacked records |
| 768 to 1440 | One ledger card full width: filter row (actor, action, record type, date range), then the table |

| Slot | M2 | Later | No data |
|---|---|---|---|
| Row | Time (tabular, SAST), actor, action, the record's identifier as a link (if it still exists and the viewer may open it), one-line summary that never prints personal field values | Support break-glass entries flagged (M10) | "No entries match these filters." |
| Detail | An inline disclosure row with the changed field names (values only where the viewer may see them) | – | – |
