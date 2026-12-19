// Members, roles, invitations, organisation settings and the audit log, all inside one tenant.
import 'server-only';
import crypto from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { hashPassword, passwordProblem, randomToken, sha256 } from '../auth/crypto';
import { UNAVAILABLE_ROLES, type RoleKey } from '../auth/permissions';
import { ConflictError, NotFoundError, ValidationError } from '../errors';
import { createSessionRow, insertUser, validateEmail, validateName } from './auth';
import type { Tx } from './db';
import { INVITATION_TTL_MS, clock, openVerifiedSession, recordAudit, type RequestMeta } from './internal';
import * as s from './schema';
import {
  assertCan,
  assertRecentMfa,
  setContext,
  withContext,
  withTenant,
  type TenantContext,
} from './tenant';

const Uuid = z.uuid();
function idOrNotFound(id: string, what: string): string {
  if (!Uuid.safeParse(id).success) throw new NotFoundError(what);
  return id;
}

// ---- Organisation settings ------------------------------------------------------------------

export interface OrganisationSettings {
  id: string;
  name: string;
  timezone: string;
  status: string;
  trialEndsAt: Date;
  createdAt: Date;
}

export async function getOrganisation(ctx: TenantContext): Promise<OrganisationSettings> {
  assertCan(ctx, 'org.settings.view');
  return withTenant(ctx, async (tx) => {
    const [org] = await tx
      .select({
        id: s.organisations.id,
        name: s.organisations.name,
        timezone: s.organisations.timezone,
        status: s.organisations.status,
        trialEndsAt: s.organisations.trialEndsAt,
        createdAt: s.organisations.createdAt,
      })
      .from(s.organisations)
      .where(eq(s.organisations.id, ctx.orgId));
    if (!org) throw new NotFoundError('organisation');
    return org;
  });
}

export async function updateOrganisation(
  ctx: TenantContext,
  input: { name: string; timezone: string },
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'org.settings.update');
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 120)
    throw new ValidationError('Enter the company name (2 to 120 characters).');
  if (!Intl.supportedValuesOf('timeZone').includes(input.timezone))
    throw new ValidationError('Choose a time zone from the list.');
  await withTenant(ctx, async (tx) => {
    const [before] = await tx
      .select({ name: s.organisations.name, timezone: s.organisations.timezone })
      .from(s.organisations)
      .where(eq(s.organisations.id, ctx.orgId));
    if (!before) throw new NotFoundError('organisation');
    await tx
      .update(s.organisations)
      .set({ name, timezone: input.timezone })
      .where(eq(s.organisations.id, ctx.orgId));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'organisation.updated',
      targetType: 'organisation',
      targetId: ctx.orgId,
      details: { before, after: { name, timezone: input.timezone } },
      ip: meta.ip,
    });
  });
}

// ---- Roles ----------------------------------------------------------------------------------

export interface RoleOption {
  id: string;
  key: string;
  name: string;
  /** Why it can't be chosen by this user right now, if it can't. */
  unavailable: string | null;
}

/** The roles this user may see, with the ones they may not grant marked and explained. */
export async function listAssignableRoles(ctx: TenantContext): Promise<RoleOption[]> {
  assertCan(ctx, 'users.view');
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({ id: s.roles.id, key: s.roles.key, name: s.roles.name })
      .from(s.roles)
      .orderBy(s.roles.createdAt, s.roles.key);
    return rows.map((r) => ({ ...r, unavailable: roleUnavailable(ctx, r.key) }));
  });
}

function roleUnavailable(ctx: TenantContext, key: string): string | null {
  const later = UNAVAILABLE_ROLES[key as RoleKey];
  if (later) return later;
  if (key === 'owner' && !ctx.permissions?.has('owner.manage'))
    return 'Only an Owner can make someone an Owner.';
  return null;
}

async function roleById(tx: Tx, orgId: string, roleId: string) {
  const [role] = await tx
    .select({ id: s.roles.id, key: s.roles.key, name: s.roles.name })
    .from(s.roles)
    .where(and(eq(s.roles.organisationId, orgId), eq(s.roles.id, roleId)));
  return role ?? null;
}

// ---- Members --------------------------------------------------------------------------------

export interface Member {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  joinedAt: Date;
  isYou: boolean;
}

