// Class lists the shell's server and client parts share (blueprint §6, §10, §11). Plain strings, so
// both sides can import them. Focus rings in the shell sit inside the control (negative offset):
// the bar touches the top of the viewport and the tab row scrolls sideways, and either would clip a
// ring drawn outside.

/** A native disclosure's summary without the browser's triangle. */
export const SUMMARY = 'cursor-pointer list-none [&::-webkit-details-marker]:hidden';

export const SHELL_FOCUS =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-shell-focus';
const FOCUS = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus';

/** A top-bar group (summary or plain link). Hover and open: shell-raised. */
export const GROUP = `relative flex h-full items-center gap-1 px-3 font-data text-nav text-on-shell transition-[color,background-color,border-color] hover:bg-shell-raised group-open/menu:bg-shell-raised ${SHELL_FOCUS}`;

/** The current group: 600 and the 3 px indicator along the bar's bottom edge. Never slides. */
export const GROUP_CURRENT =
  'font-semibold after:absolute after:inset-x-0 after:bottom-0 after:h-0.75 after:bg-shell-indicator';

/** Other controls on the bar (company, account, Menu). */
export const BAR_CONTROL = `flex items-center transition-[color,background-color,border-color] hover:bg-shell-raised group-open/menu:bg-shell-raised ${SHELL_FOCUS}`;

/** Level-2 panel under the bar: raised, rule edge, 4 px corners, 150 ms opacity and a 4 px drop. */
export const PANEL =
  'absolute top-full z-50 flex min-w-60 max-w-80 flex-col rounded-sm border border-rule bg-raised py-1 text-ink shadow-raised transition-[opacity,translate] duration-150 ease-out starting:-translate-y-1 starting:opacity-0 motion-reduce:transition-opacity';

/** A 36 px row in a panel or the sheet: icon plus label. */
export const PANEL_ITEM = `flex min-h-9 w-full pointer-coarse:min-h-11 items-center gap-2 px-3 text-left font-data text-nav text-ink transition-[color,background-color,border-color] hover:bg-hover aria-[current=page]:font-semibold ${FOCUS}`;

/** A group label inside a panel or the sheet. */
export const PANEL_LABEL = 'px-3 pt-2 pb-1 font-data text-data-head text-muted';

/** Section tab: nav type, muted; current is ink at 600 with a 3 px primary bar. Fills its row. */
export const TAB = `relative flex h-full shrink-0 items-center px-3 font-data text-nav text-muted transition-[color,background-color,border-color] hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.75 aria-[current=page]:after:bg-primary ${FOCUS}`;

/**
 * The section-tab row: 40 px, and 44 px for touch below 1024 px. globals.css sets --app-sticky-top
 * to match (bar plus this row).
 */
export const TAB_ROW = 'h-10 max-lg:pointer-coarse:h-11';

/** Work-area side padding (§6): 16 below 640, 24 from 640, 32 from 1440. */
export const GUTTER = 'px-4 sm:px-6 min-[90rem]:px-8';
