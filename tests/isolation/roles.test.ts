// The app roles must not be able to bypass row-level security or change the schema (ADR 0002 §3).
import { describe, expect, it } from 'vitest';
import { auditAppRoles } from '../../tools/db/rls-audit';
import { asRole } from '../helpers/db';

describe('database roles', () => {
  it('app_rw and app_worker cannot bypass row-level security or own objects', async () => {
    const problems = await asRole('admin', (c) =>
      auditAppRoles((sql) => c.query(sql), ['app_rw', 'app_worker']),
    );
    expect(problems).toEqual([]);
  });

  it('migrator owns the schema but is not a superuser and cannot bypass RLS', async () => {
    const row = await asRole('admin', async (c) => {
      const r = await c.query(
        `select rolsuper, rolbypassrls, (select nspowner::regrole::text from pg_namespace where nspname = 'public') as public_owner
         from pg_roles where rolname = 'migrator'`,
      );
      return r.rows[0];
    });
    expect(row).toEqual({ rolsuper: false, rolbypassrls: false, public_owner: 'migrator' });
  });

  for (const role of ['app', 'worker'] as const) {
    it(`${role === 'app' ? 'app_rw' : 'app_worker'} is refused schema changes`, async () => {
      await asRole(role, async (c) => {
        await expect(c.query('create table public.sneaky (id int)')).rejects.toMatchObject({ code: '42501' });
        await expect(c.query('create schema sneaky')).rejects.toMatchObject({ code: '42501' });
        await expect(c.query('set role migrator')).rejects.toMatchObject({ code: '42501' });
        await expect(c.query('create table pgboss.sneaky (id int)')).rejects.toMatchObject({ code: '42501' });
      });
    });
  }
});
