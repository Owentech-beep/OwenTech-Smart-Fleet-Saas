// Page frames (blueprint §4.5, §8.5, §9.6, §12): the mark, the sign-in style frame, the
// permission-denied panel, the page header and the panel.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { focusRing } from './styles';

/**
 * The stack tile (§4.5): a square with three bars cut out, one even-odd path in currentColor, so
 * the cut-outs show whatever is behind it. Never primary, signal or critical.
 */
export function Mark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M2 0h20a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2zM5 5h9v3.5H5zM5 10.25h14v3.5H5zM5 15.5h14v3.5H5z"
      />
    </svg>
  );
}

/**
 * The mark and "SmartFleet" (Barlow Semi Condensed 600, 18 px, 8 px after the tile), as a link.
 * Takes the surrounding text colour: `ink` on auth screens, `on-shell` in the top bar (`onShell`
 * also switches the focus ring to `shell-focus`). With `showText={false}` only the mark shows and
 * the link keeps its accessible name.
 */
export function Wordmark({
  showText = true,
  href = '/',
  label = 'SmartFleet',
  onShell = false,
  className = '',
}: {
  showText?: boolean;
  href?: string;
  /** Accessible name of the link, e.g. "SmartFleet, dashboard". */
  label?: string;
  onShell?: boolean;
  className?: string;
}) {
  const ring = onShell
    ? 'outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-shell-focus'
    : focusRing;
  return (
    <Link
      href={href}
      aria-label={label === 'SmartFleet' && showText ? undefined : label}
      className={`inline-flex w-fit items-center gap-2 rounded-xs ${ring} ${className}`}
    >
      <Mark />
      {showText ? <span className="font-data text-lg leading-6 font-semibold">SmartFleet</span> : null}
    </Link>
  );
}

/**
 * Sign-in, sign-up, verify, invite, MFA and choose-company (§12). One column below 1024 px; from
 * 1024 px a 40 % steel panel says what SmartFleet does today, and the form sits centred on the right.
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[2fr_3fr]">
      {/* The right edge keeps the panel distinct from the ground in dark mode (§4.2). */}
      <aside className="bg-shell text-on-shell border-rule hidden flex-col justify-between gap-8 border-r p-10 lg:flex">
        <Wordmark onShell />
        <p className="text-heading max-w-sm font-medium">
          SmartFleet keeps your vehicles, trailers, drivers, customers and locations in one register, with
          licence and roadworthy expiry dates in view.
        </p>
        {/* Keeps the sentence centred between the mark and the bottom edge. */}
        <span aria-hidden="true" />
      </aside>
      {/* "The form never moves" (§12). The panel's top is set from the viewport, not centred on the
          panel's own height: centring would move the fields and the button whenever an error grows
          the panel. 50svh − 18rem sits a typical panel near the middle; svh doesn't change as a
          phone's toolbar hides. */}
      <main className="flex min-h-dvh flex-col items-center gap-6 px-4 pt-[max(2.5rem,calc(50svh-18rem))] pb-10 sm:px-6">
        <div className="w-full max-w-auth lg:hidden">
          <Wordmark className="text-ink pointer-coarse:min-h-11" />
        </div>
        <section className="bg-surface border-rule flex w-full max-w-auth flex-col gap-5 rounded-sm border p-6 sm:p-8 [&_button[type=submit]]:w-full">
          <header className="flex flex-col gap-2">
            {/* overflow-wrap: anywhere, so an unbroken company name or email wraps inside the panel. */}
            <h1 className="text-title max-sm:text-title-sm [overflow-wrap:anywhere]">{title}</h1>
            {intro ? <div className="text-muted [overflow-wrap:anywhere]">{intro}</div> : null}
          </header>
          {children}
        </section>
      </main>
    </div>
  );
}

/** 403 (§8.5): a matte panel with a lock. Says which permission is missing, so an admin knows what to grant. */
export function Forbidden({ permission, what }: { permission: string; what: string }) {
  return (
    <section className="bg-surface border-rule flex max-w-xl flex-col gap-3 rounded-sm border p-4 lg:p-5">
      <h1 className="text-heading flex items-center gap-2">
        <Icon name="lock" className="text-muted size-5 shrink-0" />
        You can’t open {what}
      </h1>
      <p className="text-muted max-w-read">
        Your role doesn’t include the{' '}
        <code className="bg-band text-ink font-data text-data rounded-xs px-1.5 py-0.5">{permission}</code>{' '}
        permission. Ask an Owner or Admin in your company to change your role if you need it.
      </p>
      <Link
        href="/dashboard"
        className={`text-primary w-fit rounded-xs underline underline-offset-4 ${focusRing}`}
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
                  className={`text-primary rounded-xs underline-offset-4 hover:underline ${focusRing}`}
                >
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="[overflow-wrap:anywhere]">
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
 * Page header (§10.5): breadcrumb, then the h1, a one-line muted purpose, and the page's primary
 * action on the right (under the text and full width below 640 px). `ident` sets the title as an
 * identifier (§9.6: a detail page's h1); `status` sits beside the title.
 */
export function PageHeader({
  title,
  intro,
  breadcrumb,
  status,
  ident = false,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  breadcrumb?: Crumb[];
  status?: ReactNode;
  ident?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2">
      {breadcrumb?.length ? <Breadcrumb items={breadcrumb} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-read min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1
              className={`min-w-0 [overflow-wrap:anywhere] ${ident ? 'font-ident text-ident-lg' : 'text-title max-sm:text-title-sm'}`}
            >
              {title}
            </h1>
            {status}
          </div>
          {intro ? <p className="text-muted [overflow-wrap:anywhere]">{intro}</p> : null}
        </div>
        {children ? (
          <div className="flex flex-wrap items-center gap-3 max-sm:w-full max-sm:[&>*]:w-full">
            {children}
          </div>
        ) : null}
      </div>
    </header>
  );
}

/** Panel (§9.6): surface, 1 px rule, 4 px corners. Never a panel inside a panel. */
export function Panel({
  title,
  children,
  intro,
  actions,
  headingId,
}: {
  title?: string;
  intro?: ReactNode;
  /**
   * An id for the h2, which can then take focus (`tabIndex={-1}`): where focus goes when an action
   * removes the row the user was in (`useReturnFocusOnRemoval`).
   */
  headingId?: string;
  /** Panel actions, on the right of the title. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bg-surface border-rule flex min-w-0 flex-col gap-4 rounded-sm border p-4 lg:p-5">
      {title ? (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2
              id={headingId}
              tabIndex={headingId ? -1 : undefined}
              className={`text-heading ${headingId ? `rounded-xs ${focusRing}` : ''}`}
            >
              {title}
            </h2>
            {intro ? <p className="text-muted text-small">{intro}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
