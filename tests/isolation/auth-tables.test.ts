// Tenant isolation for the M1 tables: IDOR through data functions, and raw SQL as app_rw under
// each narrow context (ADR 0005). Another tenant's record must behave as if it doesn't exist.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  acceptInvitationAsSignedInUser,
  changeMemberRole,
  createInvitation,
  listAuditEvents,
  listMembers,
  listMyOrganisations,
  listPendingInvitations,
  removeMember,
  revokeInvitation,
} from '@/server/data';
import { sha256 } from '@/server/auth/crypto';
import { asRole } from '../helpers/db';
import { addMember, linkFrom, newOwner, roleId, stepUp, uniqueEmail, type TestOwner } from '../helpers/auth';

let a: TestOwner;
let b: TestOwner;
let bMemberId: string;
let bRoleId: string;
let bInviteId: string;
let bInviteToken: string;
let bDispatcherUserId: string;

beforeAll(async () => {
  a = await newOwner('Isolation A');
  b = await newOwner('Isolation B');
  await addMember(a, 'dispatcher', 'a-disp');
  const bd = await addMember(b, 'dispatcher', 'b-disp');
  const ctxB = await b.ctx();
  const bMember = (await listMembers(ctxB)).find((m) => m.email === bd.email)!;
  bMemberId = bMember.membershipId;
  bDispatcherUserId = bMember.userId;
  bRoleId = await roleId(ctxB, 'finance');
  const inv = await createInvitation(ctxB, { email: uniqueEmail('b-inv'), roleId: bRoleId });
  bInviteId = inv.id;
  bInviteToken = inv.path.split('.').pop()!;
  await stepUp(a.token, a.secret);
});

