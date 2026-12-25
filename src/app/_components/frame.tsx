// Page frames (blueprint §4.5, §8.5, §9.6, §9.11, §10.5, §12): the mark, the sign-in style frame,
// the permission-denied card, the page header, the card and the figure tile. Server-safe.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { SectionNav } from './section-nav';
import { cardClass, cardPadding, focusRing, iconChipClass, liftClass, tileClass } from './styles';

/**
 * The stack tile (§4.5): a 24-unit square with 6-unit corners and three bars cut out, one even-odd
 * path in currentColor, so the cut-outs show whatever is behind it. Orange (`accent`) on light
 * grounds and the rail (O5); `ink` on the auth form card and in print. Decoration, never a status.
 */
export function Mark({ className = 'size-6 text-accent' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M6 0h12a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6zM5 5h9v3.5H5zM5 10.25h14v3.5H5zM5 15.5h14v3.5H5z"
      />
    </svg>
  );
}

/**
 * The mark and "SmartFleet" (text face 600, 18 px, 8 px after the tile), as a link: the tile in
 * orange, the wordmark always in ink (O5). With `showText={false}` only the mark shows and the
 * link keeps its accessible name.
 */
export function Wordmark({
  showText = true,
  href = '/',
  label = 'SmartFleet',
  inkMark = false,
  className = '',
}: {
  showText?: boolean;
  href?: string;
  /** Accessible name of the link, e.g. "SmartFleet, dashboard". */
  label?: string;
  /** The tile in ink instead of orange (§4.5: on the auth form card and in print). */
  inkMark?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label === 'SmartFleet' && showText ? undefined : label}
      className={`text-ink inline-flex w-fit items-center gap-2 rounded-xs ${focusRing} ${className}`}
    >
      <Mark className={`size-6 ${inkMark ? 'text-ink' : 'text-accent'}`} />
      {showText ? <span className="text-lg leading-6 font-semibold tracking-tight">SmartFleet</span> : null}
    </Link>
  );
}

/**
 * Sign-in, sign-up, verify, invite, MFA and choose-company (§12). One column below 1024 px; from
 * 1024 px a brand card says what SmartFleet does today, and the form card sits on the right. The
 * brand card's still drawing arrives with the auth slice (§14.2 item 5).
 */
export function AuthFrame({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[2fr_3fr] lg:gap-4 lg:p-4">
      <aside className={`${cardClass} hidden flex-col justify-between gap-8 p-10 lg:flex`}>
        <Wordmark />
        <p className="text-heading max-w-sm font-medium text-pretty">
          SmartFleet keeps your vehicles, trailers, drivers, customers and locations in one register, with
          licence and roadworthy expiry dates in view.
        </p>
        {/* Keeps the sentence centred between the mark and the bottom edge. */}
        <span aria-hidden="true" />
      </aside>
      {/* "The form never moves" (§12). The card's top is set from the viewport, not centred on the
          card's own height: centring would move the fields and the button whenever an error grows
          the card. 50svh − 18rem sits a typical card near the middle; svh doesn't change as a
          phone's toolbar hides. */}
      <main className="flex min-h-dvh flex-col items-center gap-6 px-4 pt-[max(2.5rem,calc(50svh-18rem))] pb-10 sm:px-6 lg:min-h-[calc(100dvh-2rem)]">
        <div className="max-w-auth w-full lg:hidden">
          <Wordmark className="pointer-coarse:min-h-11" />
        </div>
        <section
          className={`${cardClass} max-w-auth flex w-full flex-col gap-5 p-6 sm:p-8 [&_button[type=submit]]:w-full`}
        >
          <header className="flex flex-col gap-2">
            {/* overflow-wrap: anywhere, so an unbroken company name or email wraps inside the card. */}
            <h1 className="text-title max-sm:text-title-sm [overflow-wrap:anywhere]">{title}</h1>
            {intro ? <div className="text-muted [overflow-wrap:anywhere]">{intro}</div> : null}
          </header>
          {children}
        </section>
      </main>
    </div>
  );
}

/** 403 (§8.5): a card with a lock. Says which permission is missing, so an admin knows what to grant. */
export function Forbidden({ permission, what }: { permission: string; what: string }) {
  return (
    <section className={`${cardClass} ${cardPadding} flex max-w-xl flex-col gap-3`}>
      <h1 className="text-heading flex items-center gap-3">
        <span className={iconChipClass}>
          <Icon name="lock" />
        </span>
        You can’t open {what}
      </h1>
      <p className="text-muted max-w-read">
        Your role doesn’t include the{' '}
        <code className="bg-band text-ink text-body rounded-xs px-1.5 py-0.5 tabular-nums">{permission}</code>{' '}
        permission. Ask an Owner or Admin in your company to change your role if you need it.
      </p>
      <Link
        href="/dashboard"
        className={`text-ink w-fit rounded-xs underline underline-offset-4 ${focusRing}`}
      >
        Back to the dashboard
      </Link>
    </section>
  );
}

export interface Crumb {
  label: string;
  /** Omit on the last item: it is the current page and not a link. */
  href?: string;
}

