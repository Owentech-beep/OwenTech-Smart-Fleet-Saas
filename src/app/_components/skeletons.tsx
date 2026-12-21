// Loading skeletons, one per page shape (blueprint §9.10): list, detail and dashboard. Built from the
// same card, tile and header metrics as the pages, so nothing shifts when the content arrives. Bars
// are `track`; static, no shimmer and no spinner (§11). The section row is the real one (it comes
// from the shell, not the page), so it doesn't flicker either.
import type { ReactNode } from 'react';
import { SectionNav } from './section-nav';
import { cardClass, cardPadding } from './styles';

/** A static bar. Heights match the line heights of the text it stands for. */
function Bar({ className }: { className: string }) {
  return <div className={`bg-track rounded-full ${className}`} />;
}

function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4 2xl:gap-5">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  );
}

/** The page header (§10.5): sections, title (34 px line), intro (22 px), the primary action. */
function HeaderSkeleton({ action = true, crumb = false }: { action?: boolean; crumb?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {crumb ? <Bar className="h-4.5 w-48" /> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <SectionNav className="w-full xl:order-2 xl:ml-auto xl:w-auto xl:max-w-1/2" />
        <div className="max-w-read flex w-96 min-w-0 flex-col gap-1 xl:order-1">
          <Bar className="h-8.5 w-56 max-w-full" />
          <Bar className="h-5.5 w-full" />
        </div>
        {action ? <Bar className="h-10 w-32 max-sm:w-full xl:order-3" /> : null}
      </div>
    </div>
  );
}

/** A card title row: the 32 px icon chip and a 22 px title line. */
function CardTitle({ width = 'w-40' }: { width?: string }) {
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

/** A detail page: breadcrumb and header, the details card (label and value pairs), then a ledger card. */
export function DetailSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton crumb action={false} />
      <div className={`${cardClass} ${cardPadding} flex flex-col gap-4`}>
        <CardTitle width="w-24" />
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows(8).map((i) => (
            <div key={i} className="flex flex-col gap-0.5">
              <Bar className="h-4.5 w-20" />
              <Bar className="h-5.5 w-40 max-w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className={`${cardClass} ${cardPadding} flex flex-col gap-4`}>
        <CardTitle width="w-32" />
        <div>
          <div className="bg-band rounded-tile h-10" />
          {rows(3).map((i) => (
            <div key={i} className="border-rule flex h-11 items-center gap-6 border-b px-3 last:border-b-0">
              <Bar className="h-4 w-28" />
              <Bar className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** The dashboard: header, then the attention, set-up and records cards. */
export function DashboardSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton action={false} />
      <div className={`${cardClass} ${cardPadding} flex flex-col gap-4`}>
        <CardTitle />
        <div className="divide-rule flex flex-col divide-y">
          {rows(3).map((i) => (
            <div key={i} className="flex min-h-12 items-center gap-4 px-2 py-2">
              <Bar className="h-8 w-10" />
              <Bar className="h-6 w-28" />
              <Bar className="h-4 flex-1" />
            </div>
          ))}
        </div>
      </div>
      <div className={`${cardClass} ${cardPadding} flex flex-col gap-4`}>
        <CardTitle width="w-48" />
        <div className="divide-rule flex flex-col divide-y">
          {rows(5).map((i) => (
            <div key={i} className="flex min-h-10 items-center justify-between gap-4 py-2">
              <Bar className="h-4 w-72 max-w-full" />
              <Bar className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
      <div className={`${cardClass} ${cardPadding} flex flex-col gap-4`}>
        <CardTitle width="w-32" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {rows(5).map((i) => (
            <div key={i} className="bg-band rounded-tile flex flex-col gap-1 p-4">
              <Bar className="h-4.5 w-24" />
              <Bar className="h-8 w-12" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}
