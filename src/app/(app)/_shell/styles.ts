// Class lists the shell's server and client parts share (blueprint §6, §10, §11). Plain strings, so
// both sides can import them.
import { menuClass } from '@/app/_components/styles';

export { GUTTER } from '@/app/_components/styles';

/** A native disclosure's summary without the browser's triangle. */
export const SUMMARY = 'cursor-pointer list-none [&::-webkit-details-marker]:hidden';

/** Focus inside the shell: the ring sits inside the control, so the viewport edge never clips it. */
export const INSET_FOCUS =
  'outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-focus';

/**
 * A level-2 menu under a shell control (§6.3, §11): raised, 14 px corners, opening from the
 * trigger's side with opacity and scale 0.97 to 1 over 150 ms (opacity only under reduced motion).
 */
export const PANEL = `${menuClass} absolute top-full z-50 mt-2 flex min-w-60 max-w-80 flex-col transition-[opacity,scale] duration-150 ease-out starting:scale-97 starting:opacity-0 motion-reduce:transition-opacity motion-reduce:starting:scale-100`;

/** A group label inside a menu or the sheet. */
export const PANEL_LABEL = 'px-3 pt-2 pb-1 text-label text-muted';

/** The initials circle (§10.2): 36 px, band, ink 600. */
export const INITIALS =
  'bg-band text-ink text-small flex size-9 items-center justify-center rounded-full font-semibold transition-[background-color] group-hover/menu:bg-track group-open/menu:bg-track';
