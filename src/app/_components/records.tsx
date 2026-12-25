// Display pieces for record lists and detail pages (blueprint §8, §9.4 to §9.6, §9.9, §9.10).
// Status is a pill with an icon and text in three tiers (attention, marked, plain), never colour
// alone (CLAUDE.md rule 2). Server-safe: no hooks, no 'use client'.
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ExpiryStatus } from '@/domain/dates';
import { expiryLabel, formatDay, validUntilLabel } from '@/domain/dates';
import { parseContainerNumber } from '@/domain/iso6346';
import { formatInteger } from '@/domain/format';
import { AVAILABILITY_LABELS, type Availability } from '@/domain/master-data';
import { Icon, type IconName } from './icons';
import {
  buttonClass,
  cardClass,
  cardPadding,
  controlHeight,
  focusRing,
  inputClass,
  toneToVariant,
  type ButtonVariant,
  type LegacyTone,
} from './styles';

/* ---------------------------------------------------------------- Status (§8.1) */

/**
 * The status tiers (§8.1), drawn as pills: 24 px tall, 10 px side padding, an icon and text.
 * - Attention: someone must act. `attention-signal` (yellow) or `attention-critical` (red), solid,
 *   with a 1 px edge, at 600 (the only bold pills). At most one per row or rail item.
 * - Marked: a notable known state, no action due. `marked-warning` or `marked-critical`, tinted.
 * - Plain: normal or neutral. `plain` (ink) or `plain-muted`: no ground in tables and lists; pass
 *   `grounded` in cards, tiles and rails for the neutral-pill ground.
 * - `sample`: the Sample pill (§8.4), a marked warning with a dashed edge.
 * Never orange (orange means "you are here", §4.3), never animated.
 */
export type StatusKind =
  | 'attention-signal'
  | 'attention-critical'
  | 'marked-warning'
  | 'marked-critical'
  | 'plain'
  | 'plain-muted'
  | 'sample';

const STATUS_STYLES: Record<StatusKind, string> = {
  'attention-signal': 'border-signal-edge bg-signal text-on-signal font-semibold whitespace-nowrap',
  'attention-critical': 'border-critical-edge bg-critical text-on-critical font-semibold whitespace-nowrap',
  'marked-warning': 'border-transparent bg-warning-subtle text-warning-ink',
  'marked-critical': 'border-transparent bg-critical-subtle text-critical-text',
  plain: 'border-transparent text-ink',
  'plain-muted': 'border-transparent text-muted',
  sample: 'border-dashed border-signal-edge bg-warning-subtle text-warning-ink',
};

const isPlain = (kind: StatusKind) => kind === 'plain' || kind === 'plain-muted';

