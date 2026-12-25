// The three-zone bento of the dashboard (blueprint §7, §18.2) and the detail pages (§18.4, §18.5),
// shared by each page and its loading skeleton so the two can't drift apart and nothing shifts when
// the data arrives.
//
//   below 768   one column: hero, tiles 2 × 2, readiness, map, set-up, recent rail
//   768–1023    one column of full-width cards; readiness and map side by side
//   1024–1279   left zone 300 (tiles 2 × 2, set-up) · centre (hero, readiness, map stacked);
//               the recent rail below, full width, three columns
//   1280–1439   three zones: 300 · centre · 300 (recent rail on the right)
//   1440 up     three zones: 320 · centre · 320; readiness and map side by side under the hero
//
// The DOM order is the reading order below 1024 px; from 1024 px the zones become real columns.
// Below 1024 px the zones are `display: contents`, so their cards join one grid and `order`
// places them.
import type { ReactNode } from 'react';

export const ORDER = {
  hero: 'order-1 md:col-span-2 lg:order-none',
  tiles: 'order-2 md:col-span-2 lg:order-none',
  readiness: 'order-3 lg:order-none',
  map: 'order-4 lg:order-none',
  setup: 'order-5 md:col-span-2 lg:order-none',
  recent: 'order-6 md:col-span-2 lg:order-none',
} as const;

/** The same slots on a detail page: details take the place of set-up, the working cards the centre's. */
export const DETAIL_ORDER = {
  hero: ORDER.hero,
  tiles: ORDER.tiles,
  details: 'order-3 md:col-span-2 lg:order-none',
  work: 'order-4 md:col-span-2 lg:order-none',
  history: ORDER.recent,
} as const;

/** Two zones, for records without a hero: details on the left, their working cards on the right. */
export function TwoZones({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[18.75rem_minmax(0,1fr)] 2xl:grid-cols-[20rem_minmax(0,1fr)] 2xl:gap-5">
      {children}
    </div>
  );
}

export function Zone({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-4 2xl:gap-5">{children}</div>;
}

export function Bento({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-[18.75rem_minmax(0,1fr)] xl:grid-cols-[18.75rem_minmax(0,1fr)_18.75rem] 2xl:grid-cols-[20rem_minmax(0,1fr)_20rem] 2xl:gap-5">
      {children}
    </div>
  );
}

/** Tiles and the set-up card. */
export function LeftZone({ children }: { children: ReactNode }) {
  return (
    <div className="contents lg:col-start-1 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-4 2xl:gap-5">
      {children}
    </div>
  );
}

/** The hero, then readiness and the map. */
export function CentreZone({ children }: { children: ReactNode }) {
  return (
    <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-4 2xl:gap-5">
      {children}
    </div>
  );
}

/** Readiness and the map: side by side at 768 to 1023 and from 1440, stacked between. */
export function CentrePair({ children }: { children: ReactNode }) {
  return (
    <div className="contents lg:flex lg:flex-col lg:gap-4 2xl:grid 2xl:grid-cols-2 2xl:items-start 2xl:gap-5">
      {children}
    </div>
  );
}

/** The recent rail: below the zones at 1024 to 1279, the right zone from 1280. */
export function RightZone({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${ORDER.recent} flex min-w-0 flex-col lg:col-span-2 lg:row-start-2 xl:col-span-1 xl:col-start-3 xl:row-start-1`}
    >
      {children}
    </div>
  );
}

/** Figure tiles: 2 × 2, four across at 768 to 1023, 2 × 2 again in the left zone. */
export function TileGrid({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul
      aria-label={label}
      className={`${ORDER.tiles} grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-2 2xl:gap-5`}
    >
      {children}
    </ul>
  );
}

/** The recent rail's items: stacked; two columns at 768; three at 1024; one column from 1280. */
export const RECENT_GRID = 'grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1';

/** Items 5 and 6 show only where the rail is a grid (768 to 1279, §9.14). */
export const RECENT_EXTRA = 'hidden md:flex xl:hidden';
