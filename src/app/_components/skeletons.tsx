// Loading skeletons, one per page shape (blueprint §9.10): list and detail here; the dashboard's
// is in its folder, built from these parts and its own bento. Built from the
// same card, tile and header metrics as the pages, so nothing shifts when the content arrives. Bars
// are `track`; static, no shimmer and no spinner (§11). The section row is the real one (it comes
// from the shell, not the page), so it doesn't flicker either.
import type { ReactNode } from 'react';
import {
  Bento,
  CentreZone,
  DETAIL_ORDER,
  LeftZone,
  RECENT_GRID,
  RightZone,
  TileGrid,
  TwoZones,
  Zone,
} from './bento';
import { StageBox } from './drawings/stage';
import { SectionNav } from './section-nav';
import { cardClass, cardPadding } from './styles';

/** A static bar. Heights match the line heights of the text it stands for. */
export function Bar({ className }: { className: string }) {
  return <div className={`bg-track rounded-full ${className}`} />;
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4 2xl:gap-5">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  );
}

/**
 * The page header (§10.5): sections, title (34 px line; the dashboard's display title 34, 36 and
 * 44 px), intro (22 px), the primary action.
 */
export function HeaderSkeleton({
  action = true,
  crumb = false,
  display = false,
}: {
  action?: boolean;
  crumb?: boolean;
  display?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {crumb ? <Bar className="h-4.5 w-48" /> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 xl:flex-nowrap">
        <SectionNav className="w-full xl:order-2 xl:ml-auto xl:w-auto xl:max-w-1/2 xl:shrink-0" />
        <div className="max-w-read flex w-96 min-w-0 flex-col gap-1 xl:order-1">
          <Bar className={`${display ? 'h-8.5 md:h-9 lg:h-11' : 'h-8.5'} w-56 max-w-full`} />
          <Bar className="h-5.5 w-full" />
        </div>
        {action ? <Bar className="h-10 w-32 max-sm:w-full xl:order-3" /> : null}
      </div>
    </div>
  );
}

/** A card title row: the 32 px icon chip and a 22 px title line. */
export function CardTitle({ width = 'w-40' }: { width?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="bg-band size-8 shrink-0 rounded-full" />
      <Bar className={`h-5.5 ${width}`} />
    </div>
  );
}

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A list page: header, the filter row, then the ledger card with its header strip and ten rows. */
export function ListSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <Bar className="h-5 w-16" />
          <div className="bg-surface border-line-strong rounded-control h-10 border" />
        </div>
        <Bar className="h-10 w-28 max-md:w-full" />
        <Bar className="h-10 w-20" />
      </div>
      <div className={`${cardClass} p-2`}>
        <div className="bg-band rounded-tile h-10" />
        {rows(10).map((i) => (
          <div key={i} className="border-rule flex h-11 items-center gap-6 border-b px-3 last:border-b-0">
            <Bar className="h-4 w-24" />
            <Bar className="h-4 w-20" />
            <Bar className="h-4 flex-1 max-sm:hidden" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

const card = `${cardClass} ${cardPadding} flex min-w-0 flex-col gap-4`;

function TileBars({ n = 4 }: { n?: number }) {
  return (
    <TileGrid>
      {rows(n).map((i) => (
        <li key={i} className="flex min-w-0">
          <div className={`${cardClass} flex min-h-32 w-full flex-col gap-1 p-4`}>
            <div className="bg-band size-8 rounded-full" />
            <Bar className="h-4.5 w-20 max-w-full" />
            <Bar className="h-6.5 w-24 max-w-full" />
            <Bar className="h-6 w-20 max-w-full" />
          </div>
        </li>
      ))}
    </TileGrid>
  );
}

function RowBars({ n }: { n: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      {rows(n).map((i) => (
        <div key={i} className="bg-band rounded-inner h-9.5" />
      ))}
    </div>
  );
}

function LedgerBars({ n }: { n: number }) {
  return (
    <div>
      <div className="bg-band rounded-tile h-10" />
      {rows(n).map((i) => (
        <div key={i} className="border-rule flex h-16 items-center gap-6 border-b px-3 last:border-b-0">
          <Bar className="h-4 w-28" />
          <Bar className="h-4 w-24" />
        </div>
      ))}
    </div>
  );
}

/** A vehicle, trailer (with the drawing's stage) or driver page: the three-zone bento (§18.4, §18.5). */
export function HeroDetailSkeleton({ stage = true }: { stage?: boolean }) {
  return (
    <Loading>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 xl:flex-nowrap">
        <SectionNav className="w-full xl:order-2 xl:w-auto xl:max-w-1/2 xl:shrink-0" />
        <div className="min-w-0 flex-1 max-sm:basis-full xl:order-1">
          <Bar className="h-4.5 w-48" />
        </div>
        <Bar className="h-10 w-48 shrink-0 max-sm:w-full pointer-coarse:h-11 xl:order-3" />
      </div>
      <Bento>
        <LeftZone>
          <TileBars />
          <div className={`${card} ${DETAIL_ORDER.details}`}>
            <CardTitle width="w-24" />
            <RowBars n={7} />
          </div>
        </LeftZone>
        <CentreZone>
          <div className={`${card} ${DETAIL_ORDER.hero}`}>
            <div className="flex flex-col gap-2">
              <Bar className={`${stage ? 'h-10 md:h-11 lg:h-13 2xl:h-17' : 'h-8.5'} w-64 max-w-full`} />
              <Bar className="h-6 w-72 max-w-full" />
            </div>
            {stage ? (
              <StageBox className="bg-track" />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="bg-band rounded-tile h-36" />
                <div className="bg-band rounded-tile h-36" />
              </div>
            )}
          </div>
          <div className={`${card} ${DETAIL_ORDER.work}`}>
            <CardTitle width="w-56" />
            <LedgerBars n={3} />
          </div>
        </CentreZone>
        <RightZone>
          <div className={card}>
            <CardTitle width="w-20" />
            <div className={RECENT_GRID}>
              {rows(3).map((i) => (
                <div key={i} className="bg-band rounded-tile h-17" />
              ))}
            </div>
          </div>
        </RightZone>
      </Bento>
    </Loading>
  );
}

/** A customer, location or subcontractor page: details on the left, its working cards on the right. */
export function ZonesSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton crumb />
      <TwoZones>
        <Zone>
          <div className={card}>
            <CardTitle width="w-24" />
            <RowBars n={5} />
          </div>
        </Zone>
        <Zone>
          <div className={card}>
            <CardTitle width="w-32" />
            <LedgerBars n={3} />
          </div>
        </Zone>
      </TwoZones>
    </Loading>
  );
}