/** A status, provenance or sample pill (§8.1). Always an icon plus text. */
export function StatusMark({
  kind,
  icon,
  grounded = false,
  children,
}: {
  kind: StatusKind;
  icon: IconName;
  /** Plain pills only: the neutral-pill ground, for cards, tiles and rails. */
  grounded?: boolean;
  children: ReactNode;
}) {
  const plainOnly = isPlain(kind) && !grounded;
  return (
    <span
      data-status={kind}
      className={[
        'text-pill inline-flex min-h-6 w-fit max-w-full items-center gap-1.5 rounded-full border py-0.75 align-middle',
        plainOnly ? 'px-0' : 'px-2.5',
        isPlain(kind) && grounded ? 'bg-neutral-pill' : '',
        STATUS_STYLES[kind],
      ].join(' ')}
    >
      <Icon name={icon} className="size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** The pill under its blueprint name (§8.1). */
export const Pill = StatusMark;

/** Record status (§8.3): "Active" or "Archived" ("Inactive" for drivers, if their filter says so). */
export function RecordStatus({
  archived,
  archivedLabel = 'Archived',
}: {
  archived: boolean;
  archivedLabel?: string;
}) {
  return archived ? (
    <StatusMark kind="plain-muted" icon="archive">
      {archivedLabel}
    </StatusMark>
  ) : (
    <StatusMark kind="plain" icon="circle-check">
      Active
    </StatusMark>
  );
}

/** Availability (§8.3): set by a person, so it is marked, never attention. "Operational" is plain. */
export function AvailabilityBadge({ value, archived }: { value: Availability; archived?: boolean }) {
  if (archived) return <RecordStatus archived />;
  const [kind, icon]: [StatusKind, IconName] =
    value === 'available'
      ? ['plain', 'circle-check']
      : value === 'in_maintenance'
        ? ['marked-warning', 'wrench']
        : ['marked-critical', 'circle-slash'];
  return (
    <StatusMark kind={kind} icon={icon}>
      {AVAILABILITY_LABELS[value]}
    </StatusMark>
  );
}

/**
 * Document expiry (§8.2): expired is a critical attention pill, due a signal attention pill, valid
 * and no expiry are plain. Pass `expiresOn` on detail pages to read "Valid until 12 Mar 2027".
 */
export function ExpiryBadge({ status, expiresOn }: { status: ExpiryStatus; expiresOn?: string | null }) {
  switch (status.state) {
    case 'expired':
      return (
        <StatusMark kind="attention-critical" icon="octagon-x">
          {expiryLabel(status)}
        </StatusMark>
      );
    case 'due':
      return (
        <StatusMark kind="attention-signal" icon="triangle-alert">
          {expiryLabel(status)}
        </StatusMark>
      );
    case 'valid':
      return (
        <StatusMark kind="plain" icon="check">
          {expiresOn ? validUntilLabel(expiresOn) : expiryLabel(status)}
        </StatusMark>
      );
    case 'no_expiry':
      return (
        <StatusMark kind="plain-muted" icon="circle-dash">
          {expiryLabel(status)}
        </StatusMark>
      );
  }
}

/** The muted line under an expired pill whose type blocks dispatch (§8.2). Wording until M3. */
export function DispatchBlockNote() {
  return (
    <span className="text-muted text-small flex items-center gap-1.5">
      <Icon name="lock" className="size-4 shrink-0" />
      Will block dispatch once trips are switched on
    </span>
  );
}

/**
 * The lists' Documents column (§8.2, §15): the record's worst current document. Expired or due is
 * an attention pill with the document's name beside it, and "+2 more" when others need action too;
 * valid and no expiry are plain, so a healthy list carries no colour. A record without documents says so.
 * Archived records show a dash: their documents no longer need action.
 */
export function DocumentsCell({
  worst,
  archived = false,
}: {
  worst:
    | { status: ExpiryStatus; typeName: string; blocksDispatchWhenExpired: boolean; needingAction: number }
    | undefined;
  archived?: boolean;
}) {
  if (archived) return <span className="text-muted">—</span>;
  if (!worst)
    return (
      <StatusMark kind="plain-muted" icon="circle-empty">
        No documents
      </StatusMark>
    );
  const acting = worst.status.state === 'expired' || worst.status.state === 'due';
  if (!acting) return <ExpiryBadge status={worst.status} />;
  const more = worst.needingAction - 1;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 max-sm:justify-end">
      <ExpiryBadge status={worst.status} />
      <span className="text-small">
        {worst.typeName}
        {more > 0 ? (
          <span className="text-muted">
            {' '}
            +{more} more<span className="sr-only"> due or expired</span>
          </span>
        ) : null}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------- Provenance (§8.4) */

export type Provenance = 'live' | 'manual' | 'stale' | 'sample' | 'no_data';

const PROVENANCE: Record<Provenance, [StatusKind, IconName, string]> = {
  live: ['plain', 'live', 'Live'],
  manual: ['plain', 'pencil', 'Manual'],
  stale: ['attention-signal', 'clock-alert', 'Stale'],
  sample: ['sample', 'square-dashed', 'Sample'],
  no_data: ['plain-muted', 'circle-empty', 'No data'],
};

/**
 * Where a location or reading came from (CLAUDE.md rule 2), always as text and icon, with its time
 * or source when known: "Live · 2 min ago", "Manual · A. Sample, 14:05", "Stale · last reading 3 h ago".
 * Live never pulses and is never blue.
 */
export function ProvenanceMark({ kind, detail }: { kind: Provenance; detail?: string }) {
  const [tier, icon, label] = PROVENANCE[kind];
  return (
    <StatusMark kind={tier} icon={icon}>
      {detail ? `${label} · ${detail}` : label}
    </StatusMark>
  );
}

/** The "Sample" mark on a sample row's identifier cell (§8.4). */
export function SampleMark() {
  return <ProvenanceMark kind="sample" />;
}

/** The sample band (§8.4): shown whenever any visible row has is_sample = true. */
export function SampleBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p
      role="note"
      className="bg-signal text-on-signal border-signal-edge text-small rounded-card flex items-center gap-2 border border-dashed px-5 py-3 font-medium"
    >
      <Icon name="square-dashed" className="size-4 shrink-0" />
      Sample data: some records on this page are examples, not your fleet.
    </p>
  );
}

/** Archived record (§8.5): a plain card line under the page header. */
export function ArchivedNotice({ what, at, reason }: { what: string; at: string; reason: string | null }) {
  return (
    <p role="note" className={`${cardClass} text-small flex items-start gap-2 px-5 py-3`}>
      <Icon name="archive" className="text-muted mt-0.5 size-4 shrink-0" />
      <span>
        This {what} was archived on {at}
        {reason ? `: ${reason}` : ''}. It is kept for history and hidden from lists and pickers. Restore it to
        use it again.
      </span>
    </p>
  );
}

/* ---------------------------------------------------------------- Empty states (§9.10) */

/**
 * First run (§9.10): a card with one sentence on what the list holds and why it matters, then the
 * primary action and a secondary one. No illustration.
 */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={`${cardClass} ${cardPadding} flex flex-col items-start gap-4`}>
      <p className="max-w-read text-pretty">{children}</p>
      {action}
    </div>
  );
}

