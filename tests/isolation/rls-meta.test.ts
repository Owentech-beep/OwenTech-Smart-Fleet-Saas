// Review 02 §1.3 test 13: the build fails if any table with organisation_id lacks forced RLS and a
// tenant policy.
import { describe, expect, it } from 'vitest';
import { auditRls } from '../../tools/db/rls-audit';
import { asRole, inRolledBackTransaction } from '../helpers/db';

describe('RLS meta-test', () => {
  it('finds no tenant table without forced row-level security in the migrated schema', async () => {
    const problems = await asRole('migrator', (c) => auditRls((sql) => c.query(sql)));
    expect(problems).toEqual([]);
  });

  // The fixtures live in a transaction that is rolled back, so no other test ever sees them.
  it('catches each way a tenant table can be left unprotected', async () => {
    const problems = await inRolledBackTransaction('migrator', async (c) => {
      const tenantTable = (name: string) =>
        c.query(`create table meta_fixture.${name} (organisation_id uuid not null, id uuid primary key)`);
      const predicate = 'organisation_id = app.current_org_id()';
      await c.query('create schema meta_fixture');

      await tenantTable('no_rls');

      await tenantTable('not_forced');
      await c.query('alter table meta_fixture.not_forced enable row level security');
      await c.query(`create policy tenant on meta_fixture.not_forced using (${predicate})`);

      await tenantTable('no_policy');
      await c.query('alter table meta_fixture.no_policy enable row level security');
      await c.query('alter table meta_fixture.no_policy force row level security');

      await tenantTable('open_policy');
      await c.query('alter table meta_fixture.open_policy enable row level security');
      await c.query('alter table meta_fixture.open_policy force row level security');
      await c.query(`create policy tenant on meta_fixture.open_policy using (${predicate})`);
      await c.query('create policy everyone on meta_fixture.open_policy for select using (true)');

      await tenantTable('loose_check');
      await c.query('alter table meta_fixture.loose_check enable row level security');
      await c.query('alter table meta_fixture.loose_check force row level security');
      await c.query(
        `create policy tenant on meta_fixture.loose_check using (${predicate}) with check (true)`,
      );

      await tenantTable('insert_unchecked');
      await c.query('alter table meta_fixture.insert_unchecked enable row level security');
      await c.query('alter table meta_fixture.insert_unchecked force row level security');
      await c.query(`create policy tenant on meta_fixture.insert_unchecked for select using (${predicate})`);
      await c.query('create policy add on meta_fixture.insert_unchecked for insert with check (true)');

      // Containing the predicate is not enough: OR and CASE can switch it off.
      await tenantTable('or_bypass');
      await c.query('alter table meta_fixture.or_bypass enable row level security');
      await c.query('alter table meta_fixture.or_bypass force row level security');
      await c.query(`create policy tenant on meta_fixture.or_bypass using (${predicate} or true)`);

      await tenantTable('case_bypass');
      await c.query('alter table meta_fixture.case_bypass enable row level security');
      await c.query('alter table meta_fixture.case_bypass force row level security');
      await c.query(
        `create policy tenant on meta_fixture.case_bypass using (case when id is null then ${predicate} else true end)`,
      );

      // Extra AND conditions only narrow access, so they are fine.
      await tenantTable('narrowed');
      await c.query('alter table meta_fixture.narrowed enable row level security');
      await c.query('alter table meta_fixture.narrowed force row level security');
      await c.query(
        `create policy tenant on meta_fixture.narrowed using (id is not null and ${predicate} and (id::text <> 'x' or id is null))`,
      );

      await tenantTable('correct');
      await c.query('alter table meta_fixture.correct enable row level security');
      await c.query('alter table meta_fixture.correct force row level security');
      await c.query(
        `create policy tenant on meta_fixture.correct using (${predicate}) with check (${predicate})`,
      );

      // A restrictive policy narrows access further, so it never weakens isolation.
      await tenantTable('restricted');
      await c.query('alter table meta_fixture.restricted enable row level security');
      await c.query('alter table meta_fixture.restricted force row level security');
      await c.query(`create policy tenant on meta_fixture.restricted using (${predicate})`);
      await c.query('create policy narrow on meta_fixture.restricted as restrictive using (id is not null)');

      // A table without organisation_id is not a tenant table.
      await c.query('create table meta_fixture.lookup (code text primary key)');

      const all = await auditRls((sql) => c.query(sql));
      return all.filter((p) => p.table.startsWith('meta_fixture.'));
    });

    const byTable = (t: string) =>
      problems.filter((p) => p.table === `meta_fixture.${t}`).map((p) => p.problem);
    expect(byTable('no_rls')).toEqual([
      'row level security is not enabled',
      'row level security is not forced',
      'has no policy',
    ]);
    expect(byTable('not_forced')).toEqual(['row level security is not forced']);
    expect(byTable('no_policy')).toEqual(['has no policy']);
    expect(byTable('open_policy')).toEqual(['policy "everyone" USING does not check organisation_id']);
    expect(byTable('loose_check')).toEqual(['policy "tenant" WITH CHECK does not check organisation_id']);
    expect(byTable('insert_unchecked')).toEqual(['policy "add" WITH CHECK does not check organisation_id']);
    expect(byTable('or_bypass')).toEqual(['policy "tenant" USING does not check organisation_id']);
    expect(byTable('case_bypass')).toEqual(['policy "tenant" USING does not check organisation_id']);
    expect(byTable('narrowed')).toEqual([]);
    expect(byTable('correct')).toEqual([]);
    expect(byTable('restricted')).toEqual([]);
    expect(byTable('lookup')).toEqual([]);
  });
});
