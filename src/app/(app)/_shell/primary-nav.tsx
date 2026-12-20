'use client';
// The parts of the shell that depend on the current path (blueprint §10.2 to §10.4). The layout
// doesn't re-render on client navigation, so "current" is worked out here from usePathname.
// They receive the viewer's navigation already filtered on the server (visibleNav).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/app/_components/icons';
import { currentGroup, isCurrent, isPlainLink, type NavGroupView } from './nav';
import {
  GROUP,
  GROUP_CURRENT,
  GUTTER,
  PANEL,
  PANEL_ITEM,
  PANEL_LABEL,
  SUMMARY,
  TAB,
  TAB_ROW,
} from './styles';

/** Tier 1 from 1024 px: each group is a native disclosure; one panel open at a time. */
export function PrimaryNav({ groups }: { groups: NavGroupView[] }) {
  const pathname = usePathname();
  const current = currentGroup(groups, pathname);
  return (
    <nav aria-label="Main" className="hidden h-full lg:block">
      <ul className="flex h-full items-stretch">
        {groups.map((g) => {
          const isCurrentGroup = current?.key === g.key;
          const first = g.items[0]!;
          return (
            <li key={g.key} className="relative flex">
              {isPlainLink(g) ? (
                <Link
                  href={first.href}
                  aria-current={isCurrentGroup ? 'page' : undefined}
                  className={`${GROUP} ${isCurrentGroup ? GROUP_CURRENT : ''}`}
                >
                  {g.label}
                </Link>
              ) : (
                <details name="primary-nav" data-shell-menu="" className="group/menu flex">
                  <summary
                    aria-current={isCurrentGroup ? 'true' : undefined}
                    className={`${SUMMARY} ${GROUP} ${isCurrentGroup ? GROUP_CURRENT : ''}`}
                  >
                    {g.label}
                    <span className="inline-flex transition-transform group-open/menu:rotate-180 motion-reduce:transition-none">
                      <Icon name="chevron-down" />
                    </span>
                  </summary>
                  <div className={`${PANEL} left-0`}>
                    <ul aria-label={g.label}>
                      {g.items.map((item) => (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                            className={PANEL_ITEM}
                          >
                            <Icon name={item.icon} />
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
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
            className={PANEL_ITEM}
          >
            <Icon name={g.items[0]!.icon} />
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
                    className={PANEL_ITEM}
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

/** Tier 2: the current group's sections as links styled as tabs (not ARIA tabs). */
export function SectionTabs({ groups }: { groups: NavGroupView[] }) {
  const pathname = usePathname();
  const group = currentGroup(groups, pathname);
  if (!group || isPlainLink(group)) return null;
  return (
    <nav
      data-section-tabs
      aria-label={`${group.label} sections`}
      className={`border-rule bg-surface border-b ${TAB_ROW}`}
    >
      {/* Scrolls sideways on narrow screens, with a fade at the right edge; never wraps. */}
      <ul className={`${GUTTER} flex h-full overflow-x-auto mask-r-from-90% lg:mask-none`}>
        {group.items.map((item) => (
          <li key={item.href} className="flex shrink-0 first:-ml-3">
            <Link
              href={item.href}
              aria-current={isCurrent(item, pathname) ? 'page' : undefined}
              className={TAB}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The current group's name in the phone bar (truncated), or "Your account" on that page. */
export function CurrentGroupLabel({ groups }: { groups: NavGroupView[] }) {
  const pathname = usePathname();
  const label =
    currentGroup(groups, pathname)?.label ??
    (pathname === '/account' || pathname.startsWith('/account/') ? 'Your account' : '');
  return <span className="font-data text-nav min-w-0 truncate font-semibold">{label}</span>;
}