/** No results after filtering (§9.10): "No vehicles match these filters." and a way out. */
export function NoResults({ children, clearHref }: { children: ReactNode; clearHref: string }) {
  return (
    <div className={`${cardClass} ${cardPadding} flex flex-wrap items-center gap-3`}>
      <p>{children}</p>
      <ButtonLink href={clearHref} variant="quiet">
        Clear filters
      </ButtonLink>
    </div>
  );
}

/* ---------------------------------------------------------------- Links */

/** A link that looks like a button (§9.1). `tone` is the older name ("quiet" there means secondary). */
export function ButtonLink({
  href,
  children,
  tone,
  variant,
  icon,
}: {
  href: string;
  children: ReactNode;
  tone?: LegacyTone;
  variant?: ButtonVariant;
  icon?: IconName;
}) {
  return (
    <Link href={href} className={buttonClass(variant ?? toneToVariant(tone))}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </Link>
  );
}

/**
 * A text link in ink (§4.3): underlined in running text; as an identifier (a ledger's first column,
 * §9.5) it is ink in the identifier face, underlined on hover.
 */
export function TextLink({
  href,
  children,
  ident = false,
}: {
  href: string;
  children: ReactNode;
  ident?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`text-ink rounded-xs underline-offset-4 ${ident ? 'font-ident text-ident whitespace-nowrap hover:underline' : 'underline'} ${focusRing}`}
    >
      {children}
    </Link>
  );
}

/* ---------------------------------------------------------------- Identifiers (§9.9) */