describe('IDOR through data functions: B’s IDs under A’s session return 404', () => {
  it('member, role and invitation IDs', async () => {
    const ctxA = await a.ctx();
    const aMember = (await listMembers(ctxA)).find((m) => !m.isYou)!;
    await expect(changeMemberRole(ctxA, bMemberId, await roleId(ctxA, 'finance'))).rejects.toMatchObject({
      status: 404,
    });
    await expect(changeMemberRole(ctxA, aMember.membershipId, bRoleId)).rejects.toMatchObject({
      status: 404,
    });
    await expect(removeMember(ctxA, bMemberId)).rejects.toMatchObject({ status: 404 });
    await expect(revokeInvitation(ctxA, bInviteId)).rejects.toMatchObject({ status: 404 });
    await expect(createInvitation(ctxA, { email: uniqueEmail('x'), roleId: bRoleId })).rejects.toMatchObject({
      status: 404,
    });
    await expect(removeMember(ctxA, 'not-a-uuid')).rejects.toMatchObject({ status: 404 });
  });

  it('lists show only A’s rows, and B is unchanged', async () => {
    const ctxA = await a.ctx();
    expect((await listMembers(ctxA)).every((m) => m.userId !== bDispatcherUserId)).toBe(true);
    expect((await listPendingInvitations(ctxA)).map((i) => i.id)).not.toContain(bInviteId);
    const audit = await listAuditEvents(ctxA, { limit: 200 });
    expect(audit.every((e) => e.targetId !== bInviteId && e.targetId !== bDispatcherUserId)).toBe(true);
    const ctxB = await b.ctx();
    expect((await listMembers(ctxB)).map((m) => m.membershipId)).toContain(bMemberId);
    expect((await listPendingInvitations(ctxB)).map((i) => i.id)).toContain(bInviteId);
  });

  it('"Choose a company" lists only the user’s own companies, each with their own role', async () => {
    // A fresh Owner (C) joins B as Finance: both companies, with the role held in each. A fresh
    // one, because accepting switches the session's company and later tests use A's session.
    const c = await newOwner('Isolation C');
    const ctxB = await b.ctx();
    const inv = await createInvitation(ctxB, { email: c.email, roleId: await roleId(ctxB, 'finance') });
    await acceptInvitationAsSignedInUser(c.token, linkFrom(inv.path));
    const mine = await listMyOrganisations(c.token);
    expect(mine.map((o) => [o.id, o.roleName]).sort()).toEqual(
      [
        [c.orgId, 'Owner'],
        [b.orgId, 'Finance'],
      ].sort(),
    );
    // A's Owner never sees B or C.
    expect((await listMyOrganisations(a.token)).map((o) => o.id)).toEqual([a.orgId]);
    // A bad token sees nothing.
    expect(await listMyOrganisations('x'.repeat(43))).toEqual([]);
  });
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw rows in a test
type Row = Record<string, any>;

/** Run SQL as app_rw inside one transaction with the given context settings, then roll back. */
async function asApp<T>(
  settings: Record<string, string>,
  fn: (q: (sql: string, p?: unknown[]) => Promise<Row[]>) => Promise<T>,
) {
  return asRole('app', async (c) => {
    await c.query('begin');
    try {
      for (const [k, v] of Object.entries(settings)) await c.query('select set_config($1, $2, true)', [k, v]);
      // Each statement in a savepoint, so an expected refusal doesn't abort the rest.
      return await fn(async (sql, p) => {
        await c.query('savepoint q');
        try {
          const rows = (await c.query(sql, p)).rows;
          await c.query('release savepoint q');
          return rows;
        } catch (e) {
          await c.query('rollback to savepoint q');
          throw e;
        }
      });
    } finally {
      await c.query('rollback');
    }
  });
}

const TABLES = [
  'organisations',
  'users',
  'user_credentials',
  'user_mfa',
  'sessions',
  'roles',
  'memberships',
  'invitations',
  'audit_events',
];

describe('raw SQL as app_rw', () => {
  it('sees nothing in any auth table with no context', async () => {
    await asApp({}, async (q) => {
      for (const t of TABLES) expect((await q(`select count(*)::int as n from ${t}`))[0]!.n, t).toBe(0);
    });
  });

  it('with A’s organisation context sees only A’s tenant rows and no secrets', async () => {
    await asApp({ 'app.org_id': a.orgId }, async (q) => {
      for (const t of ['roles', 'memberships', 'invitations', 'audit_events']) {
        const rows = await q(`select distinct organisation_id from ${t}`);
        expect(
          rows.map((r) => r.organisation_id),
          t,
        ).toEqual([a.orgId]);
      }
      expect((await q('select id from organisations')).map((r) => r.id)).toEqual([a.orgId]);
      const users = await q('select id from users');
      expect(users.map((u) => u.id)).not.toContain(bDispatcherUserId);
      expect(users).toHaveLength(2);
      for (const t of ['user_credentials', 'user_mfa', 'sessions']) {
        expect((await q(`select count(*)::int as n from ${t}`))[0]!.n, t).toBe(0);
      }
    });
  });

  it('can’t write into B while in A', async () => {
    await asApp({ 'app.org_id': a.orgId }, async (q) => {
      await expect(
        q(`insert into roles (organisation_id, key, name, permissions) values ($1, 'x', 'X', '{}')`, [
          b.orgId,
        ]),
      ).rejects.toMatchObject({ code: '42501' });
      expect(
        await q(`update memberships set status = 'removed' where organisation_id = $1 returning id`, [
          b.orgId,
        ]),
      ).toEqual([]);
      expect(
        await q(`update organisations set name = 'Hacked' where id = $1 returning id`, [b.orgId]),
      ).toEqual([]);
      await expect(q(`update roles set organisation_id = $1 returning id`, [b.orgId])).rejects.toMatchObject({
        code: '42501',
      });
    });
  });

  it('the own-memberships policy is read-only and shows only the user’s own rows', async () => {
    const [{ id: userA }] = await asRole(
      'admin',
      async (c) => (await c.query('select id from users where email = $1', [a.email])).rows,
    );
    await asApp({ 'app.user_id': userA }, async (q) => {
      const rows = await q('select organisation_id, user_id from memberships');
      expect(rows).toEqual([{ organisation_id: a.orgId, user_id: userA }]);
      expect(await q(`update memberships set status = 'removed' returning id`)).toEqual([]);
      const [{ id: bFinance }] = await asRole(
        'admin',
        async (c) =>
          (await c.query(`select id from roles where organisation_id = $1 and key = 'owner'`, [b.orgId]))
            .rows,
      );
      await expect(
        q('insert into memberships (organisation_id, user_id, role_id) values ($1, $2, $3)', [
          b.orgId,
          userA,
          bFinance,
        ]),
      ).rejects.toMatchObject({ code: '42501' });
      // The user's organisations are readable for the switcher, but can't be changed.
      expect((await q('select id from organisations')).map((r) => r.id)).toEqual([a.orgId]);
      expect(await q(`update organisations set name = 'Hacked' returning id`)).toEqual([]);
    });
  });

  it('the sign-in context reads only that user’s public row, never secrets', async () => {
    await asApp({ 'app.login_email': a.email }, async (q) => {
      const users = await q('select email from users');
      expect(users).toEqual([{ email: a.email }]);
      expect(await q(`update users set name = 'x' returning id`)).toEqual([]);
      for (const t of ['user_credentials', 'user_mfa', 'sessions', 'memberships', 'organisations']) {
        expect((await q(`select count(*)::int as n from ${t}`))[0]!.n, t).toBe(0);
      }
    });
  });

  it('a session-hash context sees only that one session', async () => {
    await asApp({ 'app.session_hash': sha256(a.token) }, async (q) => {
      const rows = await q('select token_hash from sessions');
      expect(rows).toEqual([{ token_hash: sha256(a.token) }]);
      expect((await q('select count(*)::int as n from users'))[0]!.n).toBe(0);
    });
  });

  it('an invitation-link context sees only that invitation, even inside its organisation', async () => {
    await asApp({ 'app.org_id': b.orgId, 'app.invite_hash': sha256(bInviteToken) }, async (q) => {
      const rows = await q('select id from invitations');
      expect(rows.map((r) => r.id)).toEqual([bInviteId]);
    });
    await asApp({ 'app.org_id': a.orgId, 'app.invite_hash': sha256(bInviteToken) }, async (q) => {
      expect(await q('select id from invitations')).toEqual([]);
    });
  });
});
