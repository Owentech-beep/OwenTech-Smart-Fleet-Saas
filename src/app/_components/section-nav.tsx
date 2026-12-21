'use client';
// The current group's sections in the page header (blueprint §10.3). The shell passes the viewer's
// navigation, already filtered on the server (visibleNav), through this context; the page header
// and the loading skeletons read it, so the row is the same before and after a page arrives.
// Hiding a link is not access control: every page still checks its own permission.
import { usePathname } from 'next/navigation';
import { createContext, useContext, type ReactNode } from 'react';
import { currentGroup, isCurrent, isPlainLink, type NavGroupView } from '../(app)/_shell/nav';
import { SegmentedNav } from './segmented';

const NavContext = createContext<readonly NavGroupView[] | null>(null);

export function SectionNavProvider({ groups, children }: { groups: NavGroupView[]; children: ReactNode }) {
  return <NavContext value={groups}>{children}</NavContext>;
}

/** The viewer's navigation groups, or null outside the signed-in shell. */
export function useNavGroups(): readonly NavGroupView[] | null {
  return useContext(NavContext);
}

/** The segmented sections of the current group; nothing for a page without a group or with one item. */
export function SectionNav({ className = '' }: { className?: string }) {
  const groups = useNavGroups();
  const pathname = usePathname();
  const group = groups ? currentGroup(groups, pathname) : undefined;
  if (!group || isPlainLink(group)) return null;
  return (
    <SegmentedNav
      label={`${group.label} sections`}
      className={className}
      items={group.items.map((item) => ({
        href: item.href,
        label: item.label,
        current: isCurrent(item, pathname),
      }))}
    />
  );
}