/** Breadcrumb (§10.5): detail and nested pages only. The last item is not a link. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-small text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
              {c.href && !last ? (
                <Link
                  href={c.href}
                  className={`text-muted hover:text-ink rounded-xs underline-offset-4 hover:underline ${focusRing}`}
                >
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="text-ink [overflow-wrap:anywhere]">
                  {c.label}
                </span>
              )}
              {last ? null : <Icon name="chevron-right" className="size-3.5 shrink-0" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Page header (§10.5): breadcrumb, then the h1, a one-line muted intro, and the page's primary action
 * on the right (under the text and full width below 640 px). The current group's sections (§10.3)
 * sit on their own row above the title below 1280 px and in the title row, before the action, from
 * 1280 (that row never wraps, so a late web font can't move the page). `ident` sets the title as an identifier; `display` sets it in the dashboard's display
 * size (§5.2: 40/44, 32/36 at 768 to 1023, 28/34 below 768); `status` sits beside the title.
 */
export function PageHeader({
  title,
  intro,
  breadcrumb,
  status,
  ident = false,
  display = false,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  breadcrumb?: Crumb[];
  status?: ReactNode;
  ident?: boolean;
  display?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2">
      {breadcrumb?.length ? <Breadcrumb items={breadcrumb} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 xl:flex-nowrap">
        <SectionNav className="w-full xl:order-2 xl:ml-auto xl:w-auto xl:max-w-1/2 xl:shrink-0" />
        <div className="max-w-read flex min-w-0 flex-col gap-1 xl:order-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1
              className={`min-w-0 text-balance [overflow-wrap:anywhere] ${ident ? 'font-ident text-ident-lg' : display ? DISPLAY_TITLE : 'text-title max-sm:text-title-sm'}`}
            >
              {title}
            </h1>
            {status ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 max-sm:w-full">{status}</div>
            ) : null}
          </div>
          {intro ? <p className="text-muted text-pretty [overflow-wrap:anywhere]">{intro}</p> : null}
        </div>
        {children ? (
          <div className="flex flex-wrap items-center gap-3 max-sm:w-full xl:order-3 xl:shrink-0 max-sm:[&>*]:w-full">
            {children}
          </div>
        ) : null}
      </div>
    </header>
  );
}

/** The dashboard's h1 (§5.2, §18.2): display size, stepping down at 1024 and 768 px. */
export const DISPLAY_TITLE = 'text-display-sm md:text-display-md lg:text-display';

/** The 32 px icon chip (§9.6): a band circle with a 16 px ink icon. Decoration. */
export function IconChip({ icon }: { icon: IconName }) {
  return (
    <span aria-hidden="true" className={iconChipClass}>
      <Icon name={icon} />
    </span>
  );
}

/**
 * The card (§9.6): surface, 20 px corners, elevation 1. Header: an optional icon chip, the title (an
 * h2 in the card-title style) with an optional intro, and card actions on the right. Two boxes deep
 * at most: a card holds tiles, a detail list, a ledger or a drawing, never another card.
 */
export function Card({
  title,
  icon,
  children,
  intro,
  actions,
  headingId,
  className = '',
}: {
  title?: string;
  icon?: IconName;
  intro?: ReactNode;
  /**
   * An id for the h2, which can then take focus (`tabIndex={-1}`): where focus goes when an action
   * removes the row the user was in (`useReturnFocusOnRemoval`).
   */
  headingId?: string;
  /** Card actions, on the right of the title. */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section data-card="" className={`${cardClass} ${cardPadding} flex min-w-0 flex-col gap-4 ${className}`}>
      {title ? (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {icon ? <IconChip icon={icon} /> : null}
            <div className={`flex min-w-0 flex-col gap-1 ${icon ? 'pt-1.5' : ''}`}>
              <h2
                id={headingId}
                tabIndex={headingId ? -1 : undefined}
                className={`text-card-title text-balance ${headingId ? `rounded-xs ${focusRing}` : ''}`}
              >
                {title}
              </h2>
              {intro ? <p className="text-muted text-small text-pretty">{intro}</p> : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** The older name for a card; pages move to `Card` as their slices are rebuilt. */
export const Panel = Card;

/**
 * A figure tile (§9.11): an icon chip, a label, the figure (a count, a reading or a date, never an
 * unexplained score), then one line (a pill, a provenance line or a plain sub-line). With `href` the
 * whole tile is one link that opens exactly what it counts, lifts under a fine pointer and shows a
 * chevron. `inCard` draws it as a band tile inside a card (two boxes deep at most); otherwise it is
 * a card of its own, at least 128 px tall. A tile the viewer may not open is left out by the caller.
 */
export function FigureTile({
  label,
  figure,
  icon,
  href,
  sub,
  compact = false,
  inCard = false,
}: {
  label: string;
  figure: ReactNode;
  icon?: IconName;
  href?: string;
  sub?: ReactNode;
  /** A smaller figure, for dates and long readings (detail pages). */
  compact?: boolean;
  inCard?: boolean;
}) {
  const surface = inCard ? tileClass : `${cardClass} p-4 min-h-32`;
  const body = (
    <>
      {icon || href ? (
        <span className="flex items-start justify-between gap-2">
          {icon ? <IconChip icon={icon} /> : <span />}
          {href ? <Icon name="chevron-right" className="text-muted size-4 shrink-0" /> : null}
        </span>
      ) : null}
      <span className="text-label text-muted">{label}</span>
      <span className={`tabular-nums ${compact ? 'text-card-title' : 'text-figure'}`}>{figure}</span>
      {sub ? <span className="text-small text-muted">{sub}</span> : null}
    </>
  );
  const layout = 'flex w-full min-w-0 flex-col gap-1';
  return href ? (
    <Link
      href={href}
      className={`${surface} ${layout} ${inCard ? 'hover:bg-hover transition-colors' : liftClass} ${focusRing}`}
    >
      {body}
    </Link>
  ) : (
    <div className={`${surface} ${layout}`}>{body}</div>
  );
}
