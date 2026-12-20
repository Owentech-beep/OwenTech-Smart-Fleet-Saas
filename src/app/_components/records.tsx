// Display pieces for record lists and detail pages (M2). Statuses are shown as text with an icon,
// never colour alone (CLAUDE.md rule 2).
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ExpiryStatus } from '@/domain/dates';
import { expiryLabel } from '@/domain/dates';
import { AVAILABILITY_LABELS, type Availability } from '@/domain/master-data';

type Tone = 'ok' | 'warn' | 'bad' | 'muted';

const TONES: Record<Tone, string> = {
  ok: 'border-emerald-700/30 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
  warn: 'border-amber-600/40 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100',
  bad: 'border-red-700/30 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
  muted: 'border-line bg-canvas text-muted',
};

const ICONS: Record<Tone, ReactNode> = {
  ok: <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  warn: (
    <>
      <path d="M8 2l6.5 12h-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 6.5v3.5M8 12v.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  bad: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  muted: <circle cx="8" cy="8" r="2.5" fill="currentColor" />,
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
        {ICONS[tone]}
      </svg>
      {children}
    </span>
  );
}

export function AvailabilityBadge({ value, archived }: { value: Availability; archived?: boolean }) {
  if (archived) return <Badge tone="muted">Archived</Badge>;
  const tone: Tone = value === 'available' ? 'ok' : value === 'in_maintenance' ? 'warn' : 'bad';
  return <Badge tone={tone}>{AVAILABILITY_LABELS[value]}</Badge>;
}

export function ExpiryBadge({ status }: { status: ExpiryStatus }) {
  const tone: Tone =
    status.state === 'expired'
      ? 'bad'
      : status.state === 'due'
        ? 'warn'
        : status.state === 'valid'
          ? 'ok'
          : 'muted';
  return <Badge tone={tone}>{expiryLabel(status)}</Badge>;
}

/** A calendar date (`YYYY-MM-DD`) as South Africans read it. No time zone shift: it is a date. */
export function formatCalendarDate(date: string | null): string {
  if (!date) return '—';
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y!, m! - 1, d!)));
}

export function SampleBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p role="note" className={`rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${TONES.warn}`}>
      Sample data: some records on this page are examples, not your company’s records.
    </p>
  );
}

export function ArchivedNotice({ what, at, reason }: { what: string; at: string; reason: string | null }) {
  return (
    <p role="note" className={`rounded-xl border px-3.5 py-2.5 text-sm ${TONES.muted}`}>
      This {what} was archived on {at}
      {reason ? `: ${reason}` : ''}. It is kept for history and hidden from lists and pickers. Restore it to
      use it again.
    </p>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="border-line flex flex-col items-start gap-3 rounded-xl border border-dashed p-5">
      <p className="text-muted leading-relaxed">{children}</p>
      {action}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  tone = 'primary',
}: {
  href: string;
  children: ReactNode;
  tone?: 'primary' | 'quiet';
}) {
  const styles =
    tone === 'primary'
      ? 'bg-accent text-white hover:bg-accent-ink'
      : 'border border-line bg-panel hover:border-ink';
  return (
    <Link
      href={href}
      className={`${styles} focus-visible:outline-accent inline-flex w-fit rounded-xl px-4 py-2.5 text-sm font-bold outline-offset-2 focus-visible:outline-2`}
    >
      {children}
    </Link>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-accent-ink font-semibold underline underline-offset-4">
      {children}
    </Link>
  );
}

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** Hide on narrow screens. */
  wide?: boolean;
}

/** A plain table that scrolls sideways on a phone rather than squashing. */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  caption,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (r: T) => string;
  caption: string;
}) {
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-line text-muted border-b">
            {columns.map((c) => (
              <th
                key={c.header}
                scope="col"
                className={`px-2 py-2 font-semibold ${c.wide ? 'hidden md:table-cell' : ''}`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-line divide-y">
          {rows.map((r) => (
            <tr key={rowKey(r)} className="align-top">
              {columns.map((c) => (
                <td key={c.header} className={`px-2 py-2.5 ${c.wide ? 'hidden md:table-cell' : ''}`}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Details({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className="text-muted text-sm">{label}</dt>
          <dd className="font-semibold break-words">
            {value === null || value === undefined || value === '' ? '—' : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A GET form for searching and filtering a list; the URL keeps the filters. */
export function FilterBar({ children, action }: { children: ReactNode; action: string }) {
  return (
    <form action={action} method="get" role="search" className="flex flex-wrap items-end gap-3">
      {children}
      <button
        type="submit"
        className="border-line bg-panel hover:border-ink rounded-xl border px-4 py-2.5 text-sm font-bold"
      >
        Show
      </button>
    </form>
  );
}

export function FilterField({
  label,
  name,
  defaultValue,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  return (
    <label className="flex min-w-48 flex-1 flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <input
        type="search"
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="border-line bg-panel rounded-xl border px-3.5 py-2.5 text-base"
      />
    </label>
  );
}

export function FilterSelect({
  label,
  name,
  defaultValue,
  choices,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  choices: { value: string; label: string }[];
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue ?? ''}
        className="border-line bg-panel rounded-xl border px-3 py-2.5 text-base"
      >
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export const ARCHIVE_FILTER_CHOICES = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
  { value: 'all', label: 'All' },
];

export function archiveFilter(v: string | undefined): 'active' | 'archived' | 'all' {
  return v === 'archived' || v === 'all' ? v : 'active';
}
