// Class names shared by server and client components (blueprint §6, §9.1 to §9.3, §9.6, §9.11,
// §9.13). A plain module, not 'use client', so server components can call these: a function
// exported from a client module becomes a client reference on the server and can't be called there.

/**
 * The focus ring (§9): 2 px, 2 px offset, never animated, never removed. `outline-hidden`, not
 * `outline-none`, plus `outline-solid` on focus: in Tailwind 4 both outline-none and outline-hidden
 * set --tw-outline-style to none, which `outline-2` reads, so without it the ring never shows.
 * Outlines follow border-radius, so on pills the ring follows the pill shape.
 */
export const focusRing =
  'outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * The press (§11): scale 0.97 over 120 ms ease-out. Colours change over 120 ms `ease`; the focus
 * ring never animates. No scale under reduced motion.
 */
export const press =
  'transition-[color,background-color,border-color,scale] ease-out active:scale-97 motion-reduce:active:scale-100';

/* ---------------------------------------------------------------- Surfaces (§6, §9.6) */

/**
 * A card (§9.6): surface, 20 px corners, elevation 1, no border in light (a 1 px `rule` edge in
 * dark, CanvasText under forced colours). `data-card` marks it so a ledger inside drops its own
 * card material (two boxes deep at most).
 */
export const cardClass = 'bg-surface rounded-card border border-card-edge shadow-card';

/** Card padding (§6.1): 20, and 24 from 1440 px. */
export const cardPadding = 'p-5 2xl:p-6';

/** An inner tile (§9.11): band, 14 px corners, 16 px padding, no shadow. Never inside another tile. */
export const tileClass = 'bg-band rounded-tile p-4';

/**
 * A linked card or tile (§9.6, §11): under a fine pointer it lifts 2 px and its shadow deepens
 * (160 ms in, 120 ms back); under reduced motion only the shadow changes. Touch gets nothing extra.
 */
export const liftClass =
  'transition-[translate,box-shadow] duration-120 ease-out can-hover:hover:-translate-y-0.5 can-hover:hover:shadow-card-hover can-hover:hover:duration-160 motion-reduce:can-hover:hover:translate-y-0';

/** The 32 px icon chip (§9.6, §9.11): a band circle with a 16 px ink icon. */
export const iconChipClass = 'bg-band text-ink flex size-8 shrink-0 items-center justify-center rounded-full';

/** Level-2 surfaces (§6.3): menus, popovers, the company and account menus. */
export const menuClass = 'bg-raised text-ink rounded-tile border border-card-edge shadow-menu p-1.5';

/** A row inside a menu or the sheet: 40 px (44 on touch), icon plus label, 8 px corners. */
export const menuItemClass =
  'flex min-h-10 w-full pointer-coarse:min-h-11 items-center gap-2.5 rounded-inner px-3 text-left text-ui text-ink transition-[color,background-color] hover:bg-band aria-[current=page]:font-semibold outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-focus';

/* ---------------------------------------------------------------- Buttons (§9.1) */

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'danger-confirm';
export type ButtonSize = 'default' | 'small';

const BUTTON_BASE = [
  'relative inline-flex w-fit items-center justify-center gap-2 rounded-full border font-text text-ui text-center',
  'cursor-pointer aria-busy:cursor-progress',
  press,
  // Disabled (not merely busy): band ground and muted text, never an opacity wash.
  'disabled:not-aria-busy:cursor-not-allowed disabled:not-aria-busy:border-band',
  'disabled:not-aria-busy:bg-band disabled:not-aria-busy:text-muted',
  'disabled:not-aria-busy:no-underline disabled:active:scale-100',
  focusRing,
].join(' ');