export async function listMembers(ctx: TenantContext): Promise<Member[]> {
  assertCan(ctx, 'users.view');
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({
        membershipId: s.memberships.id,
        userId: s.users.id,
        name: s.users.name,
        email: s.users.email,
        roleId: s.roles.id,
        roleKey: s.roles.key,
        roleName: s.roles.name,
        joinedAt: s.memberships.createdAt,
      })
      .from(s.memberships)
      .innerJoin(s.users, eq(s.users.id, s.memberships.userId))
      .innerJoin(
        s.roles,
        and(eq(s.roles.organisationId, s.memberships.organisationId), eq(s.roles.id, s.memberships.roleId)),
      )
      .where(and(eq(s.memberships.organisationId, ctx.orgId), eq(s.memberships.status, 'active')))
      .orderBy(s.users.name);
    return rows.map((r) => ({ ...r, isYou: r.userId === ctx.userId }));
  });
}

/** Lock and count the active Owners, so two concurrent changes can't remove the last one. */
async function lockOwners(tx: Tx, orgId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: s.memberships.id })
    .from(s.memberships)
    .innerJoin(
      s.roles,
      and(eq(s.roles.organisationId, s.memberships.organisationId), eq(s.roles.id, s.memberships.roleId)),
    )
    .where(
      and(
        eq(s.memberships.organisationId, orgId),
        eq(s.memberships.status, 'active'),
        eq(s.roles.key, 'owner'),
      ),
    )
    .for('update', { of: s.memberships });
  return rows.map((r) => r.id);
}

async function memberForChange(tx: Tx, orgId: string, membershipId: string) {
  const [m] = await tx
    .select({
      id: s.memberships.id,
      userId: s.memberships.userId,
      roleKey: s.roles.key,
      roleName: s.roles.name,
    })
    .from(s.memberships)
    .innerJoin(
      s.roles,
      and(eq(s.roles.organisationId, s.memberships.organisationId), eq(s.roles.id, s.memberships.roleId)),
    )
    .where(
      and(
        eq(s.memberships.organisationId, orgId),
        eq(s.memberships.id, membershipId),
        eq(s.memberships.status, 'active'),
      ),
    )
    .for('update', { of: s.memberships });
  if (!m) throw new NotFoundError('member');
  return m;
}

export async function changeMemberRole(
  ctx: TenantContext,
  membershipId: string,
  roleId: string,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'users.manage');
  assertRecentMfa(ctx, clock.now());
  idOrNotFound(membershipId, 'member');
  idOrNotFound(roleId, 'role');
  await withTenant(ctx, async (tx) => {
    const owners = await lockOwners(tx, ctx.orgId);
    const member = await memberForChange(tx, ctx.orgId, membershipId);
    const role = await roleById(tx, ctx.orgId, roleId);
    if (!role) throw new NotFoundError('role');
    if (role.key === member.roleKey) return;
    const why = roleUnavailable(ctx, role.key);
    if (why) throw new ConflictError(why, 'role_unavailable');
    if (member.roleKey === 'owner') {
      assertCan(ctx, 'owner.manage');
      if (owners.length <= 1) {
        throw new ConflictError(
          'An organisation needs at least one Owner. Make someone else an Owner first.',
          'last_owner',
        );
      }
    }
    await tx.update(s.memberships).set({ roleId: role.id }).where(eq(s.memberships.id, membershipId));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'member.role_changed',
      targetType: 'user',
      targetId: member.userId,
      details: { from: member.roleKey, to: role.key },
      ip: meta.ip,
    });
  });
}

/** Remove a member. Their sessions lose access to this organisation on their next request. */
export async function removeMember(
  ctx: TenantContext,
  membershipId: string,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'users.manage');
  assertRecentMfa(ctx, clock.now());
  idOrNotFound(membershipId, 'member');
  await withTenant(ctx, async (tx) => {
    const owners = await lockOwners(tx, ctx.orgId);
    const member = await memberForChange(tx, ctx.orgId, membershipId);
    if (member.roleKey === 'owner') {
      assertCan(ctx, 'owner.manage');
      if (owners.length <= 1) {
        throw new ConflictError(
          'An organisation needs at least one Owner. Make someone else an Owner first.',
          'last_owner',
        );
      }
    }
    await tx
      .update(s.memberships)
      .set({ status: 'removed', removedAt: clock.now() })
      .where(eq(s.memberships.id, membershipId));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'member.removed',
      targetType: 'user',
      targetId: member.userId,
      details: { role: member.roleKey },
      ip: meta.ip,
    });
  });
}

