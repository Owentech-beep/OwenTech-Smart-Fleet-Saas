// The office app's navigation as data (blueprint §10.1). One list drives the icon rail, the section
// row in the page header and the phone sheet, and `canSee` is the same check a page guard can use, so the navigation
// and the 403 pages can't drift apart. An item is added when its route ships: no milestone flags.
//
// Hiding a link is not access control. Every page still checks its own permission on the server.
import type { IconName } from '@/app/_components/icons';
import type { Permission } from '@/server/auth/permissions';

export type NavGroupKey = 'dashboard' | 'fleet' | 'directory' | 'settings';

/**
 * Facts from the company's records that decide whether a data-gated item shows, read on the server
 * inside the tenant context (from M5, for example whether a container unit exists).
 */
export type NavData = Readonly<Record<string, boolean>>;

export interface NavItem {
  group: NavGroupKey;
  href: string;
  label: string;
  icon: IconName;
  /**
   * The viewer needs one of these. The lists mirror each page's own guard today. An empty list
   * means every member of the company (only the dashboard).
   */
  anyOf: readonly Permission[];
  /** Paths that make this item current: the path itself and everything under it. */
  match: readonly string[];
  /** A data condition, such as Containers appearing once a container unit exists (M5). */
  visibleWhen?: (data: NavData) => boolean;
}

/** The groups in rail order, each with its rail icon (§10.2). Settings sits at the rail's foot. */
export const NAV_GROUPS: readonly { key: NavGroupKey; label: string; icon: IconName }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { key: 'fleet', label: 'Fleet', icon: 'truck' },
  { key: 'directory', label: 'Directory', icon: 'directory' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];

export const NAV_ITEMS: readonly NavItem[] = [
  {
    group: 'dashboard',
    href: '/dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    anyOf: [],
    match: ['/dashboard'],
  },
  // Fleet. Finance (fleet.costs.view) may list vehicles and trailers for costs; driver credentials
  // reach the expiring list with drivers.contact.view.
  {
    group: 'fleet',
    href: '/fleet/vehicles',
    label: 'Vehicles',
    icon: 'truck',
    anyOf: ['fleet.view', 'fleet.costs.view'],
    match: ['/fleet/vehicles'],
  },
  {
    group: 'fleet',
    href: '/fleet/trailers',
    label: 'Trailers',
    icon: 'trailer',
    anyOf: ['fleet.view', 'fleet.costs.view'],
    match: ['/fleet/trailers'],
  },
  {
    group: 'fleet',
    href: '/fleet/documents',
    label: 'Expiring documents',
    icon: 'file-clock',
    anyOf: ['fleet.view', 'drivers.contact.view'],
    match: ['/fleet/documents'],
  },
  {
    group: 'fleet',
    href: '/fleet/document-types',
    label: 'Document types',
    icon: 'file-cog',
    anyOf: ['fleet.manage'],
    match: ['/fleet/document-types', '/settings/document-types'],
  },
  {
    group: 'fleet',
    href: '/fleet/import',
    label: 'Import',
    icon: 'upload',
    anyOf: ['fleet.manage'],
    match: ['/fleet/import'],
  },
  // Directory
  {
    group: 'directory',
    href: '/drivers',
    label: 'Drivers',
    icon: 'user',
    anyOf: ['drivers.view'],
    match: ['/drivers'],
  },
  {
    group: 'directory',
    href: '/customers',
    label: 'Customers',
    icon: 'building',
    anyOf: ['customers.view'],
    match: ['/customers'],
  },
  {
    group: 'directory',
    href: '/locations',
    label: 'Locations',
    icon: 'map-pin',
    anyOf: ['locations.view'],
    match: ['/locations'],
  },
  {
    group: 'directory',
    href: '/subcontractors',
    label: 'Subcontractors',
    icon: 'handshake',
    anyOf: ['subcontractors.view'],
    match: ['/subcontractors'],
  },
  // Settings
  {
    group: 'settings',
    href: '/settings/organisation',
    label: 'Company',
    icon: 'company',
    anyOf: ['org.settings.view'],
    match: ['/settings/organisation'],
  },
  {
    group: 'settings',
    href: '/settings/members',
    label: 'Members',
    icon: 'users',
    anyOf: ['users.view'],
    match: ['/settings/members'],
  },
  {
    group: 'settings',
    href: '/settings/audit',
    label: 'Audit log',
    icon: 'list',
    anyOf: ['audit.view'],
    match: ['/settings/audit'],
  },
];

/** True when the viewer holds one of the item's permissions (and its data condition holds). */
export function canSee(item: NavItem, permissions: readonly string[], data: NavData = {}): boolean {
  const permitted = item.anyOf.length === 0 || item.anyOf.some((p) => permissions.includes(p));
  return permitted && (item.visibleWhen ? item.visibleWhen(data) : true);
}

/** The item for a path, for page guards: `canSee(navItem('/fleet/import'), state.permissions)`. */
export function navItem(href: string): NavItem {
  const item = NAV_ITEMS.find((i) => i.href === href);
  if (!item) throw new Error(`No navigation item for ${href}`);
  return item;
}

/** Plain, serialisable navigation for one viewer: what the client components receive. */
export interface NavLinkView {
  href: string;
  label: string;
  icon: IconName;
  match: readonly string[];
}

export interface NavGroupView {
  key: NavGroupKey;
  label: string;
  icon: IconName;
  items: NavLinkView[];
}

/**
 * The groups this viewer sees, in order. A group with no permitted items is left out. A group with
 * exactly one item is drawn as a plain link to it (see `isPlainLink`).
 */
export function visibleNav(permissions: readonly string[], data: NavData = {}): NavGroupView[] {
  return NAV_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    icon: g.icon,
    items: NAV_ITEMS.filter((i) => i.group === g.key && canSee(i, permissions, data)).map((i) => ({
      href: i.href,
      label: i.label,
      icon: i.icon,
      match: i.match,
    })),
  })).filter((g) => g.items.length > 0);
}

export const isPlainLink = (g: NavGroupView): boolean => g.items.length === 1;

/** The path itself or anything under it. */
export function isCurrent(link: Pick<NavLinkView, 'match'>, pathname: string): boolean {
  return link.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
}

export function currentGroup(groups: readonly NavGroupView[], pathname: string): NavGroupView | undefined {
  return groups.find((g) => g.items.some((i) => isCurrent(i, pathname)));
}

/**
 * The cookie that keeps the viewer's choice for the expanded rail (§10.2, §13.2): "closed" keeps it
 * collapsed from 1600 px, where it is otherwise pinned open. Read by the server layout, so the rail
 * renders in the right state and never flickers. Holds no personal data.
 */
export const RAIL_COOKIE = 'sf_rail';
