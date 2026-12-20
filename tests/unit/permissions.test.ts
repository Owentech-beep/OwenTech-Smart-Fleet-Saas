// The permission matrix in code must match docs/planning/03-domain-model-and-permissions.md.
// The table below is transcribed from the doc, row by row, independently of the code's grouping.
import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLE_KEYS,
  SYSTEM_ROLES,
  requiresMfa,
  type Permission,
  type RoleKey,
} from '@/server/auth/permissions';

type Row = Partial<Record<RoleKey, readonly Permission[]>>;
const O = 'owner',
  A = 'admin',
  M = 'operations_manager',
  D = 'dispatcher',
  F = 'fleet_manager',
  R = 'driver',
  N = 'finance',
  C = 'customer_viewer';

const all = (keys: RoleKey[], perms: Permission[]): Row => Object.fromEntries(keys.map((k) => [k, perms]));

// One entry per row of the doc 03 matrix. ● gives the full permission(s); ◐ the scoped one.
const MATRIX: Record<string, Row> = {
  'Organisation settings': {
    ...all([O], ['org.settings.view', 'org.settings.update', 'org.delete', 'org.ownership.transfer']),
    ...all([A], ['org.settings.view', 'org.settings.update']),
  },
  'Users and roles': {
    ...all([O], ['users.view', 'users.invite', 'users.manage', 'owner.manage']),
    ...all([A], ['users.view', 'users.invite', 'users.manage']),
  },
  'Billing: view': all([O, A, N], ['billing.view']),
  'Billing: change plan': all([O], ['billing.manage']),
  'Orders and trips: view': {
    ...all([O, A, M, D, F, N], ['orders.view']),
    [R]: ['orders.view.assigned'],
    [C]: ['orders.view.own_customer'],
  },
  'Create, assign, dispatch': all([O, A, M, D], ['orders.manage', 'trips.dispatch']),
  'Override a dispatch conflict': {
    ...all([O, A, M], ['dispatch.override', 'dispatch.override.overlap']),
    [D]: ['dispatch.override.overlap'],
  },
  'Trip events, inspections, POD': {
    ...all([O, A, M, D, F], ['trip.events.proxy']),
    [R]: ['trip.events.submit_assigned'],
  },
  'Vehicles, maintenance, documents': {
    ...all([O, A, M, F], ['fleet.view', 'fleet.manage', 'fleet.costs.view']),
    [D]: ['fleet.view'],
    [R]: ['fleet.view.own_vehicle'],
    [N]: ['fleet.costs.view'],
  },
  'Drivers: name, code and status': all([O, A, M, D, F, N], ['drivers.view']),
  'Driver personal data': {
    ...all([O, A, M, F], ['drivers.pii.view', 'drivers.contact.view']),
    [D]: ['drivers.contact.view'],
    [R]: ['drivers.pii.self'],
  },
  'Customers and their sites': {
    ...all([O, A, M, D, F, N], ['customers.view']),
    ...all([O, A, M, D], ['customers.view', 'customers.manage']),
  },
  'Locations (depots, terminals)': {
    ...all([O, A, M, D, F, N], ['locations.view']),
    ...all([O, A, M, F], ['locations.view', 'locations.manage']),
  },
  'Subcontractors': {
    ...all([O, A, M, D, F, N], ['subcontractors.view']),
    ...all([O, A, M, F], ['subcontractors.view', 'subcontractors.manage']),
  },
  'Current location': {
    ...all([O, A, M, D, F], ['location.current.view']),
    [R]: ['location.self.view'],
    [C]: ['location.current.coarse'],
  },
  'Location history over 24 h': {
    ...all([O, A, M, F], ['location.history.view']),
    [D]: ['location.history.active_trips'],
  },
  'POD view and download': {
    ...all([O, A, M, D, N], ['pod.view']),
    [F]: ['pod.view.limited'],
    [R]: ['pod.view.own'],
    [C]: ['pod.view.own_customer'],
  },
  'Fuel and expenses': {
    ...all([O, A, F, N], ['expenses.view', 'expenses.manage']),
    [M]: ['expenses.view'],
    [R]: ['expenses.submit_own'],
  },
  'Reports and export': {
    ...all([O, A, M, F], ['reports.view', 'reports.view.operations', 'reports.export', 'reports.monitoring']),
    [D]: ['reports.view.operations'],
    [N]: ['reports.view', 'reports.export'],
  },
  'AI assistant': { ...all([O, A, M, D, F], ['ai.use']), [N]: ['ai.use.finance'] },
  'Audit log': all([O, A], ['audit.view']),
  'Organisation export and data-subject requests': { [O]: ['org.export', 'dsr.manage'], [A]: ['dsr.manage'] },
};

describe('permission matrix', () => {
  it('has the 8 organisation roles from doc 03 (OwenTech support is grant-based, not a role)', () => {
    expect(SYSTEM_ROLES.map((r) => r.key)).toEqual([...ROLE_KEYS]);
  });

  for (const key of ROLE_KEYS) {
    it(`${key} has exactly the permissions the matrix gives it`, () => {
      const expected = new Set<string>();
      for (const row of Object.values(MATRIX)) for (const p of row[key] ?? []) expected.add(p);
      const actual = SYSTEM_ROLES.find((r) => r.key === key)!.permissions;
      expect(new Set(actual)).toEqual(expected);
      expect(actual.length).toBe(new Set(actual).size);
    });
  }

  it('uses every defined permission somewhere, and nothing undefined', () => {
    const used = new Set(SYSTEM_ROLES.flatMap((r) => r.permissions));
    expect([...used].every((p) => (PERMISSIONS as readonly string[]).includes(p))).toBe(true);
    expect(PERMISSIONS.filter((p) => !used.has(p))).toEqual([]);
  });

  it('requires MFA for Owner and Admin only', () => {
    const mfa = SYSTEM_ROLES.filter((r) => requiresMfa(new Set(r.permissions))).map((r) => r.key);
    expect(mfa).toEqual(['owner', 'admin']);
  });
});
