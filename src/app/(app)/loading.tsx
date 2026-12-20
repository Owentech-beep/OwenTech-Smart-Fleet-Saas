// While a page loads (blueprint §9.10): a still skeleton laid out like a list page (header with its
// action, then a panel holding the labelled filter row and the ledger), so nothing shifts when it
// arrives. No spinner and no shimmer: nothing loops (§11).
const ROWS = Array.from({ length: 8 }, (_, i) => i);

function FilterBlock({ className }: { className: string }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="bg-band h-5 w-20 rounded-xs" />
      <div className="bg-band h-9 rounded-xs" />
    </div>
  );
}

export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-5">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="contents">
        {/* Page header: title, one-line purpose, and the primary action on the right. */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex w-96 max-w-full flex-col gap-1">
            <div className="bg-band h-8 w-56 max-w-full rounded-xs" />
            <div className="bg-band h-6 w-full rounded-xs" />
          </div>
          <div className="bg-band h-9 w-32 rounded-xs max-sm:w-full" />
        </div>
        {/* The panel: labelled filter row, then the ledger with its header band and eight rows. */}
        <div className="bg-surface border-rule flex flex-col gap-4 rounded-sm border p-4 lg:p-5">
          <div className="flex flex-wrap items-end gap-3">
            <FilterBlock className="min-w-48 flex-1" />
            <FilterBlock className="w-40 max-md:hidden" />
            <FilterBlock className="w-40 max-md:hidden" />
            <div className="bg-band h-9 w-20 rounded-xs" />
          </div>
          <div className="border-rule border">
            <div className="bg-band border-line-strong h-9 border-b" />
            {ROWS.map((i) => (
              <div key={i} className="border-rule flex h-9 items-center gap-4 border-b px-2 last:border-b-0">
                <div className="bg-band h-4 w-24 rounded-xs" />
                <div className="bg-band h-4 w-20 rounded-xs" />
                <div className="bg-band h-4 flex-1 rounded-xs max-sm:hidden" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