// ---- Invitations ----------------------------------------------------------------------------

export interface PendingInvitation {
  id: string;
  email: string;
  roleName: string;
  invitedByName: string | null;
  createdAt: Date;
  expiresAt: Date;
  expired: boolean;
}

/** The link the inviter copies: /invite/<org-id>.<token>. Only the token's hash is stored. */
export function invitationPath(orgId: string, token: string): string {
  return `/invite/${orgId}.${token}`;
}

export async function createInvitation(
  ctx: TenantContext,
  input: { email: string; roleId: string },
  meta: RequestMeta = {},
): Promise<{ id: string; path: string; expiresAt: Date }> {
  assertCan(ctx, 'users.invite');
  assertRecentMfa(ctx, clock.now());
  const email = validateEmail(input.email);
  idOrNotFound(input.roleId, 'role');
  const token = randomToken();
  const now = clock.now();
  const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);
  return withTenant(ctx, async (tx) => {
    const role = await roleById(tx, ctx.orgId, input.roleId);
    if (!role) throw new NotFoundError('role');
    const why = roleUnavailable(ctx, role.key);
    if (why) throw new ConflictError(why, 'role_unavailable');
    const [already] = await tx
      .select({ id: s.memberships.id })
      .from(s.memberships)
      .innerJoin(s.users, eq(s.users.id, s.memberships.userId))
      .where(
        and(
          eq(s.memberships.organisationId, ctx.orgId),
          eq(s.users.email, email),
          eq(s.memberships.status, 'active'),
        ),
      );
    if (already) throw new ConflictError(`${email} is already a member.`, 'already_member');
    // Inviting the same address again replaces the earlier link.
    await tx
      .update(s.invitations)
      .set({ revokedAt: now })
      .where(
        and(
          eq(s.invitations.email, email),
          isNull(s.invitations.acceptedAt),
          isNull(s.invitations.revokedAt),
        ),
      );
    const [row] = await tx
      .insert(s.invitations)
      .values({
        organisationId: ctx.orgId,
        email,
        roleId: role.id,
        tokenHash: sha256(token),
        invitedBy: ctx.userId!,
        createdAt: now,
        expiresAt,
      })
      .returning({ id: s.invitations.id });
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'invitation.created',
      targetType: 'invitation',
      targetId: row!.id,
      details: { email, role: role.key },
      ip: meta.ip,
    });
    return { id: row!.id, path: invitationPath(ctx.orgId, token), expiresAt };
  });
}

export async function listPendingInvitations(ctx: TenantContext): Promise<PendingInvitation[]> {
  assertCan(ctx, 'users.view');
  const now = clock.now();
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({
        id: s.invitations.id,
        email: s.invitations.email,
        roleName: s.roles.name,
        invitedByName: s.users.name,
        createdAt: s.invitations.createdAt,
        expiresAt: s.invitations.expiresAt,
      })
      .from(s.invitations)
      .innerJoin(
        s.roles,
        and(eq(s.roles.organisationId, s.invitations.organisationId), eq(s.roles.id, s.invitations.roleId)),
      )
      .leftJoin(s.users, eq(s.users.id, s.invitations.invitedBy))
      .where(and(isNull(s.invitations.acceptedAt), isNull(s.invitations.revokedAt)))
      .orderBy(desc(s.invitations.createdAt));
    return rows.map((r) => ({ ...r, expired: r.expiresAt <= now }));
  });
}

export async function revokeInvitation(
  ctx: TenantContext,
  invitationId: string,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'users.invite');
  idOrNotFound(invitationId, 'invitation');
  await withTenant(ctx, async (tx) => {
    const rows = await tx
      .update(s.invitations)
      .set({ revokedAt: clock.now() })
      .where(
        and(
          eq(s.invitations.id, invitationId),
          isNull(s.invitations.acceptedAt),
          isNull(s.invitations.revokedAt),
        ),
      )
      .returning({ email: s.invitations.email });
    if (!rows[0]) throw new NotFoundError('invitation');
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'invitation.revoked',
      targetType: 'invitation',
      targetId: invitationId,
      details: { email: rows[0].email },
      ip: meta.ip,
    });
  });
}

