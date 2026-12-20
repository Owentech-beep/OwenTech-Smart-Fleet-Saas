// Helpers for M2 master-data tests.
import { roleTemplate, type RoleKey } from '@/server/auth/permissions';
import type { TenantContext } from '@/server/data';

/**
 * The same organisation and user, holding a system role's permissions. Sessions turn roles into
 * permissions the same way (tested in M1), so data functions can be tested per role without
 * inviting a member for each.
 */
export function as(ctx: TenantContext, role: RoleKey): TenantContext {
  return { ...ctx, permissions: new Set(roleTemplate(role).permissions) };
}

let n = 0;
/** Unique-enough text for names and registrations within one test run. */
export function tag(prefix = ''): string {
  n += 1;
  return `${prefix}${Date.now().toString(36).toUpperCase().slice(-4)}${n}`;
}
