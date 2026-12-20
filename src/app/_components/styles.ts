// Class names shared by server and client components (blueprint §9.1 to §9.3). A plain module, not
// 'use client', so server components can call these: a function exported from a client module
// becomes a client reference on the server and can't be called there.

/**
 * The focus ring (§9): 2 px, 2 px offset, never animated, never removed. `outline-hidden`, not
 * `outline-none`, plus `outline-solid` on focus: in Tailwind 4 both outline-none and outline-hidden
 * set --tw-outline-style to none, which `outline-2` reads, so without it the ring never shows.
 */
export const focusRing =
  'outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-focus';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'danger-confirm';

const BUTTON_BASE = [
  'inline-flex w-fit items-center justify-center gap-2 rounded-xs border px-3.5 py-1.5',
  'min-h-9 pointer-coarse:min-h-11 font-text text-ui text-center',
  // Colours only, never the outline: the focus ring doesn't animate (§9).
  'cursor-pointer transition-[color,background-color,border-color] active:translate-y-px motion-reduce:active:translate-y-0',
  'aria-busy:cursor-progress',
  // Disabled (not merely busy): band ground and muted text, never an opacity wash.
  'disabled:not-aria-busy:cursor-not-allowed disabled:not-aria-busy:border-band',
  'disabled:not-aria-busy:bg-band disabled:not-aria-busy:text-muted',
  'disabled:not-aria-busy:no-underline disabled:active:translate-y-0',
  focusRing,
].join(' ');

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-primary bg-primary text-on-primary hover:border-primary-hover hover:bg-primary-hover',
  secondary: 'border-line-strong bg-surface text-ink hover:bg-hover',
  quiet: 'border-transparent px-2 text-primary underline-offset-4 hover:underline',
  danger: 'border-critical-edge bg-surface text-critical-text hover:bg-critical-subtle',
  'danger-confirm': 'border-critical-edge bg-critical text-on-critical hover:underline underline-offset-4',
};

/**
 * Button classes for one variant (§9.1). Primary is one per view; danger-confirm only as the last
 * step inside the dialog that names the consequence. Used by SubmitButton and ButtonLink.
 */
export function buttonClass(variant: ButtonVariant = 'primary'): string {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]}`;
}

/** The old `tone` names: the old bordered "quiet" button is today's secondary. */
export type LegacyTone = 'primary' | 'quiet' | 'danger';
export function toneToVariant(tone: LegacyTone | undefined): ButtonVariant {
  return tone === 'quiet' ? 'secondary' : (tone ?? 'primary');
}

/** Text inputs, selects and text areas (§9.2): 36 px, 44 px on touch, 16 px text, square. */
export const inputClass = [
  'w-full rounded-xs border border-line-strong bg-surface px-3 text-body text-ink',
  'placeholder:text-muted transition-[color,background-color,border-color]',
  'aria-invalid:border-critical-edge',
  // The attribute, not :read-only, which also matches every <select> and file input.
  '[&[readonly]]:border-transparent [&[readonly]]:bg-band',
  // File inputs: the native button drawn as a secondary button (§9.2).
  'file:mr-3 file:cursor-pointer file:rounded-xs file:border file:border-line-strong file:bg-surface',
  'file:px-3 file:font-text file:text-ui file:text-ink',
  'disabled:cursor-not-allowed disabled:border-band disabled:bg-band disabled:text-muted',
  focusRing,
].join(' ');

/** Height for single-line controls; text areas size by rows instead. */
export const controlHeight = 'h-9 pointer-coarse:h-11';

/** Native checkbox and radio (§9.2): 18 px, container-blue accent. */
export const checkClass = `size-4.5 shrink-0 accent-primary ${focusRing}`;

export const labelClass = 'font-text text-ui text-ink';
export const hintClass = 'font-text text-small text-muted';
export const errorTextClass = 'flex items-start gap-1.5 font-text text-small text-critical-text';
