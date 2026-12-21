'use client';
// The parts of the shell that depend on the current path (blueprint §10.2 to §10.4). The layout
// doesn't re-render on client navigation, so "current" is worked out here from usePathname.
// They receive the viewer's navigation already filtered on the server (visibleNav).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Icon } from '@/app/_components/icons';
import { iconButtonClass, menuItemClass } from '@/app/_components/styles';
import { currentGroup, isCurrent, isPlainLink, type NavGroupView } from './nav';
import { useRail } from './shell-frame';
import { INSET_FOCUS, PANEL_LABEL } from './styles';

/**
 * A group's label. Collapsed, it is the item's tooltip: shown after 400 ms of hover and at once on
 * keyboard focus, and always the link's accessible name (opacity never hides it from screen
 * readers). Expanded, it sits beside the icon.
 */
const LABEL = [
  'pointer-events-none absolute top-1/2 left-full z-50 ml-4 -translate-y-1/2 whitespace-nowrap',
  'rounded-inner border border-card-edge bg-raised px-2.5 py-1 text-small text-ink shadow-menu',
  'opacity-0 transition-opacity duration-100 group-hover/item:opacity-100 group-hover/item:delay-400',
  'group-focus-visible/item:opacity-100 group-focus-visible/item:delay-0',
  'rail-open:pointer-events-auto rail-open:static rail-open:ml-0 rail-open:translate-y-0 rail-open:border-0',
  'rail-open:bg-transparent rail-open:p-0 rail-open:text-ui rail-open:opacity-100 rail-open:shadow-none',
].join(' ');

function RailItem({ group, pathname, current }: { group: NavGroupView; pathname: string; current: boolean }) {
  const first = group.items[0]!;
  // The group link opens its first permitted section; it is the page itself only there.
  const ariaCurrent = current ? (isCurrent(first, pathname) ? 'page' : 'true') : undefined;
  return (
    <li className="flex flex-col gap-1">
      <Link
        href={first.href}
        aria-current={ariaCurrent}
        className={[
          'group/item relative flex h-11 items-center gap-2 rounded-full rail-open:pr-4',
          'transition-[background-color]',
          current ? 'rail-open:bg-accent-subtle' : 'rail-open:hover:bg-band',
          INSET_FOCUS,
        ].join(' ')}
      >
        {/* The current group: an orange circle with a dark or white icon, the only orange in the shell. */}
        <span
          className={[
            'flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color]',
            current
              ? 'bg-accent text-on-accent'
              : 'text-ink group-hover/item:bg-band rail-open:group-hover/item:bg-transparent',
          ].join(' ')}
        >
          <Icon name={group.icon} className="size-5 shrink-0" />
        </span>
        <span className={`${LABEL} ${current ? 'rail-open:font-semibold' : ''}`}>{group.label}</span>
      </Link>
      {current && !isPlainLink(group) ? (
        // Expanded only: the current group's sections, indented under it.
        <ul aria-label={`${group.label} sections`} className="hidden flex-col gap-0.5 pl-13 rail-open:flex">
          {group.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                className={`text-small text-muted hover:text-ink aria-[current=page]:text-ink flex min-h-8 items-center rounded-full px-3 transition-[color,background-color] hover:bg-band aria-[current=page]:font-semibold ${INSET_FOCUS}`}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/**
 * Tier 1 from 1024 px (§10.2): the icon rail, a white card. Groups at the top, Settings at the foot,
 * then the "Show labels" toggle. Each group links to its first permitted section.
 */
export function Rail({ groups }: { groups: NavGroupView[] }) {
  const pathname = usePathname();
  const current = currentGroup(groups, pathname);
  const { expanded, overlay, toggle, closeOverlay } = useRail();
  const rail = useRef<HTMLDivElement>(null);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const top = groups.filter((g) => g.key !== 'settings');
  const foot = groups.filter((g) => g.key === 'settings');

  // Open over the work area: Escape and a click outside close it.
  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const inside = rail.current?.contains(document.activeElement);
      closeOverlay();
      if (inside) toggleButton.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !rail.current?.contains(e.target)) closeOverlay();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [overlay, closeOverlay]);

  return (
    <div
      ref={rail}
      className={[
        'bg-surface border-card-edge shadow-card rounded-card z-30 hidden flex-col gap-2 border p-3.5 lg:flex',
        'sticky top-14 row-start-2 ml-4 h-[calc(100dvh-4.5rem)] w-rail self-start rail-open:w-rail-open',
        // Over the work area it is a level-2 surface.
        '[[data-overlay]_&]:shadow-menu',
      ].join(' ')}
    >
      <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-2">
        <ul className="flex flex-col gap-2">
          {top.map((g) => (
            <RailItem key={g.key} group={g} pathname={pathname} current={current?.key === g.key} />
          ))}
        </ul>
        {foot.length ? (
          <ul className="mt-auto flex flex-col gap-2">
            {foot.map((g) => (
              <RailItem key={g.key} group={g} pathname={pathname} current={current?.key === g.key} />
            ))}
          </ul>
        ) : null}
      </nav>
      <button
        ref={toggleButton}
        type="button"
        aria-expanded={expanded}
        aria-label="Show labels"
        title={expanded ? 'Hide labels' : 'Show labels'}
        onClick={toggle}
        className={`${iconButtonClass} size-11! bg-transparent hover:bg-band`}
      >
        <Icon name="sidebar" className="size-5 shrink-0" />
      </button>
    </div>
  );
}

/** Below 1024 px, inside the Menu sheet: every group expanded with its sections. */
export function SheetNav({ groups }: { groups: NavGroupView[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-2 py-2">
      {groups.map((g) =>
        isPlainLink(g) ? (
          <Link
            key={g.key}
            href={g.items[0]!.href}
            aria-current={isCurrent(g.items[0]!, pathname) ? 'page' : undefined}
            className={menuItemClass}
          >
            <Icon name={g.icon} />
            {g.label}
          </Link>
        ) : (
          <div key={g.key} className="flex flex-col">
            <p id={`sheet-group-${g.key}`} className={PANEL_LABEL}>
              {g.label}
            </p>
            <ul aria-labelledby={`sheet-group-${g.key}`}>
              {g.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                    className={`${menuItemClass} aria-[current=page]:bg-accent-subtle`}
                  >
                    <Icon name={item.icon} />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
    </nav>
  );
}

/** The current group's name in the phone bar (truncated), or "Your account" on that page. */
export function CurrentGroupLabel({ groups }: { groups: NavGroupView[] }) {
  const pathname = usePathname();
  const label =
    currentGroup(groups, pathname)?.label ??
    (pathname === '/account' || pathname.startsWith('/account/') ? 'Your account' : '');
  return <span className="text-ui min-w-0 flex-1 truncate font-semibold">{label}</span>;
}
