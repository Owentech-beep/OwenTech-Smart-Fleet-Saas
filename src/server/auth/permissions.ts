// The permission matrix (docs/planning/03-domain-model-and-permissions.md) as data.
// Checks always use a permission string, never a role name. Deny by default.
// tests/unit/permissions.test.ts compares this with the matrix in doc 03.

export const PERMISSIONS = [
  // Organisation
  'org.settings.view',
  'org.settings.update',
  'org.delete',
  'org.ownership.transfer',
  'org.export',
  'dsr.manage',
  // People
  'users.view',
  'users.invite',
  'users.manage',
  'owner.manage',
  'audit.view',
  // Billing (enforced from M10)
  'billing.view',
  'billing.manage',
  // Orders, trips, dispatch (M3)
  'orders.view',
  'orders.view.assigned',
  'orders.view.own_customer',
  'orders.manage',
  'trips.dispatch',
  'dispatch.override',
  'dispatch.override.overlap',
  // Driver-app work (M4)
  'trip.events.submit_assigned',
  'trip.events.proxy',
  // Fleet (M2, M7)
  'fleet.view',
  'fleet.view.own_vehicle',
  'fleet.manage',
  'fleet.costs.view',
  // Master data (M2)
  'drivers.view',
  'customers.view',
  'customers.manage',
  'locations.view',
  'locations.manage',
  'subcontractors.view',
  'subcontractors.manage',
  // Driver personal data and location
  'drivers.pii.view',
  'drivers.contact.view',
  'drivers.pii.self',
  'location.current.view',
  'location.current.coarse',
  'location.self.view',
  'location.history.view',
  'location.history.active_trips',
  // POD
  'pod.view',
  'pod.view.limited',
  'pod.view.own',
  'pod.view.own_customer',
  // Money
  'expenses.view',
  'expenses.manage',
  'expenses.submit_own',
  // Reports and AI
  'reports.view',
  'reports.view.operations',
  'reports.export',
  'reports.monitoring',
  'ai.use',
  'ai.use.finance',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_KEYS = [
  'owner',
  'admin',
  'operations_manager',
  'dispatcher',
  'fleet_manager',
  'driver',
  'finance',
  'customer_viewer',
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

const OFFICE_OPS: Permission[] = [
  'orders.view',
  'orders.manage',
  'trips.dispatch',
  'trip.events.proxy',
  'fleet.view',
  'drivers.view',
  'drivers.contact.view',
  'customers.view',
  'customers.manage',
  'locations.view',
  'subcontractors.view',
  'location.current.view',
  'pod.view',
  'ai.use',
];

const MANAGER: Permission[] = [
  ...OFFICE_OPS,
  'dispatch.override',
  'dispatch.override.overlap',
  'fleet.manage',
  'fleet.costs.view',
  'locations.manage',
  'subcontractors.manage',
  'drivers.pii.view',
  'location.history.view',
  'expenses.view',
  'reports.view',
  'reports.view.operations',
  'reports.export',
  'reports.monitoring',
];

const ADMIN: Permission[] = [
  ...MANAGER,
  'org.settings.view',
  'org.settings.update',
  'dsr.manage',
  'users.view',
  'users.invite',
  'users.manage',
  'audit.view',
  'billing.view',
  'expenses.manage',
];

export interface RoleTemplate {
  key: RoleKey;
  name: string;
  permissions: readonly Permission[];
}

export const SYSTEM_ROLES: readonly RoleTemplate[] = [
  {
    key: 'owner',
    name: 'Owner',
    permissions: [
      ...ADMIN,
      'org.delete',
      'org.ownership.transfer',
      'org.export',
      'owner.manage',
      'billing.manage',
    ],
  },
  { key: 'admin', name: 'Admin', permissions: ADMIN },
  { key: 'operations_manager', name: 'Operations manager', permissions: MANAGER },
  {
    key: 'dispatcher',
    name: 'Dispatcher',
    permissions: [
      ...OFFICE_OPS,
      'dispatch.override.overlap',
      'location.history.active_trips',
      'reports.view.operations',
    ],
  },
  {
    key: 'fleet_manager',
    name: 'Fleet manager',
    permissions: [
      'orders.view',
      'trip.events.proxy',
      'fleet.view',
      'fleet.manage',
      'fleet.costs.view',
      'drivers.view',
      'drivers.pii.view',
      'drivers.contact.view',
      'customers.view',
      'locations.view',
      'locations.manage',
      'subcontractors.view',
      'subcontractors.manage',
      'location.current.view',
      'location.history.view',
      'pod.view.limited',
      'expenses.view',
      'expenses.manage',
      'reports.view',
      'reports.view.operations',
      'reports.export',
      'reports.monitoring',
      'ai.use',
    ],
  },
  {
    key: 'driver',
    name: 'Driver',
    permissions: [
      'orders.view.assigned',
      'trip.events.submit_assigned',
      'fleet.view.own_vehicle',
      'drivers.pii.self',
      'location.self.view',
      'pod.view.own',
      'expenses.submit_own',
    ],
  },
  {
    key: 'finance',
    name: 'Finance',
    permissions: [
      'billing.view',
      'orders.view',
      'fleet.costs.view',
      'drivers.view',
      'customers.view',
      'locations.view',
      'subcontractors.view',
      'pod.view',
      'expenses.view',
      'expenses.manage',
      'reports.view',
      'reports.export',
      'ai.use.finance',
    ],
  },
  {
    key: 'customer_viewer',
    name: 'Customer viewer',
    permissions: ['orders.view.own_customer', 'location.current.coarse', 'pod.view.own_customer'],
  },
];

export function roleTemplate(key: RoleKey): RoleTemplate {
  const r = SYSTEM_ROLES.find((x) => x.key === key);
  if (!r) throw new Error(`Unknown role ${key}`);
  return r;
}

/**
 * A system role's permissions come from the template in this file, not from the copy stored on the
 * role row, so a permission added in a later milestone reaches every existing organisation without
 * a data migration. Custom roles (M10) use their stored list.
 */
export function effectivePermissions(role: {
  key: string;
  isSystem: boolean;
  permissions: readonly string[];
}): string[] {
  if (role.isSystem) {
    const template = SYSTEM_ROLES.find((r) => r.key === role.key);
    if (template) return [...template.permissions];
  }
  return [...role.permissions];
}

/**
 * Holding any of these makes MFA mandatory (ADR 0005). Defined by permission, not role name,
 * so custom roles (M10) are covered too.
 */
export const MFA_REQUIRED_FOR: readonly Permission[] = [
  'users.manage',
  'owner.manage',
  'billing.manage',
  'org.settings.update',
];

export function requiresMfa(permissions: ReadonlySet<string>): boolean {
  return MFA_REQUIRED_FOR.some((p) => permissions.has(p));
}

/** Roles that can't be granted yet, with the milestone that enables them. */
export const UNAVAILABLE_ROLES: Partial<Record<RoleKey, string>> = {
  customer_viewer: 'Customer viewers need a customer record, which arrives with the customer portal.',
};

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}