// ---- Accepting an invitation (no tenant session yet) -------------------------------------------

export type InvitationStatus = 'valid' | 'expired' | 'used' | 'revoked';

export interface InvitationView {
  status: InvitationStatus;
  organisationName: string;
  email: string;
  roleName: string;
  /** Whether this email already has a SmartFleet account (then they sign in rather than sign up). */
  hasAccount: boolean;
}

function parseLink(link: string): { orgId: string; token: string } | null {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/.exec(link);
  if (!m || !Uuid.safeParse(m[1]).success) return null;
  return { orgId: m[1]!, token: m[2]! };
}

/** Open the invitation-link context: only the one invitation whose token hash matches is visible. */
async function loadInvitation(tx: Tx, link: string) {
  const parsed = parseLink(link);
  if (!parsed) return null;
  await setContext(tx, { orgId: parsed.orgId, inviteHash: sha256(parsed.token) });
  const [row] = await tx
    .select({
      id: s.invitations.id,
      orgId: s.invitations.organisationId,
      email: s.invitations.email,
      roleId: s.invitations.roleId,
      roleName: s.roles.name,
      orgName: s.organisations.name,
      expiresAt: s.invitations.expiresAt,
      acceptedAt: s.invitations.acceptedAt,
      revokedAt: s.invitations.revokedAt,
    })
    .from(s.invitations)
    .innerJoin(
      s.roles,
      and(eq(s.roles.organisationId, s.invitations.organisationId), eq(s.roles.id, s.invitations.roleId)),
    )
    .innerJoin(s.organisations, eq(s.organisations.id, s.invitations.organisationId))
    .where(eq(s.invitations.tokenHash, sha256(parsed.token)));
  if (!row) return null;
  const status: InvitationStatus = row.acceptedAt
    ? 'used'
    : row.revokedAt
      ? 'revoked'
      : row.expiresAt <= clock.now()
        ? 'expired'
        : 'valid';
  return { ...row, status };
}

async function emailHasAccount(tx: Tx, email: string): Promise<string | null> {
  await setContext(tx, { loginEmail: email });
  const [u] = await tx.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email)).limit(1);
  await setContext(tx, { loginEmail: null });
  return u?.id ?? null;
}

export async function readInvitation(link: string): Promise<InvitationView | null> {
  return withContext({}, async (tx) => {
    const inv = await loadInvitation(tx, link);
    if (!inv) return null;
    return {
      status: inv.status,
      organisationName: inv.orgName,
      email: inv.email,
      roleName: inv.roleName,
      hasAccount: inv.status === 'valid' ? Boolean(await emailHasAccount(tx, inv.email)) : false,
    };
  });
}

const STATUS_MESSAGE: Record<Exclude<InvitationStatus, 'valid'>, string> = {
  expired: 'This invitation has expired. Ask whoever invited you for a new link.',
  used: 'This invitation has already been used. Sign in instead.',
  revoked: 'This invitation was withdrawn. Ask whoever invited you for a new link.',
};

/** Mark accepted (exactly once, even under concurrent clicks) and add or reactivate the membership. */
async function acceptInto(
  tx: Tx,
  inv: NonNullable<Awaited<ReturnType<typeof loadInvitation>>>,
  userId: string,
  meta: RequestMeta,
): Promise<void> {
  const now = clock.now();
  const claimed = await tx
    .update(s.invitations)
    .set({ acceptedAt: now, acceptedBy: userId })
    .where(
      and(
        eq(s.invitations.id, inv.id),
        isNull(s.invitations.acceptedAt),
        isNull(s.invitations.revokedAt),
        gt(s.invitations.expiresAt, now),
      ),
    )
    .returning({ id: s.invitations.id });
  if (!claimed[0]) throw new ConflictError(STATUS_MESSAGE.used, 'invitation_used');

  const [existing] = await tx
    .select({ id: s.memberships.id, status: s.memberships.status })
    .from(s.memberships)
    .where(and(eq(s.memberships.organisationId, inv.orgId), eq(s.memberships.userId, userId)));
  if (existing?.status === 'active')
    throw new ConflictError('You are already a member of this organisation.', 'already_member');
  if (existing) {
    await tx
      .update(s.memberships)
      .set({ status: 'active', roleId: inv.roleId, removedAt: null })
      .where(eq(s.memberships.id, existing.id));
  } else {
    await tx
      .insert(s.memberships)
      .values({ organisationId: inv.orgId, userId, roleId: inv.roleId, createdAt: now });
  }
  await recordAudit(tx, inv.orgId, {
    actorUserId: userId,
    action: 'invitation.accepted',
    targetType: 'invitation',
    targetId: inv.id,
    details: { email: inv.email, role: inv.roleName },
    ip: meta.ip,
  });
}