const BUTTON_SIZES: Record<ButtonSize, string> = {
  // 40 px with a fine pointer, 44 on touch.
  default: 'min-h-10 pointer-coarse:min-h-11 px-4 py-2',
  // 32 px (card-header actions), with a 44 px hit area on touch from a transparent pseudo-element.
  small:
    'min-h-8 px-3 py-1 pointer-coarse:after:absolute pointer-coarse:after:-inset-y-1.5 pointer-coarse:after:inset-x-0',
};

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-primary bg-primary text-on-primary hover:border-primary-hover hover:bg-primary-hover',
  secondary: 'border-line-strong bg-surface text-ink hover:bg-hover',
  quiet: 'border-transparent text-ink underline-offset-4 hover:underline',
  danger: 'border-critical-edge bg-surface text-critical-text hover:bg-critical-subtle',
  'danger-confirm': 'border-critical-edge bg-critical text-on-critical hover:underline underline-offset-4',
};

/**
 * Button classes for one variant (§9.1): pill-shaped, ink primary. Primary is one per view;
 * danger-confirm only as the last step inside the dialog that names the consequence. Used by
 * SubmitButton and ButtonLink.
 */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'default'): string {
  return `${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]}`;
}

/** The old `tone` names: the old bordered "quiet" button is today's secondary. */
export type LegacyTone = 'primary' | 'quiet' | 'danger';
export function toneToVariant(tone: LegacyTone | undefined): ButtonVariant {
  return tone === 'quiet' ? 'secondary' : (tone ?? 'primary');
}

/**
 * The icon button (§9.1): a 40 px circle (44 on touch), band fill, ink icon. Always with an
 * aria-label (and a title for the tooltip).
 */
export const iconButtonClass = [
  'inline-flex size-10 shrink-0 pointer-coarse:size-11 items-center justify-center rounded-full bg-band text-ink',
  'cursor-pointer hover:bg-track',
  press,
  focusRing,
].join(' ');

/* ---------------------------------------------------------------- Fields (§9.2, §9.3) */

/** Text inputs, selects and text areas (§9.2): 12 px corners, surface, line-strong edge, 16 px text. */
export const inputClass = [
  'w-full rounded-control border border-line-strong bg-surface px-3 text-input text-ink',
  'placeholder:text-muted transition-[color,background-color,border-color]',
  'aria-invalid:border-critical-edge',
  // The attribute, not :read-only, which also matches every <select> and file input.
  '[&[readonly]]:border-transparent [&[readonly]]:bg-band',
  // File inputs: the native button drawn as a secondary button (§9.2).
  'file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-line-strong file:bg-surface',
  'file:px-3 file:font-text file:text-ui file:text-ink',
  'disabled:cursor-not-allowed disabled:border-band disabled:bg-band disabled:text-muted',
  focusRing,
].join(' ');

/** Height for single-line controls (40 px, 44 on touch); text areas size by rows instead. */
export const controlHeight = 'h-10 pointer-coarse:h-11';

/** Native checkbox and radio (§9.2): 18 px, ink accent. */
export const checkClass = `size-4.5 shrink-0 rounded-xs accent-ink ${focusRing}`;

export const labelClass = 'font-text text-field-label text-ink';
export const hintClass = 'font-text text-small text-muted';
export const errorTextClass = 'flex items-start gap-1.5 font-text text-small text-critical-text';

/* ---------------------------------------------------------------- Segmented control (§9.13) */

/** The track: a `track` pill with 4 px padding. Scrolls sideways when it doesn't fit; never wraps. */
export const segmentTrackClass = 'bg-track inline-flex w-max items-center gap-0.5 rounded-full p-1';

/**
 * One item: 36 px (44 on touch), 14 px side padding. The current item (aria-current or
 * aria-pressed) is a surface thumb with the thumb shadow, ink at 600; it never slides (§11).
 */
export const segmentItemClass = [
  'flex h-9 shrink-0 pointer-coarse:h-11 items-center rounded-full px-3.5 text-ui whitespace-nowrap text-muted',
  'transition-[color,background-color] hover:text-ink',
  'aria-[current=page]:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-ink aria-[current=page]:shadow-thumb',
  'aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-thumb',
  'outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-focus',
].join(' ');

/* ---------------------------------------------------------------- Layout (§6.1) */

/**
 * Work-area side padding (§6.1): 16 below 640, 24 from 640, 32 from 1440 on the right. From 1024 px
 * the left edge is 24 after the rail.
 */
export const GUTTER = 'px-4 sm:px-6 2xl:pr-8';