/**
 * An identifier set like its physical original (§9.9), never reformatted beyond its real segments.
 * - `container`: `ABCU 123456 0` with the check digit boxed. Spaces are real characters, so copying
 *   gives the number; the box is a border, so screen readers read it plainly. Unparseable input
 *   shows as entered.
 * - `registration`: exactly as entered; `framed` adds the unfilled plate frame (detail h1s and
 *   combinations only; tables don't frame it).
 * - `fleet`: as entered, in ink. `reference`: shipment, trip and other references, as entered.
 */
export function Ident({
  value,
  kind = 'reference',
  framed = false,
  size = 'default',
  className = '',
}: {
  value: string;
  kind?: 'container' | 'registration' | 'fleet' | 'reference';
  framed?: boolean;
  /** `large` for a detail page's h1 (`ident-lg`). */
  size?: 'default' | 'large';
  className?: string;
}) {
  const base = `font-ident ${size === 'large' ? 'text-ident-lg' : 'text-ident'} text-ink ${className}`;
  if (kind === 'container') {
    const n = parseContainerNumber(value);
    if (n) {
      return (
        <span className={`${base} whitespace-nowrap`}>
          {`${n.owner}${n.category} ${n.serial}`}
          {n.checkDigit !== null ? (
            <>
              {' '}
              <span className="border-line-strong rounded-xs border px-[0.2em]">{n.checkDigit}</span>
            </>
          ) : null}
        </span>
      );
    }
  }
  if (kind === 'registration' && framed) {
    return (
      <span
        className={`${base} border-line-strong inline-block rounded-xs border px-1.5 py-0.5 whitespace-nowrap`}
      >
        {value}
      </span>
    );
  }
  return <span className={`${base} whitespace-nowrap`}>{value}</span>;
}

/* ---------------------------------------------------------------- Dates */

/** A calendar date (`YYYY-MM-DD`) as South Africans read it: "12 Mar 2027". No time zone shift. */
export function formatCalendarDate(date: string | null): string {
  return date ? formatDay(date) : '—';
}

/* ---------------------------------------------------------------- The ledger (§9.5) */

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** Numbers: right-aligned with tabular figures. */
  align?: 'start' | 'end';
  /**
   * The status column (Documents or Availability), second in order. In stacked rows below 640 px it
   * shares the first line with the identifier.
   */
  status?: boolean;
  /** No longer used: every column shows; narrow screens stack rows or scroll sideways. */
  wide?: boolean;
  /**
   * In stacked rows below 640 px, the cell takes the record's full width with no label beside it:
   * for row actions whose controls name themselves ("Change", which opens a form in place).
   */
  stackFull?: boolean;
}