function assertValid(
  inv: Awaited<ReturnType<typeof loadInvitation>>,
): asserts inv is NonNullable<typeof inv> {
  if (!inv) throw new NotFoundError('invitation');
  if (inv.status !== 'valid') throw new ConflictError(STATUS_MESSAGE[inv.status], `invitation_${inv.status}`);
}

/** New person: create their account from the invitation and sign them in. */
export async function acceptInvitationWithNewAccount(
  link: string,
  input: { name: string; password: string },
  meta: RequestMeta = {},
): Promise<{ token: string }> {
  const name = validateName(input.name);
  const problem = passwordProblem(input.password);
  if (problem) throw new ValidationError(problem);
  const passwordHash = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  return withContext({}, async (tx) => {
    const inv = await loadInvitation(tx, link);
    assertValid(inv);
    if (await emailHasAccount(tx, inv.email)) {
      throw new ConflictError(
        'An account with this email already exists. Sign in, then open the link again.',
        'email_taken',
      );
    }
    await setContext(tx, { userId });
    await insertUser(tx, { id: userId, email: inv.email, name, passwordHash });
    await acceptInto(tx, inv, userId, meta);
    return { token: await createSessionRow(tx, userId, inv.orgId, meta) };
  });
}

/** Signed-in person: join the organisation if the invitation was sent to their email address. */
export async function acceptInvitationAsSignedInUser(
  sessionToken: string,
  link: string,
  meta: RequestMeta = {},
): Promise<void> {
  await withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, sessionToken);
    if (!session) throw new ValidationError('Your session has ended. Sign in again.');
    const [user] = await tx
      .select({ email: s.users.email })
      .from(s.users)
      .where(eq(s.users.id, session.userId));
    const inv = await loadInvitation(tx, link);
    assertValid(inv);
    if (!user || user.email !== inv.email) {
      throw new ConflictError(
        `This invitation is for ${inv.email}. Sign in with that address to accept it.`,
        'invitation_wrong_email',
      );
    }
    await acceptInto(tx, inv, session.userId, meta);
    await tx.update(s.sessions).set({ activeOrgId: inv.orgId }).where(eq(s.sessions.id, session.id));
  });
}

// ---- Audit log --------------------------------------------------------------------------------

export interface AuditEntry {
  id: string;
  at: Date;
  action: string;
  actorName: string | null;
  targetType: string | null;
  targetId: string | null;
  targetName: string | null;
  details: Record<string, unknown>;
  ip: string | null;
}

export async function listAuditEvents(
  ctx: TenantContext,
  opts: { before?: Date; limit?: number } = {},
): Promise<AuditEntry[]> {
  assertCan(ctx, 'audit.view');
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  return withTenant(ctx, async (tx) => {
    const actor = sql<string | null>`(select u.name from users u where u.id = ${s.auditEvents.actorUserId})`;
    const target = sql<string | null>`case when ${s.auditEvents.targetType} = 'user'
      then (select u.name from users u where u.id::text = ${s.auditEvents.targetId}) end`;
    return tx
      .select({
        id: s.auditEvents.id,
        at: s.auditEvents.at,
        action: s.auditEvents.action,
        actorName: actor,
        targetType: s.auditEvents.targetType,
        targetId: s.auditEvents.targetId,
        targetName: target,
        details: s.auditEvents.details,
        ip: s.auditEvents.ip,
      })
      .from(s.auditEvents)
      .where(opts.before ? lt(s.auditEvents.at, opts.before) : undefined)
      .orderBy(desc(s.auditEvents.at), desc(s.auditEvents.id))
      .limit(limit);
  });
}
