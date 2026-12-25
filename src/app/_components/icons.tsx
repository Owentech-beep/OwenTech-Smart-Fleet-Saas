// The one icon set (blueprint §8.1, decision 8): original geometry on a 16 px box, 1.75 px stroke,
// round caps and joins to match the rounded material, in currentColor. Icons are decoration:
// the text beside them carries the meaning, so every icon is aria-hidden. Shapes differ by meaning,
// so a status survives greyscale and colour-vision deficiency.
import type { ReactNode } from 'react';

const PATHS = {
  'chevron-down': <path d="M4 6l4 4 4-4" />,
  'chevron-right': <path d="M6 4l4 4-4 4" />,
  'chevron-left': <path d="M10 4L6 8l4 4" />,
  menu: <path d="M2 4h12M2 8h12M2 12h12" />,
  close: <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />,
  dashboard: <path d="M2.5 2.5H7V8H2.5zM9 2.5h4.5v3H9zM9 7.5h4.5v6H9zM2.5 10H7v3.5H2.5z" />,
  truck: (
    <>
      <path d="M1.5 11V3.5H10V11M10 6h2.5l2 2.5V11h-1.25M1.5 11h1.25M6.25 11h3.5" />
      <circle cx="4.5" cy="12" r="1.5" />
      <circle cx="11.5" cy="12" r="1.5" />
    </>
  ),
  trailer: (
    <>
      <path d="M2.5 3.5h12v7h-12zM4.5 10.5v3M3.5 13.5h2" />
      <circle cx="10" cy="12.5" r="1.5" />
      <circle cx="13" cy="12.5" r="1.25" />
    </>
  ),
  'file-clock': (
    <>
      <path d="M7.5 14.5h-4V1.5h6l3 3V6.5M9.5 1.5v3h3" />
      <circle cx="11.5" cy="11.5" r="3" />
      <path d="M11.5 10v1.75h1.25" />
    </>
  ),
  'file-cog': (
    <>
      <path d="M7.5 14.5h-4V1.5h6l3 3V6.5M9.5 1.5v3h3" />
      <circle cx="11.5" cy="11.5" r="1.75" />
      <path d="M11.5 8.25v.75M11.5 14v.75M8.25 11.5H9M14 11.5h.75" />
    </>
  ),
  upload: <path d="M8 11V2.5M4.5 6L8 2.5 11.5 6M2.5 10.5v3h11v-3" />,
  user: (
    <>
      <circle cx="8" cy="5" r="2.75" />
      <path d="M2.5 14.5c0-3 2.5-4.75 5.5-4.75s5.5 1.75 5.5 4.75" />
    </>
  ),
  building: <path d="M2.5 14.5V5.5L8 2l5.5 3.5v9M1 14.5h14M6 14.5v-4h4v4" />,
  'map-pin': (
    <>
      <path d="M8 14.5S3.5 10 3.5 6.5a4.5 4.5 0 0 1 9 0C12.5 10 8 14.5 8 14.5z" />
      <circle cx="8" cy="6.5" r="1.5" />
    </>
  ),
  handshake: (
    <path d="M1 4.5v6M15 4.5v6M1 9.5l4.5 4 1.5-1M15 6l-3-1.5H9.5L6 7.5l1.25 1.25L10 7l3.5 3.5-2.5 2-1.5-1.25M8.5 12.5l-1.5-1.25" />
  ),
  company: <path d="M3 14.5V1.5h7v13M10 6h3.5v8.5M1.5 14.5h13M5.5 4.5h2M5.5 7.5h2M5.5 10.5h2" />,
  users: (
    <>
      <circle cx="6" cy="5.5" r="2.5" />
      <path d="M1.5 14c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M10.5 3.25a2.5 2.5 0 0 1 0 4.5M12.25 10.25c1.4.5 2.25 1.75 2.25 3.75" />
    </>
  ),
  list: <path d="M5.5 4h9M5.5 8h9M5.5 12h9M1.5 4h1.5M1.5 8h1.5M1.5 12h1.5" />,
  account: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <circle cx="8" cy="6.5" r="2" />
      <path d="M4.25 12.5c.9-1.4 2.2-2.1 3.75-2.1s2.85.7 3.75 2.1" />
    </>
  ),
  'sign-out': <path d="M6 2.5H2.5v11H6M10 4.5L13.5 8 10 11.5M13.5 8H6" />,
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5l3.75 3.75" />
    </>
  ),
  plus: <path d="M8 2.5v11M2.5 8h11" />,
  check: <path d="M2.5 8.5L6 12l7.5-7.5" />,
  'triangle-alert': <path d="M8 1.75L14.75 14H1.25zM8 6v3.75M8 11.75V12" />,
  'octagon-x': (
    <path d="M5.25 1.5h5.5l3.75 3.75v5.5l-3.75 3.75h-5.5L1.5 10.75v-5.5zM5.75 5.75l4.5 4.5M10.25 5.75l-4.5 4.5" />
  ),
  'circle-dash': (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M5.25 8h5.5" />
    </>
  ),
  'circle-check': (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M5.25 8.25l2 2 3.5-3.75" />
    </>
  ),
  wrench: (
    <path d="M10.75 1.75a3.5 3.5 0 0 0-3.25 4.75L1.75 12.25l2 2L9.5 8.5a3.5 3.5 0 0 0 4.75-3.25L12.5 7 10.5 6.5 10 4.5z" />
  ),
  'circle-slash': (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M3.75 12.25l8.5-8.5" />
    </>
  ),
  copy: <path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" />,
  archive: <path d="M1.5 2.5h13V6h-13zM2.5 6v7.5h11V6M6 9h4" />,
  lock: <path d="M3 7h10v7.5H3zM5 7V5a3 3 0 0 1 6 0v2M8 10v1.75" />,
  live: (
    <>
      <circle cx="8" cy="8" r="1.5" />
      <path d="M5.5 5.5a3.5 3.5 0 0 0 0 5M10.5 5.5a3.5 3.5 0 0 1 0 5M3.25 3.25a6.75 6.75 0 0 0 0 9.5M12.75 3.25a6.75 6.75 0 0 1 0 9.5" />
    </>
  ),
  pencil: <path d="M10.5 2.25l3.25 3.25-8.25 8.25H2.25V10.5zM8.75 4l3.25 3.25" />,
  'clock-alert': (
    <>
      <circle cx="6.75" cy="8" r="5.25" />
      <path d="M6.75 5.25V8l1.75 1.25M14.25 3v5.5M14.25 11.25v.25" />
    </>
  ),
  'square-dashed': <path d="M2 5V2h3M7 2h2M11 2h3v3M14 7v2M14 11v3h-3M9 14H7M5 14H2v-3M2 9V7" />,
  'circle-empty': <circle cx="8" cy="8" r="6.25" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 7.25v4M8 4.75V5" />
    </>
  ),
  // The rail's group icons (§10.2).
  directory: (
    <>
      <path d="M3.5 1.5h9v13h-9zM1.75 4.5h3.5M1.75 8h3.5M1.75 11.5h3.5" />
      <circle cx="9" cy="6.5" r="1.75" />
      <path d="M6.25 11.5c.4-1.4 1.5-2.25 2.75-2.25s2.35.85 2.75 2.25" />
    </>
  ),
  settings: (
    <>
      <path d="M1.75 4.5h6.5M11.75 4.5h2.5M1.75 11.5h2.5M7.75 11.5h6.5" />
      <circle cx="10" cy="4.5" r="1.75" />
      <circle cx="6" cy="11.5" r="1.75" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75V8l2.25 1.5" />
    </>
  ),
  /** Odometer. */
  gauge: <path d="M3.1 12.5a6.25 6.25 0 1 1 9.8 0M8 9.25l2.75-3M4.75 8.5h.01M8 5h.01" />,
  // Location kinds on the schematic map (§9.15): one shape per kind, so kinds survive greyscale.
  warehouse: <path d="M1.5 6.5L8 2.5l6.5 4v8h-13zM5 14.5V9.5h6v5M5 12h6" />,
  container: <path d="M1.5 4h13v8.5h-13zM5.5 4v8.5M8 4v8.5M10.5 4v8.5" />,
  containers: <path d="M1.5 8.5h13v5h-13zM3.5 3h9v5.5h-9zM6 3v5.5M10 3v5.5M5 8.5v5M8 8.5v5M11 8.5v5" />,
  barrier: <path d="M3 14.5v-10M1.5 14.5h3M3 6.5h11.5V9H3M7 6.5V9M11 6.5V9" />,
  weighbridge: (
    <>
      <path d="M1 13.5h14M2.5 13.5v-2h11v2M8 11.5V8.25" />
      <circle cx="8" cy="5.5" r="2.5" />
    </>
  ),
  // The rail's "Show labels" toggle: a panel with its left column.
  sidebar: <path d="M2 2.5h12v11H2zM6 2.5v11" />,
  'caret-up': <path d="M4.5 10h7L8 6z" fill="currentColor" />,
  'caret-down': <path d="M4.5 6h7L8 10z" fill="currentColor" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

/** A 16 px icon in the current text colour. Size it with className (e.g. `size-5`) if needed. */
export function Icon({ name, className = 'size-4 shrink-0' }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