/**
 * The ledger inside one card (§9.5): a real table with a caption, no column rules and no stripes,
 * a band header strip inset 8 px from the card's edges, and 44 px rows (48 on touch) between `rule`
 * lines. Inside another card it drops its own card material (two boxes deep at most). The first
 * column is the identifier; it stays put when the table scrolls sideways. Below 640 px a table of up
 * to six columns becomes stacked records; a wider one scrolls sideways behind an edge fade. From
 * 1024 px the header sticks under the shell while the page scrolls. In stacked records with a status
 * column, that column is as wide as its pill needs (up to 62%), so a pill is never cut off.
 */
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
  const stack = columns.length <= 6;
  const statusSecond = columns.length > 1 && columns[1]!.status === true;
  // Stacked rows are display:grid, which strips table semantics in some screen readers: the
  // explicit roles keep them.
  const role = (r: string) => (stack ? { role: r } : {});

  const cellClass = (i: number, c: Column<T>) =>
    [
      // 44 px rows (48 on touch); a pill's extra height is taken back so it doesn't grow the row.
      'border-rule h-11 border-b px-3 py-2.5 align-top transition-[background-color]',
      // Touch sizes stop at 640 px where rows stack: Tailwind emits the pointer media query after
      // the width one, so an ungated pointer-coarse:h-12 would beat max-sm:h-auto on every phone.
      stack ? 'sm:pointer-coarse:h-12 sm:pointer-coarse:py-3' : 'pointer-coarse:h-12 pointer-coarse:py-3',
      // From 1024 px the header sticks under the shell: keep a focused link or button clear of it.
      'lg:[&_:is(a,button,input,select,textarea,summary)]:scroll-mt-10',
      '[&_[data-status]]:-my-px',
      'group-last:border-b-0 group-hover:bg-hover',
      c.align === 'end' ? 'text-right' : '',
      i === 0 ? `ledger-sticky bg-surface ${stack ? 'sm:sticky sm:left-0' : 'sticky left-0'} z-10` : '',
      stack
        ? [
            'max-sm:h-auto max-sm:border-0 max-sm:p-0 max-sm:group-hover:bg-transparent',
            i === 0 ? (statusSecond ? 'max-sm:col-start-1' : 'max-sm:col-span-2') : '',
            i === 1 && statusSecond ? 'max-sm:col-start-2 max-sm:justify-self-end max-sm:text-right' : '',
            i > 0 && !(i === 1 && statusSecond)
              ? c.stackFull
                ? 'max-sm:col-span-2 max-sm:block max-sm:text-left'
                : `max-sm:col-span-2 max-sm:grid max-sm:grid-cols-subgrid ${statusSecond ? 'max-sm:[&>:last-child]:text-right' : 'max-sm:text-left'}`
              : '',
            // Long unbroken names and identifiers wrap inside the record instead of widening it.
            'max-sm:min-w-0 max-sm:[overflow-wrap:anywhere]',
          ].join(' ')
        : '',
    ].join(' ');

  return (
    <div className="ledger-frame relative">
      {/* Six columns or fewer fit from 1024 px, so the wrapper stops being a scroll container there
          and the header can stick under the shell. Wider tables always scroll sideways. */}
      <div
        className={[
          `ledger-scroll ${cardClass} overflow-x-auto p-2`,
          '[[data-card]_&]:rounded-none [[data-card]_&]:border-0 [[data-card]_&]:p-0 [[data-card]_&]:shadow-none',
          stack ? 'lg:overflow-x-visible' : '',
        ].join(' ')}
      >
        <table
          {...role('table')}
          data-stack={stack || undefined}
          className={`text-body w-full border-separate border-spacing-0 text-left tabular-nums ${stack ? 'max-sm:block' : ''}`}
        >
          <caption className="sr-only">{caption}</caption>
          <thead {...role('rowgroup')} className={stack ? 'max-sm:sr-only' : ''}>
            <tr {...role('row')}>
              {columns.map((c, i) => (
                <th
                  key={c.header}
                  scope="col"
                  {...role('columnheader')}
                  className={[
                    'bg-band text-muted text-label h-10 px-3 py-2 align-middle first:rounded-l-tile last:rounded-r-tile',
                    stack ? 'lg:sticky lg:top-(--app-sticky-top) lg:z-20' : '',
                    c.align === 'end' ? 'text-right' : '',
                    i === 0 ? `ledger-sticky ${stack ? 'sm:sticky sm:left-0' : 'sticky left-0'} z-30` : '',
                  ].join(' ')}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody {...role('rowgroup')} className={stack ? 'max-sm:block' : ''}>
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                {...role('row')}
                className={`group ${stack ? `border-rule max-sm:grid ${statusSecond ? 'max-sm:grid-cols-[minmax(0,1fr)_fit-content(62%)]' : 'max-sm:grid-cols-2'} max-sm:gap-x-3 max-sm:gap-y-1.5 max-sm:border-b max-sm:px-3 max-sm:py-3 max-sm:last:border-b-0` : ''}`}
              >
                {columns.map((c, i) => (
                  <td key={c.header} {...role('cell')} className={cellClass(i, c)}>
                    {stack && i > 0 && !(i === 1 && statusSecond) && !c.stackFull ? (
                      // The column's name beside its value in stacked rows; the header already names
                      // the cell for screen readers.
                      <span aria-hidden="true" className="text-muted text-small font-text sm:hidden">
                        {c.header}
                      </span>
                    ) : null}
                    <span className={`min-w-0 break-words ${stack ? 'max-sm:[overflow-wrap:anywhere]' : ''}`}>
                      {c.cell(r)}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span
        aria-hidden="true"
        className="ledger-fade from-surface pointer-events-none absolute inset-y-2 right-2 w-6 bg-linear-to-l to-transparent opacity-0"
      />
    </div>
  );
}

/* ---------------------------------------------------------------- Disclosure (§9.7) */

// A client component (it keeps its own open state), re-exported so pages import it from here.
export { Disclosure } from './disclosure';

/* ---------------------------------------------------------------- Details (§9.6) */

/** A details list (§9.6): two columns from 640 px, muted labels, values in the body style. */
export function Details({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-muted text-label">{label}</dt>
          <dd className="text-body break-words tabular-nums">
            {value === null || value === undefined || value === '' ? (
              <span className="text-muted">—</span>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------------------------------------------------------- Filters (§9.4) */

/**
 * A GET form for searching and filtering a list; the URL keeps the filters. Order: search, selects,
 * then one secondary "Show" button.
 *
 * Pass the search field as `search` and the selects as children to get the §9.4 layout: below
 * 768 px the selects fold into "Filters (n)". With `result`, a line under the row says what is
 * shown while filters are active: "Showing 12 of 48 vehicles · Clear filters".
 * Without `search`, every child stays in one row (the older layout).
 */
export function FilterBar({
  children,
  action,
  search,
  active = 0,
  filtered,
  result,
  clearHref,
}: {
  children: ReactNode;
  action: string;
  search?: ReactNode;
  /** How many filters are set in the folded group, for "Filters (2)". */
  active?: number;
  /** Whether any filter or search is set; the result line shows only then. Defaults to active > 0. */
  filtered?: boolean;
  result?: { shown: number; total: number; noun: string };
  /** Where "Clear filters" goes; defaults to `action`. */
  clearHref?: string;
}) {
  const show = (
    <button type="submit" className={buttonClass('secondary')}>
      Show
    </button>
  );
  return (
    <div className="flex flex-col gap-2">
      <form action={action} method="get" role="search" className="flex flex-wrap items-end gap-3">
        {search ? (
          <>
            {search}
            <details className="filter-disclosure w-full md:w-auto">
              <summary className={`${buttonClass('secondary')} list-none [&::-webkit-details-marker]:hidden`}>
                <Icon name="chevron-down" />
                Filters{active ? ` (${active})` : ''}
              </summary>
              <div className="flex flex-wrap items-end gap-3 pt-3 md:pt-0">{children}</div>
            </details>
          </>
        ) : (
          children
        )}
        {show}
      </form>
      {result && (filtered ?? active > 0) ? (
        <p className="text-muted text-small">
          Showing {formatInteger(result.shown)} of {formatInteger(result.total)} {result.noun} ·{' '}
          <Link href={clearHref ?? action} className={`text-ink underline underline-offset-4 ${focusRing}`}>
            Clear filters
          </Link>
        </p>
      ) : null}
    </div>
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
      <span className="text-field-label">{label}</span>
      <input
        type="search"
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={`${inputClass} ${controlHeight}`}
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
    <label className="flex flex-col gap-1.5 max-md:w-full">
      <span className="text-field-label">{label}</span>
      <span className="relative flex">
        <select
          name={name}
          defaultValue={defaultValue ?? ''}
          className={`${inputClass} ${controlHeight} appearance-none pr-9`}
        >
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <span className="text-muted pointer-events-none absolute inset-y-0 right-3 flex items-center">
          <Icon name="chevron-down" />
        </span>
      </span>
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
