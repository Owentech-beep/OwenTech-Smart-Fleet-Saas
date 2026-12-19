// M1 acceptance criteria, through the real data layer on a real Postgres, connected as app_rw.
import { describe, expect, it } from 'vitest';
import { tenantContextFrom } from '@/server/auth/context';
import { roleTemplate } from '@/server/auth/permissions';
import {
  SIGN_IN_FAILED,
  acceptInvitationAsSignedInUser,
  acceptInvitationWithNewAccount,
  beginMfaEnrolment,
  changeMemberRole,
  changePassword,
  createInvitation,
  getOrganisation,
  listAuditEvents,
  listMembers,
  listMySessions,
  listPendingInvitations,
  readInvitation,
  readSession,
  removeMember,
  revokeInvitation,
  signIn,
  signOut,
  signOutOtherSessions,
  signUp,
  switchOrganisation,
  updateOrganisation,
  verifyMfa,
} from '@/server/data';
import { asRole } from '../helpers/db';
import {
  PASSWORD,
  addMember,
  advance,
  codeFor,
  context,
  enrol,
  linkFrom,
  newOwner,
  roleId,
  stepUp,
  uniqueEmail,
} from '../helpers/auth';

describe('sign-up (criterion 1)', () => {
  it('creates the organisation, 14-day trial, 8 system roles, Owner membership and an audit event', async () => {
    const owner = await newOwner('Mthatha Freight');
    const ctx = await owner.ctx();
    const org = await getOrganisation(ctx);
    expect(org.name).toBe('Mthatha Freight');
    expect(org.timezone).toBe('Africa/Johannesburg');
    expect(org.status).toBe('trial');
    const days = (org.trialEndsAt.getTime() - org.createdAt.getTime()) / 86_400_000;
    expect(days).toBeCloseTo(14, 5);

    const members = await listMembers(ctx);
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({ roleKey: 'owner', email: owner.email, isYou: true });

    const roles = await asRole('admin', (c) =>
      c.query('select key from roles where organisation_id = $1 order by key', [owner.orgId]),
    );
    expect(roles.rows.map((r) => r.key)).toEqual([
      'admin',
      'customer_viewer',
      'dispatcher',
      'driver',
      'finance',
      'fleet_manager',
      'operations_manager',
      'owner',
    ]);
    const audit = await listAuditEvents(ctx);
    expect(audit.map((a) => a.action)).toContain('organisation.created');
  });

  it('refuses a second account with the same email, and weak passwords', async () => {
    const email = uniqueEmail('dup');
    await signUp({ name: 'A', email, password: PASSWORD, organisationName: 'First Co' });
    await expect(
      signUp({ name: 'B', email: email.toUpperCase(), password: PASSWORD, organisationName: 'Second Co' }),
    ).rejects.toMatchObject({ code: 'email_taken' });
    await expect(
      signUp({ name: 'C', email: uniqueEmail('weak'), password: 'short', organisationName: 'Weak Co' }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('MFA (criterion 6)', () => {
  it('keeps a new Owner on enrolment until done, then requires a code at each sign-in', async () => {
    const email = uniqueEmail('mfa');
    const { token } = await signUp({ name: 'M', email, password: PASSWORD, organisationName: 'MFA Co' });
    expect((await readSession(token))!.stage).toBe('mfa_setup');
    expect(tenantContextFrom(await readSession(token))).toBeNull();

    const secret = await enrol(token);
    expect((await readSession(token))!.stage).toBe('ok');

    const again = await signIn(email, PASSWORD);
    if (!again.ok) throw new Error('sign-in failed');
    expect((await readSession(again.token))!.stage).toBe('mfa_code');
    expect(tenantContextFrom(await readSession(again.token))).toBeNull();
    expect((await verifyMfa(again.token, '000000')).ok).toBe(false);
    expect((await verifyMfa(again.token, codeFor(secret))).ok).toBe(true);
    expect((await readSession(again.token))!.stage).toBe('ok');
  });

  it('refuses a code twice, and accepts each recovery code once', async () => {
    const email = uniqueEmail('rec');
    const { token } = await signUp({ name: 'R', email, password: PASSWORD, organisationName: 'Recovery Co' });
    const { secret } = await beginMfaEnrolment(token);
    const { confirmMfaEnrolment } = await import('@/server/data');
    const first = codeFor(secret);
    const codes = await confirmMfaEnrolment(token, first);
    expect(codes).toHaveLength(10);
    expect((await verifyMfa(token, first)).ok).toBe(false);

    const r1 = await verifyMfa(token, codes[0]!);
    expect(r1).toMatchObject({ ok: true, usedRecoveryCode: true, recoveryCodesLeft: 9 });
    expect((await verifyMfa(token, codes[0]!)).ok).toBe(false);
  });

  it('does not let a Dispatcher skip MFA but does not force it on them either', async () => {
    const owner = await newOwner();
    const d = await addMember(owner, 'dispatcher');
    expect((await readSession(d.token))!.stage).toBe('ok');
  });
});

describe('a password alone is not enough', () => {
  it('before the authenticator code, the session can’t change the account or join a company', async () => {
    const owner = await newOwner();
    const half = await signIn(owner.email, PASSWORD);
    if (!half.ok) throw new Error();
    expect((await readSession(half.token))!.stage).toBe('mfa_code');

    await expect(changePassword(half.token, PASSWORD, 'attacker passphrase!')).rejects.toThrow(
      /session has ended/,
    );
    expect(await signOutOtherSessions(half.token)).toBe(0);
    expect(await listMySessions(half.token)).toEqual([]);
    expect(await switchOrganisation(half.token, owner.orgId)).toBe(false);
    const other = await newOwner();
    const ctx = await other.ctx();
    const inv = await createInvitation(ctx, { email: owner.email, roleId: await roleId(ctx, 'admin') });
    await expect(acceptInvitationAsSignedInUser(half.token, linkFrom(inv.path))).rejects.toThrow(
      /session has ended/,
    );

    // The real owner is unaffected.
    expect(await readSession(owner.token)).not.toBeNull();
    expect((await signIn(owner.email, PASSWORD)).ok).toBe(true);
  });

  it('password lockout doesn’t sign the owner out, but guessing authenticator codes does', async () => {
    const owner = await newOwner();
    for (let i = 0; i < 5; i++) await signIn(owner.email, 'wrong password!!');
    expect(await readSession(owner.token)).not.toBeNull();

    advance(15 * 60 * 1000 + 1000);
    const half = await signIn(owner.email, PASSWORD);
    if (!half.ok) throw new Error();
    for (let i = 0; i < 4; i++) expect((await verifyMfa(half.token, '000000')).ok).toBe(false);
    expect(await verifyMfa(half.token, '000000')).toMatchObject({ ok: false, message: /locked/ });
    expect(await readSession(half.token)).toBeNull();
    expect(await readSession(owner.token)).toBeNull();
  });
});

describe('sign-in and lockout (criterion 8)', () => {
  it('gives the same answer for an unknown email, a wrong password and a locked account', async () => {
    const email = uniqueEmail('lock');
    await signUp({ name: 'L', email, password: PASSWORD, organisationName: 'Lock Co' });

    const unknown = await signIn(uniqueEmail('nobody'), PASSWORD);
    expect(unknown).toEqual({ ok: false, message: SIGN_IN_FAILED });

    for (let i = 0; i < 5; i++)
      expect(await signIn(email, 'wrong password!!')).toEqual({ ok: false, message: SIGN_IN_FAILED });
    // Locked now: even the right password gets the same answer.
    expect(await signIn(email, PASSWORD)).toEqual({ ok: false, message: SIGN_IN_FAILED });

    advance(15 * 60 * 1000 + 1000);
    const later = await signIn(email, PASSWORD);
    expect(later.ok).toBe(true);
  });

  it('signs in case-insensitively and audits it', async () => {
    const owner = await newOwner();
    const r = await signIn(owner.email.toUpperCase(), PASSWORD);
    expect(r.ok).toBe(true);
    const audit = await listAuditEvents(await owner.ctx());
    expect(audit.map((a) => a.action)).toContain('auth.signed_in');
  });
});

describe('sessions', () => {
  it('ends after 8 hours idle and after sign-out', async () => {
    const owner = await newOwner();
    const r = await signIn(owner.email, PASSWORD);
    if (!r.ok) throw new Error();
    expect(await readSession(r.token)).not.toBeNull();
    advance(8 * 60 * 60 * 1000 + 1000);
    expect(await readSession(r.token)).toBeNull();

    const r2 = await signIn(owner.email, PASSWORD);
    if (!r2.ok) throw new Error();
    await signOut(r2.token);
    expect(await readSession(r2.token)).toBeNull();
  });

  it('ends after 7 days even when active', async () => {
    const owner = await newOwner();
    for (let h = 0; h < 7 * 24; h += 6) {
      advance(6 * 60 * 60 * 1000);
      if (h + 6 < 7 * 24) expect(await readSession(owner.token)).not.toBeNull();
    }
    expect(await readSession(owner.token)).toBeNull();
  });

  it('lists own sessions, signs out the others, and a password change ends the others', async () => {
    const owner = await newOwner();
    const other = await signIn(owner.email, PASSWORD);
    if (!other.ok) throw new Error();
    const list = await listMySessions(owner.token);
    expect(list.length).toBe(2);
    expect(list.filter((s) => s.current)).toHaveLength(1);
    expect(await signOutOtherSessions(owner.token)).toBe(1);
    expect(await readSession(other.token)).toBeNull();

    const third = await signIn(owner.email, PASSWORD);
    if (!third.ok) throw new Error();
    await expect(changePassword(owner.token, 'not my password', 'another good passphrase')).rejects.toThrow(
      /current password/,
    );
    await changePassword(owner.token, PASSWORD, 'another good passphrase');
    expect(await readSession(third.token)).toBeNull();
    expect(await readSession(owner.token)).not.toBeNull();
    expect((await signIn(owner.email, 'another good passphrase')).ok).toBe(true);
  });

  it('rejects malformed and unknown tokens', async () => {
    expect(await readSession('')).toBeNull();
    expect(await readSession('x'.repeat(43))).toBeNull();
    expect(await readSession("'; drop table users; --".padEnd(43, 'a'))).toBeNull();
  });
});

describe('invitations (criterion 2)', () => {
  it('gives the invited person exactly the Dispatcher permissions', async () => {
    const owner = await newOwner();
    const d = await addMember(owner, 'dispatcher');
    const state = await readSession(d.token);
    expect(state!.role!.key).toBe('dispatcher');
    expect(new Set(state!.permissions)).toEqual(new Set(roleTemplate('dispatcher').permissions));
  });

  it('refuses expired, revoked and used links, and a link for someone else’s email', async () => {
    const owner = await newOwner();
    const ctx = await owner.ctx();
    const dispatcher = await roleId(ctx, 'dispatcher');

    const used = await createInvitation(ctx, { email: uniqueEmail('used'), roleId: dispatcher });
    await acceptInvitationWithNewAccount(linkFrom(used.path), { name: 'U', password: PASSWORD });
    await expect(
      acceptInvitationWithNewAccount(linkFrom(used.path), { name: 'U2', password: PASSWORD }),
    ).rejects.toMatchObject({ code: 'invitation_used' });
    expect((await readInvitation(linkFrom(used.path)))!.status).toBe('used');

    const revoked = await createInvitation(ctx, { email: uniqueEmail('rev'), roleId: dispatcher });
    await revokeInvitation(ctx, revoked.id);
    await expect(
      acceptInvitationWithNewAccount(linkFrom(revoked.path), { name: 'R', password: PASSWORD }),
    ).rejects.toMatchObject({ code: 'invitation_revoked' });

    // Someone else, signed in, can't take an invitation addressed to another email.
    const owner2 = await newOwner();
    const ctx2 = await owner2.ctx();
    const forOther = await createInvitation(ctx2, {
      email: uniqueEmail('target'),
      roleId: await roleId(ctx2, 'finance'),
    });
    await expect(acceptInvitationAsSignedInUser(owner.token, linkFrom(forOther.path))).rejects.toMatchObject({
      code: 'invitation_wrong_email',
    });
    expect((await listPendingInvitations(ctx2)).map((i) => i.id)).toContain(forOther.id);
    const expiring = await createInvitation(await owner.ctx(), {
      email: uniqueEmail('exp'),
      roleId: dispatcher,
    });
    advance(7 * 24 * 60 * 60 * 1000 + 1000);
    await expect(
      acceptInvitationWithNewAccount(linkFrom(expiring.path), { name: 'E', password: PASSWORD }),
    ).rejects.toMatchObject({ code: 'invitation_expired' });
  });

  it('lets someone who already has an account join a second company', async () => {
    const a = await newOwner('Company A');
    const b = await newOwner('Company B');
    const ctxB = await b.ctx();
    const inv = await createInvitation(ctxB, {
      email: a.email,
      roleId: await roleId(ctxB, 'operations_manager'),
    });
    expect((await readInvitation(linkFrom(inv.path)))!.hasAccount).toBe(true);
    await expect(
      acceptInvitationWithNewAccount(linkFrom(inv.path), { name: 'X', password: PASSWORD }),
    ).rejects.toMatchObject({ code: 'email_taken' });
    await acceptInvitationAsSignedInUser(a.token, linkFrom(inv.path));
    const state = await readSession(a.token);
    expect(state!.org!.id).toBe(b.orgId);
    expect(state!.organisations.map((o) => o.name).sort()).toEqual(['Company A', 'Company B']);
  });

  it('rejects garbage and forged links without revealing anything', async () => {
    const owner = await newOwner();
    expect(await readInvitation('nonsense')).toBeNull();
    expect(await readInvitation(`${owner.orgId}.${'A'.repeat(43)}`)).toBeNull();
  });

  it('does not invite Customer viewers yet, or someone who is already a member', async () => {
    const owner = await newOwner();
    const ctx = await owner.ctx();
    await expect(
      createInvitation(ctx, { email: uniqueEmail('cv'), roleId: await roleId(ctx, 'customer_viewer') }),
    ).rejects.toMatchObject({ code: 'role_unavailable' });
    await expect(
      createInvitation(ctx, { email: owner.email, roleId: await roleId(ctx, 'admin') }),
    ).rejects.toMatchObject({
      code: 'already_member',
    });
  });
});

describe('permissions (criteria 3 and 10)', () => {
  it('refuses a Driver every settings, members and audit action with 403', async () => {
    const owner = await newOwner();
    const driver = await addMember(owner, 'driver');
    const ctx = await context(driver.token);
    await expect(getOrganisation(ctx)).rejects.toMatchObject({ status: 403 });
    await expect(updateOrganisation(ctx, { name: 'Hacked', timezone: 'UTC' })).rejects.toMatchObject({
      status: 403,
    });
    await expect(listMembers(ctx)).rejects.toMatchObject({ status: 403 });
    await expect(listAuditEvents(ctx)).rejects.toMatchObject({ status: 403 });
    await expect(
      createInvitation(ctx, { email: uniqueEmail('x'), roleId: owner.orgId }),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect((await getOrganisation(await owner.ctx())).name).toBe('Test Haulage');
  });

  it('stops an Admin granting, changing or removing the Owner role', async () => {
    const owner = await newOwner();
    const admin = await addMember(owner, 'admin');
    const adminSecret = await enrol(admin.token);
    await stepUp(admin.token, adminSecret);
    const ctx = await context(admin.token);
    const members = await listMembers(ctx);
    const ownerMember = members.find((m) => m.roleKey === 'owner')!;
    const ownerRole = await roleId(ctx, 'owner');
    const dispatcher = await roleId(ctx, 'dispatcher');

    await expect(createInvitation(ctx, { email: uniqueEmail('o'), roleId: ownerRole })).rejects.toMatchObject(
      {
        code: 'role_unavailable',
      },
    );
    await expect(changeMemberRole(ctx, ownerMember.membershipId, dispatcher)).rejects.toMatchObject({
      status: 403,
    });
    await expect(removeMember(ctx, ownerMember.membershipId)).rejects.toMatchObject({ status: 403 });

    const d = await addMember(owner, 'dispatcher');
    const dMember = (await listMembers(ctx)).find((m) => m.email === d.email)!;
    await expect(
      changeMemberRole(await context(admin.token), dMember.membershipId, ownerRole),
    ).rejects.toMatchObject({
      code: 'role_unavailable',
    });
  });
});

describe('Owner rules and step-up (criteria 5 and 7)', () => {
  it('refuses to remove or demote the last Owner', async () => {
    const owner = await newOwner();
    await stepUp(owner.token, owner.secret);
    const ctx = await owner.ctx();
    const me = (await listMembers(ctx))[0]!;
    await expect(changeMemberRole(ctx, me.membershipId, await roleId(ctx, 'admin'))).rejects.toMatchObject({
      code: 'last_owner',
    });
    await expect(removeMember(ctx, me.membershipId)).rejects.toMatchObject({ code: 'last_owner' });
  });

  it('lets one of two Owners step down, then refuses the other', async () => {
    const owner = await newOwner();
    const second = await addMember(owner, 'owner', 'owner2');
    const secret2 = await enrol(second.token);
    await stepUp(owner.token, owner.secret);
    const ctx = await owner.ctx();
    const me = (await listMembers(ctx)).find((m) => m.isYou)!;
    await changeMemberRole(ctx, me.membershipId, await roleId(ctx, 'admin'));

    await stepUp(second.token, secret2);
    const ctx2 = await context(second.token);
    const them = (await listMembers(ctx2)).find((m) => m.isYou)!;
    await expect(removeMember(ctx2, them.membershipId)).rejects.toMatchObject({ code: 'last_owner' });
  });

  it('asks for a fresh code after 15 minutes', async () => {
    const owner = await newOwner();
    const ctx = await owner.ctx();
    advance(16 * 60 * 1000);
    const stale = await owner.ctx();
    expect(stale.mfaVerifiedAt).toEqual(ctx.mfaVerifiedAt);
    await expect(
      createInvitation(stale, { email: uniqueEmail('late'), roleId: await roleId(stale, 'dispatcher') }),
    ).rejects.toMatchObject({ code: 'step_up_required' });
    await stepUp(owner.token, owner.secret);
    const fresh = await owner.ctx();
    await expect(
      createInvitation(fresh, { email: uniqueEmail('late'), roleId: await roleId(fresh, 'dispatcher') }),
    ).resolves.toMatchObject({ path: expect.stringMatching(/^\/invite\//) });
  });
});

describe('switching and removal (criteria 4 and 11)', () => {
  it('scopes every query to the organisation switched to', async () => {
    const a = await newOwner('Alpha Haulage');
    const b = await newOwner('Bravo Haulage');
    const ctxB = await b.ctx();
    const inv = await createInvitation(ctxB, { email: a.email, roleId: await roleId(ctxB, 'admin') });
    await acceptInvitationAsSignedInUser(a.token, linkFrom(inv.path));

    expect(await switchOrganisation(a.token, a.orgId)).toBe(true);
    await stepUp(a.token, a.secret);
    const inA = await a.ctx();
    expect((await getOrganisation(inA)).name).toBe('Alpha Haulage');
    expect((await listMembers(inA)).map((m) => m.email)).toEqual([a.email]);

    expect(await switchOrganisation(a.token, b.orgId)).toBe(true);
    const inB = await a.ctx();
    expect(inB.orgId).toBe(b.orgId);
    expect((await getOrganisation(inB)).name).toBe('Bravo Haulage');
    const membersB = await listMembers(inB);
    expect(membersB).toHaveLength(2);
    expect(membersB.every((m) => m.email !== a.email || m.roleKey === 'admin')).toBe(true);

    // Can't switch into an organisation you don't belong to.
    const c = await newOwner('Charlie Haulage');
    expect(await switchOrganisation(a.token, c.orgId)).toBe(false);
    expect((await a.ctx()).orgId).toBe(b.orgId);
  });

  it('ends a removed member’s access to the organisation on their next request', async () => {
    const owner = await newOwner();
    const d = await addMember(owner, 'dispatcher');
    expect((await readSession(d.token))!.org).not.toBeNull();
    await stepUp(owner.token, owner.secret);
    const ctx = await owner.ctx();
    const member = (await listMembers(ctx)).find((m) => m.email === d.email)!;
    await removeMember(ctx, member.membershipId);
    const after = await readSession(d.token);
    expect(after!.org).toBeNull();
    expect(after!.permissions).toEqual([]);
    expect(tenantContextFrom(after)).toBeNull();
    expect((await listMembers(ctx)).map((m) => m.email)).not.toContain(d.email);
    // Signing in again doesn't bring it back either.
    const again = await signIn(d.email, PASSWORD);
    if (!again.ok) throw new Error();
    expect((await readSession(again.token))!.org).toBeNull();
  });
});

describe('audit log (criterion 9)', () => {
  it('records changes with before and after, and app_rw can’t edit or delete it', async () => {
    const owner = await newOwner();
    const ctx = await owner.ctx();
    await updateOrganisation(ctx, { name: 'Renamed Haulage', timezone: 'Africa/Johannesburg' });
    const [latest] = await listAuditEvents(ctx, { limit: 1 });
    expect(latest).toMatchObject({ action: 'organisation.updated', actorName: 'Olwethu Owner' });
    expect(latest!.details).toMatchObject({
      before: { name: 'Test Haulage' },
      after: { name: 'Renamed Haulage' },
    });

    await asRole('app', async (c) => {
      await c.query('begin');
      await c.query("select set_config('app.org_id', $1, true)", [owner.orgId]);
      await expect(c.query("update audit_events set action = 'x'")).rejects.toMatchObject({ code: '42501' });
      await c.query('rollback');
      await c.query('begin');
      await c.query("select set_config('app.org_id', $1, true)", [owner.orgId]);
      await expect(c.query('delete from audit_events')).rejects.toMatchObject({ code: '42501' });
      await c.query('rollback');
    });
    // The trigger stops even the schema owner.
    await asRole('migrator', async (c) => {
      await expect(
        c.query('delete from audit_events where organisation_id = $1', [owner.orgId]),
      ).rejects.toThrow(/append-only/);
    });
  });
});
