// Detail-page parts (blueprint §9.6, §18.4, §18.5): the breadcrumb and action row, details as rows
// in a zone card, and the History rail. Server-safe. The bento they sit in is bento.tsx.
import type { ReactNode } from 'react';
import { RECENT_GRID } from './bento';
import { Breadcrumb, Card, type Crumb } from './frame';
import { Icon, type IconName } from './icons';
import { Disclosure } from './disclosure';
import { SectionNav } from './section-nav';
import { buttonClass, menuClass, menuItemClass, type ButtonVariant } from './styles';

/**
 * The header of a page whose h1 is in its hero (§9.6): sections, breadcrumb, actions. One row that
 * never wraps from 1280 px; below that the sections sit above; below 640 px the actions are full
 * width.
 */
export function DetailHeader({ breadcrumb, children }: { breadcrumb: Crumb[]; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 xl:flex-nowrap">
      <SectionNav className="w-full xl:order-2 xl:w-auto xl:max-w-1/2 xl:shrink-0" />
      <div className="min-w-0 flex-1 max-sm:basis-full xl:order-1">
        <Breadcrumb items={breadcrumb} />
      </div>
      {children ? (
        <div className="flex shrink-0 items-center gap-3 max-sm:w-full xl:order-3 max-sm:[&>*]:flex-1">
          {children}
        </div>
      ) : null}
    </header>
  );
}

/**
 * A header action that goes to a disclosure on the same page and opens it (`<Disclosure id>`). A
 * plain link, so without JavaScript it still scrolls there.
 */
export function JumpLink({
  to,
  children,
  variant = 'primary',
}: {
  to: string;
  children: ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <a href={`#${to}`} className={buttonClass(variant)}>
      {children}
    </a>
  );
}

/**
 * The header's "More" menu (§9.6): links to the page's quieter actions. A native <details>; the
 * shell's script (`data-shell-menu`) closes it on Escape, on a click outside and after a choice.
 */
export function MoreMenu({ items }: { items: { to: string; label: string; icon: IconName }[] }) {
  return (
    <details data-shell-menu="" className="group/more relative flex max-sm:!flex-none">
      <summary className={`${buttonClass('secondary')} list-none [&::-webkit-details-marker]:hidden`}>
        More
        <Icon
          name="chevron-down"
          className="size-4 shrink-0 transition-transform group-open/more:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <ul className={`${menuClass} absolute top-full right-0 z-20 mt-2 w-56`}>
        {items.map((i) => (
          <li key={i.to}>
            <a href={`#${i.to}`} className={menuItemClass}>
              <Icon name={i.icon} />
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

const isEmpty = (v: ReactNode) => v === null || v === undefined || v === '' || v === false;

/**
 * Details as rows in a card (§9.6): label left, value right. Empty optional fields fold into one
 * quiet disclosure, so a sparse record isn't a page of dashes. `block` puts a long value
 * (address, notes) under its label.
 */
export function DetailRows({ items }: { items: { label: string; value: ReactNode; block?: boolean }[] }) {
  const filled = items.filter((i) => !isEmpty(i.value));
  const empty = items.filter((i) => isEmpty(i.value)).map((i) => i.label);
  return (
    <div className="flex flex-col gap-3">
      {filled.length ? (
        <dl className="flex flex-col gap-1.5">
          {filled.map(({ label, value, block }) => (
            <div
              key={label}
              className={`bg-band rounded-inner flex min-w-0 px-3 py-2 ${block ? 'flex-col gap-0.5' : 'items-baseline justify-between gap-4'}`}
            >
              <dt className="text-muted text-label shrink-0">{label}</dt>
              <dd className={`min-w-0 [overflow-wrap:anywhere] tabular-nums ${block ? '' : 'text-right'}`}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-muted">Nothing recorded yet.</p>
      )}
      {empty.length ? (
        <Disclosure muted title={`Show ${empty.length} empty ${empty.length === 1 ? 'field' : 'fields'}`}>
          <ul className="text-small text-muted flex flex-col gap-1.5">
            {empty.map((l) => (
              <li key={l} className="flex justify-between gap-4 px-3">
                <span>{l}</span>
                <span>Not recorded</span>
              </li>
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </div>
  );
}

export interface HistoryItem {
  id: string;
  at: Date;
  icon: IconName;
  title: ReactNode;
  /** When, and who or how, already worded. */
  meta: string;
  /** The reason or note as typed. */
  note?: string | null;
}

const SHOWN = 6;

function HistoryTile({ item }: { item: HistoryItem }) {
  return (
    <li className="bg-band rounded-tile flex min-w-0 items-start gap-3 p-3">
      <span
        aria-hidden="true"
        className="bg-surface flex size-8 shrink-0 items-center justify-center rounded-full"
      >
        <Icon name={item.icon} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium [overflow-wrap:anywhere]">{item.title}</span>
        <span className="text-small text-muted">{item.meta}</span>
        {item.note ? <span className="text-small [overflow-wrap:anywhere]">“{item.note}”</span> : null}
      </span>
    </li>
  );
}

/** The History rail (§9.14): what happened to this record, newest first. Older items fold. */
export function HistoryRail({ items }: { items: HistoryItem[] }) {
  const sorted = [...items].sort((a, b) => b.at.getTime() - a.at.getTime());
  const older = sorted.slice(SHOWN);
  return (
    <Card title="History" icon="clock">
      {sorted.length ? (
        <ul className={RECENT_GRID}>
          {sorted.slice(0, SHOWN).map((i) => (
            <HistoryTile key={i.id} item={i} />
          ))}
        </ul>
      ) : (
        <p className="text-muted">No history yet.</p>
      )}
      {older.length ? (
        <Disclosure muted title={`Earlier (${older.length})`}>
          <ul className={RECENT_GRID}>
            {older.map((i) => (
              <HistoryTile key={i.id} item={i} />
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </Card>
  );
}
