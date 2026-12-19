// withTenant and the tenant context (ADR 0002 §4). Covers Review 02 §1.3 test 14 (pool leak) and the
// "no context reads zero rows" half of test 11, against a fixture table protected exactly like a
// real tenant table.
import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase, configureDatabase, getDatabase } from '@/server/data/db';
import { withTenant } from '@/server/data/tenant';
import { asRole } from '../helpers/db';

const A = crypto.randomUUID();
const B = crypto.randomUUID();
const T = 'iso_fixture.notes';

type Row = { organisation_id: string; body: string };
const rows = (r: { rows: unknown[] }) => r.rows as Row[];

beforeAll(async () => {
  await asRole('migrator', async (c) => {
    await c.query('create schema iso_fixture');
    await c.query(`create table ${T} (
      organisation_id uuid not null,
      id uuid not null default gen_random_uuid(),
      body text not null,
      primary key (organisation_id, id))`);
    await c.query(`alter table ${T} enable row level security`);
    await c.query(`alter table ${T} force row level security`);
    await c.query(`create policy tenant on ${T}
      using (organisation_id = app.current_org_id())
      with check (organisation_id = app.current_org_id())`);
    await c.query('grant usage on schema iso_fixture to app_rw, app_worker');
    await c.query(`grant select, insert, update, delete on ${T} to app_rw, app_worker`);
  });

  // One pooled connection, so every transaction below reuses the same backend.
  configureDatabase({ url: process.env.DATABASE_URL!, applicationName: 'test-isolation', max: 1 });
  for (const [org, body] of [
    [A, 'A1'],
    [A, 'A2'],
    [B, 'B1'],
  ] as const) {
    await withTenant({ orgId: org }, (tx) =>
      tx.execute(sql`insert into iso_fixture.notes (organisation_id, body) values (${org}, ${body})`),
    );
  }
});

afterAll(async () => {
  await closeDatabase();
  await asRole('migrator', (c) => c.query('drop schema iso_fixture cascade'));
});

const visible = (org: string) =>
  withTenant({ orgId: org }, async (tx) =>
    rows(await tx.execute(sql`select organisation_id, body from iso_fixture.notes order by body`)),
  );

describe('withTenant', () => {
  it('shows each organisation only its own rows', async () => {
    expect((await visible(A)).map((r) => r.body)).toEqual(['A1', 'A2']);
    expect((await visible(B)).map((r) => r.body)).toEqual(['B1']);
    expect(await visible(crypto.randomUUID())).toEqual([]);
  });

  it('does not leak context between interleaved transactions on one pooled connection', async () => {
    const pids = new Set<number>();
    const runs = Array.from({ length: 40 }, (_, i) => (i % 2 ? A : B)).map((org) =>
      withTenant({ orgId: org }, async (tx) => {
        const who = await tx.execute(
          sql`select pg_backend_pid() as pid, current_setting('app.org_id', true) as org`,
        );
        const r = who.rows[0] as { pid: number; org: string };
        pids.add(r.pid);
        // Yield so other callers queue up for the same connection in between.
        await new Promise((res) => setTimeout(res, 1));
        const seen = rows(await tx.execute(sql`select organisation_id, body from iso_fixture.notes`));
        return { org, setting: r.org, seen };
      }),
    );
    const results = await Promise.all(runs);
    expect(pids.size).toBe(1);
    for (const { org, setting, seen } of results) {
      expect(setting).toBe(org);
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.every((r) => r.organisation_id === org)).toBe(true);
    }
  });

  it('clears the context when the transaction ends, so the next query on the connection sees nothing', async () => {
    await visible(A);
    const after = await getDatabase().execute(
      sql`select current_setting('app.org_id', true) as org, (select count(*)::int from iso_fixture.notes) as n`,
    );
    expect(after.rows[0]).toEqual({ org: '', n: 0 });
  });

  it('clears the context and undoes writes when the work throws', async () => {
    await expect(
      withTenant({ orgId: A }, async (tx) => {
        await tx.execute(sql`insert into iso_fixture.notes (organisation_id, body) values (${A}, 'A3')`);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect((await visible(A)).map((r) => r.body)).toEqual(['A1', 'A2']);
    const after = await getDatabase().execute(sql`select count(*)::int as n from iso_fixture.notes`);
    expect(after.rows[0]).toEqual({ n: 0 });
  });

  it("rejects writing another organisation's rows", async () => {
    await expect(
      withTenant({ orgId: A }, (tx) =>
        tx.execute(sql`insert into iso_fixture.notes (organisation_id, body) values (${B}, 'planted')`),
      ),
    ).rejects.toMatchObject({ cause: { code: '42501' } });

    await expect(
      withTenant({ orgId: A }, (tx) =>
        tx.execute(sql`update iso_fixture.notes set organisation_id = ${B} where body = 'A1'`),
      ),
    ).rejects.toMatchObject({ cause: { code: '42501' } });

    // Updates and deletes aimed at B's rows from A simply find nothing.
    const changed = await withTenant({ orgId: A }, (tx) =>
      tx.execute(sql`delete from iso_fixture.notes where body = 'B1'`),
    );
    expect(changed.rowCount).toBe(0);
    expect((await visible(B)).map((r) => r.body)).toEqual(['B1']);
  });

  it('refuses a context that is not a UUID before touching the database', async () => {
    for (const orgId of ['', 'not-a-uuid', `${A}' or '1'='1`, `${A}; drop table x`]) {
      await expect(withTenant({ orgId }, async () => 'ran')).rejects.toThrow(/valid organisation ID/);
    }
    await expect(withTenant({ orgId: A, userId: 'nope' }, async () => 'ran')).rejects.toThrow(
      /valid organisation ID/,
    );
  });
});

describe('connections without tenant context', () => {
  for (const role of ['app', 'worker'] as const) {
    it(`${role === 'app' ? 'app_rw' : 'app_worker'} reads zero rows and cannot insert`, async () => {
      await asRole(role, async (c) => {
        expect((await c.query(`select count(*)::int as n from ${T}`)).rows[0]).toEqual({ n: 0 });
        await expect(
          c.query(`insert into ${T} (organisation_id, body) values ($1, 'x')`, [A]),
        ).rejects.toMatchObject({ code: '42501' });
      });
    });
  }

  it('a transaction-local context ends with its transaction on a plain connection too', async () => {
    await asRole('app', async (c) => {
      await c.query('begin');
      await c.query("select set_config('app.org_id', $1, true)", [A]);
      expect((await c.query(`select count(*)::int as n from ${T}`)).rows[0]).toEqual({ n: 2 });
      await c.query('commit');
      expect((await c.query(`select count(*)::int as n from ${T}`)).rows[0]).toEqual({ n: 0 });
    });
  });
});
