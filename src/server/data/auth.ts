// Sign-up, sign-in, sessions, MFA and password changes (ADR 0005).
// Every function identifies the person by their session cookie token, never by an ID passed in.
import 'server-only';
import crypto from 'node:crypto';
import { and, asc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import {
  burnPasswordCheck,
  decryptSecret,
  encryptSecret,
  hashPassword,
  passwordProblem,
  randomToken,
  sha256,
  verifyPassword,
} from '../auth/crypto';
import { SYSTEM_ROLES, effectivePermissions, requiresMfa } from '../auth/permissions';
import { ensureSystemDocumentTypes } from './documents';
import { hashRecoveryCode, newRecoveryCodes, newTotpSecret, otpauthUri, verifyTotp } from '../auth/totp';
import { ConflictError, ValidationError } from '../errors';
import type { Tx } from './db';
import {
  LOCK_AFTER_FAILURES,
  LOCK_MS,
  SESSION_ABSOLUTE_MS,
  TRIAL_DAYS,
  auditForUser,
  clock,
  normaliseEmail,
  openSession,
  openVerifiedSession,
  ownActiveOrgIds,
  pgError,
  recordAudit,
  type RequestMeta,
} from './internal';
import * as s from './schema';
import { setContext, withContext } from './tenant';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(raw: string): string {
  const email = normaliseEmail(raw);
  if (email.length > 254 || !EMAIL.test(email)) throw new ValidationError('Enter a valid email address.');
  return email;
}

export function validateName(raw: string, what = 'your name'): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1 || name.length > 120)
    throw new ValidationError(`Enter ${what} (up to 120 characters).`);
  return name;
}

function validatePassword(password: string): void {
  const problem = passwordProblem(password);
  if (problem) throw new ValidationError(problem);
}

/** Insert a session row for `userId` and return the cookie token. */
export async function createSessionRow(
  tx: Tx,
  userId: string,
  activeOrgId: string | null,
  meta: RequestMeta,
  mfaVerifiedAt: Date | null = null,
): Promise<string> {
  const token = randomToken();
  const now = clock.now();
  await setContext(tx, { sessionHash: sha256(token) });
  await tx.insert(s.sessions).values({
    tokenHash: sha256(token),
    userId,
    activeOrgId,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + SESSION_ABSOLUTE_MS),
    mfaVerifiedAt,
    userAgent: meta.userAgent?.slice(0, 300) ?? null,
  });
  return token;
}

/** Create the user row and credentials. The user context must be set to `userId`. */
export async function insertUser(
  tx: Tx,
  user: { id: string; email: string; name: string; passwordHash: string },
): Promise<void> {
  try {
    await tx.insert(s.users).values({ id: user.id, email: user.email, name: user.name });
  } catch (e) {
    if (pgError(e).constraint === 'users_email_unique') {
      throw new ConflictError('An account with this email already exists. Sign in instead.', 'email_taken');
    }
    throw e;
  }
  await tx.insert(s.userCredentials).values({ userId: user.id, passwordHash: user.passwordHash });
}

// ---- Sign-up ---------------------------------------------------------------------------------

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  organisationName: string;
}

/** Creates the user, the organisation (14-day trial), its 8 system roles and document types, the Owner membership and a session. */
export async function signUp(
  input: SignUpInput,
  meta: RequestMeta = {},
): Promise<{ token: string; orgId: string }> {
  const name = validateName(input.name);
  const email = validateEmail(input.email);
  const orgName = input.organisationName.trim().replace(/\s+/g, ' ');
  if (orgName.length < 2 || orgName.length > 120) {
    throw new ValidationError('Enter your company name (2 to 120 characters).');
  }
  validatePassword(input.password);
  const passwordHash = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  const orgId = crypto.randomUUID();
  const now = clock.now();

  const token = await withContext({ userId, orgId }, async (tx) => {
    await insertUser(tx, { id: userId, email, name, passwordHash });
    await tx.insert(s.organisations).values({
      id: orgId,
      name: orgName,
      createdAt: now,
      trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
    });
    const roleRows = await tx
      .insert(s.roles)
      .values(
        SYSTEM_ROLES.map((r) => ({
          organisationId: orgId,
          key: r.key,
          name: r.name,
          permissions: [...r.permissions],
          isSystem: true,
        })),
      )
      .returning({ id: s.roles.id, key: s.roles.key });
    await ensureSystemDocumentTypes(tx, orgId);
    const ownerRole = roleRows.find((r) => r.key === 'owner')!;
    await tx
      .insert(s.memberships)
      .values({ organisationId: orgId, userId, roleId: ownerRole.id, createdAt: now });
    await recordAudit(tx, orgId, {
      actorUserId: userId,
      action: 'organisation.created',
      targetType: 'organisation',
      targetId: orgId,
      details: { name: orgName },
      ip: meta.ip,
    });
    return createSessionRow(tx, userId, orgId, meta);
  });
  return { token, orgId };
}

// ---- Sign-in ---------------------------------------------------------------------------------

/**
 * One message for every failure, so the response never reveals whether an email has an account
 * or is locked (M1 acceptance criterion 8).
 */
export const SIGN_IN_FAILED =
  'That email and password don’t match. After 5 failed attempts an account is locked for 15 minutes.';

export type SignInResult = { ok: true; token: string } | { ok: false; message: string };

export async function signIn(
  rawEmail: string,
  password: string,
  meta: RequestMeta = {},
): Promise<SignInResult> {
  const email = normaliseEmail(rawEmail);
  const fail = { ok: false, message: SIGN_IN_FAILED } as const;
  if (!email || password.length > 1024) {
    await burnPasswordCheck(password.slice(0, 128));
    return fail;
  }

  const found = await withContext({ loginEmail: email }, async (tx) => {
    const [user] = await tx.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email)).limit(1);
    if (!user) return null;
    await setContext(tx, { userId: user.id, loginEmail: null });
    const [cred] = await tx
      .select({ hash: s.userCredentials.passwordHash, lockedUntil: s.userCredentials.lockedUntil })
      .from(s.userCredentials)
      .where(eq(s.userCredentials.userId, user.id));
    return cred ? { userId: user.id, ...cred } : null;
  });

  if (!found) {
    await burnPasswordCheck(password);
    return fail;
  }
  const now = clock.now();
  if (found.lockedUntil && found.lockedUntil > now) {
    await burnPasswordCheck(password);
    await withContext({ userId: found.userId }, (tx) =>
      auditForUser(tx, found.userId, {
        actorUserId: found.userId,
        action: 'auth.sign_in_while_locked',
        ip: meta.ip,
      }),
    );
    return fail;
  }

  if (!(await verifyPassword(password, found.hash))) {
    await registerFailure(found.userId, 'password', meta);
    return fail;
  }

  const token = await withContext({ userId: found.userId }, async (tx) => {
    await tx
      .update(s.userCredentials)
      .set({ failedLogins: 0, lockedUntil: null })
      .where(eq(s.userCredentials.userId, found.userId));
    const [orgId] = await ownActiveOrgIds(tx, found.userId);
    const t = await createSessionRow(tx, found.userId, orgId ?? null, meta);
    if (orgId) {
      await setContext(tx, { orgId });
      await recordAudit(tx, orgId, { actorUserId: found.userId, action: 'auth.signed_in', ip: meta.ip });
    }
    return t;
  });
  return { ok: true, token };
}

/** Count a failed password or MFA code; lock the account after 5 in a row. Returns true if now locked. */
async function registerFailure(
  userId: string,
  kind: 'password' | 'mfa',
  meta: RequestMeta,
): Promise<boolean> {
  return withContext({ userId }, async (tx) => {
    const now = clock.now();
    const [row] = await tx
      .update(s.userCredentials)
      .set({ failedLogins: sql`${s.userCredentials.failedLogins} + 1` })
      .where(eq(s.userCredentials.userId, userId))
      .returning({ failed: s.userCredentials.failedLogins });
    const locked = (row?.failed ?? 0) >= LOCK_AFTER_FAILURES;
    if (locked) {
      await tx
        .update(s.userCredentials)
        .set({ failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MS) })
        .where(eq(s.userCredentials.userId, userId));
    }
    if (locked && kind === 'mfa') {
      // Someone has the password and is guessing codes: end every session of the account. Not done
      // for password failures, or anyone who knows an email could sign its owner out at will.
      await tx
        .update(s.sessions)
        .set({ revokedAt: now })
        .where(and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt)));
    }
    await auditForUser(tx, userId, {
      actorUserId: userId,
      action: locked ? 'auth.locked' : kind === 'password' ? 'auth.sign_in_failed' : 'auth.mfa_failed',
      ip: meta.ip,
    });
    return locked;
  });
}

// ---- Session state ----------------------------------------------------------------------------

export type SessionStage = 'ok' | 'mfa_code' | 'mfa_setup';

export interface OrgSummary {
  id: string;
  name: string;
}

export interface SessionState {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  /** ok: full access. mfa_code: must enter an authenticator code. mfa_setup: must enrol first. */
  stage: SessionStage;
  mfaEnabled: boolean;
  mfaVerifiedAt: Date | null;
  organisations: OrgSummary[];
  org: {
    id: string;
    name: string;
    timezone: string;
    status: string;
    trialEndsAt: Date;
  } | null;
  role: { key: string; name: string } | null;
  permissions: string[];
}

/** Resolve the cookie token to who is signed in, their current organisation and permissions. */
export async function readSession(token: string): Promise<SessionState | null> {
  return withContext({}, async (tx) => {
    const session = await openSession(tx, token);
    if (!session) return null;
    const [user] = await tx
      .select({ email: s.users.email, name: s.users.name })
      .from(s.users)
      .where(eq(s.users.id, session.userId));
    if (!user) return null;
    const [mfa] = await tx
      .select({ enabledAt: s.userMfa.enabledAt })
      .from(s.userMfa)
      .where(eq(s.userMfa.userId, session.userId));
    const mfaEnabled = Boolean(mfa?.enabledAt);

    const organisations = await tx
      .select({ id: s.organisations.id, name: s.organisations.name })
      .from(s.memberships)
      .innerJoin(s.organisations, eq(s.organisations.id, s.memberships.organisationId))
      .where(and(eq(s.memberships.userId, session.userId), eq(s.memberships.status, 'active')))
      .orderBy(asc(s.organisations.name));

    let org: SessionState['org'] = null;
    let role: SessionState['role'] = null;
    let permissions: string[] = [];
    let activeOrgId = session.activeOrgId;
    if (activeOrgId && !organisations.some((o) => o.id === activeOrgId)) activeOrgId = null;

    if (activeOrgId) {
      await setContext(tx, { orgId: activeOrgId });
      const [row] = await tx
        .select({
          id: s.organisations.id,
          name: s.organisations.name,
          timezone: s.organisations.timezone,
          status: s.organisations.status,
          trialEndsAt: s.organisations.trialEndsAt,
          roleKey: s.roles.key,
          roleName: s.roles.name,
          permissions: s.roles.permissions,
          isSystem: s.roles.isSystem,
        })
        .from(s.memberships)
        .innerJoin(s.organisations, eq(s.organisations.id, s.memberships.organisationId))
        .innerJoin(
          s.roles,
          and(eq(s.roles.organisationId, s.memberships.organisationId), eq(s.roles.id, s.memberships.roleId)),
        )
        .where(
          and(
            eq(s.memberships.organisationId, activeOrgId),
            eq(s.memberships.userId, session.userId),
            eq(s.memberships.status, 'active'),
          ),
        );
      if (row) {
        org = {
          id: row.id,
          name: row.name,
          timezone: row.timezone,
          status: row.status,
          trialEndsAt: row.trialEndsAt,
        };
        role = { key: row.roleKey, name: row.roleName };
        permissions = effectivePermissions({ ...row, key: row.roleKey });
      } else {
        activeOrgId = null;
      }
    }

    const now = clock.now();
    const touch = now.getTime() - session.lastSeenAt.getTime() > 60_000;
    if (touch || activeOrgId !== session.activeOrgId) {
      // Removed from the active organisation: the session loses it at once (criterion 11).
      await tx
        .update(s.sessions)
        .set({ lastSeenAt: touch ? now : session.lastSeenAt, activeOrgId })
        .where(eq(s.sessions.id, session.id));
    }

    const stage: SessionStage =
      mfaEnabled && !session.mfaVerifiedAt
        ? 'mfa_code'
        : !mfaEnabled && requiresMfa(new Set(permissions))
          ? 'mfa_setup'
          : 'ok';

    return {
      sessionId: session.id,
      userId: session.userId,
      email: user.email,
      name: user.name,
      stage,
      mfaEnabled,
      mfaVerifiedAt: session.mfaVerifiedAt,
      organisations,
      org,
      role,
      permissions,
    };
  });
}

export async function signOut(token: string): Promise<void> {
  await withContext({}, async (tx) => {
    const session = await openSession(tx, token);
    if (!session) return;
    await tx.update(s.sessions).set({ revokedAt: clock.now() }).where(eq(s.sessions.id, session.id));
  });
}

/** Switch the session to another organisation the user is an active member of. */
export async function switchOrganisation(
  token: string,
  orgId: string,
  meta: RequestMeta = {},
): Promise<boolean> {
  return withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, token);
    if (!session) return false;
    if (!(await ownActiveOrgIds(tx, session.userId)).includes(orgId)) return false;
    await tx.update(s.sessions).set({ activeOrgId: orgId }).where(eq(s.sessions.id, session.id));
    await setContext(tx, { orgId });
    await recordAudit(tx, orgId, { actorUserId: session.userId, action: 'auth.switched_in', ip: meta.ip });
    return true;
  });
}

export interface MyOrganisation extends OrgSummary {
  roleName: string;
}

/**
 * The companies the signed-in user is an active member of, each with the user's own role there,
 * for "Choose a company" (blueprint §12). Roles are readable only inside their organisation, so
 * the context is set to each of the user's own organisations in turn, as auditForUser does. The
 * organisation IDs come from the user's memberships, never from the request.
 */
export async function listMyOrganisations(token: string): Promise<MyOrganisation[]> {
  return withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, token);
    if (!session) return [];
    const found: MyOrganisation[] = [];
    for (const orgId of await ownActiveOrgIds(tx, session.userId)) {
      await setContext(tx, { orgId });
      const [row] = await tx
        .select({ id: s.organisations.id, name: s.organisations.name, roleName: s.roles.name })
        .from(s.memberships)
        .innerJoin(s.organisations, eq(s.organisations.id, s.memberships.organisationId))
        .innerJoin(
          s.roles,
          and(eq(s.roles.organisationId, s.memberships.organisationId), eq(s.roles.id, s.memberships.roleId)),
        )
        .where(
          and(
            eq(s.memberships.organisationId, orgId),
            eq(s.memberships.userId, session.userId),
            eq(s.memberships.status, 'active'),
          ),
        );
      if (row) found.push(row);
    }
    return found.sort((a, b) => a.name.localeCompare(b.name, 'en-ZA'));
  });
}

export interface SessionListItem {
  id: string;
  current: boolean;
  createdAt: Date;
  lastSeenAt: Date;
  userAgent: string | null;
}

export async function listMySessions(token: string): Promise<SessionListItem[]> {
  return withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, token);
    if (!session) return [];
    const now = clock.now();
    const rows = await tx
      .select({
        id: s.sessions.id,
        createdAt: s.sessions.createdAt,
        lastSeenAt: s.sessions.lastSeenAt,
        userAgent: s.sessions.userAgent,
      })
      .from(s.sessions)
      .where(
        and(
          eq(s.sessions.userId, session.userId),
          isNull(s.sessions.revokedAt),
          gt(s.sessions.expiresAt, now),
        ),
      )
      .orderBy(sql`${s.sessions.lastSeenAt} desc`);
    return rows.map((r) => ({ ...r, current: r.id === session.id }));
  });
}

export async function signOutOtherSessions(token: string): Promise<number> {
  return withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, token);
    if (!session) return 0;
    const rows = await tx
      .update(s.sessions)
      .set({ revokedAt: clock.now() })
      .where(
        and(
          eq(s.sessions.userId, session.userId),
          ne(s.sessions.id, session.id),
          isNull(s.sessions.revokedAt),
        ),
      )
      .returning({ id: s.sessions.id });
    return rows.length;
  });
}

export async function changePassword(
  token: string,
  current: string,
  next: string,
  meta: RequestMeta = {},
): Promise<void> {
  validatePassword(next);
  const who = await withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, token);
    if (!session) return null;
    const [cred] = await tx
      .select({ hash: s.userCredentials.passwordHash })
      .from(s.userCredentials)
      .where(eq(s.userCredentials.userId, session.userId));
    return cred ? { session, hash: cred.hash } : null;
  });
  if (!who) throw new ValidationError('Your session has ended. Sign in again.');
  if (!(await verifyPassword(current, who.hash))) {
    await registerFailure(who.session.userId, 'password', meta);
    throw new ValidationError('Your current password is not correct.');
  }
  const hash = await hashPassword(next);
  await withContext({}, async (tx) => {
    const session = await openVerifiedSession(tx, token);
    if (!session) throw new ValidationError('Your session has ended. Sign in again.');
    const now = clock.now();
    await tx
      .update(s.userCredentials)
      .set({ passwordHash: hash, passwordChangedAt: now, failedLogins: 0, lockedUntil: null })
      .where(eq(s.userCredentials.userId, session.userId));
    await tx
      .update(s.sessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(s.sessions.userId, session.userId),
          ne(s.sessions.id, session.id),
          isNull(s.sessions.revokedAt),
        ),
      );
    await auditForUser(tx, session.userId, {
      actorUserId: session.userId,
      action: 'auth.password_changed',
      ip: meta.ip,
    });
  });
}

// ---- MFA ------------------------------------------------------------------------------------

/** Start (or restart) authenticator enrolment. Returns the secret to show as a QR code and text. */
export async function beginMfaEnrolment(token: string): Promise<{ secret: string; uri: string }> {
  return withContext({}, async (tx) => {
    const session = await openSession(tx, token);
    if (!session) throw new ValidationError('Your session has ended. Sign in again.');
    const [existing] = await tx
      .select({ enabledAt: s.userMfa.enabledAt })
      .from(s.userMfa)
      .where(eq(s.userMfa.userId, session.userId));
    if (existing?.enabledAt) throw new ConflictError('An authenticator app is already set up.');
    const [user] = await tx
      .select({ email: s.users.email })
      .from(s.users)
      .where(eq(s.users.id, session.userId));
    const secret = newTotpSecret();
    const secretEnc = encryptSecret(secret, session.userId);
    await tx
      .insert(s.userMfa)
      .values({ userId: session.userId, secretEnc })
      .onConflictDoUpdate({ target: s.userMfa.userId, set: { secretEnc, lastUsedStep: null } });
    return { secret, uri: otpauthUri(secret, user!.email) };
  });
}

/** Confirm enrolment with the first code. Returns the 10 recovery codes, shown once. */
export async function confirmMfaEnrolment(
  token: string,
  code: string,
  meta: RequestMeta = {},
): Promise<string[]> {
  return withContext({}, async (tx) => {
    const session = await openSession(tx, token);
    if (!session) throw new ValidationError('Your session has ended. Sign in again.');
    const [row] = await tx.select().from(s.userMfa).where(eq(s.userMfa.userId, session.userId)).for('update');
    if (!row) throw new ValidationError('Start the set-up again.');
    if (row.enabledAt) throw new ConflictError('An authenticator app is already set up.');
    const now = clock.now();
    const step = verifyTotp(
      decryptSecret(row.secretEnc, session.userId),
      code,
      now.getTime(),
      row.lastUsedStep,
    );
    if (step === null)
      throw new ValidationError(
        'That code didn’t match. Check the time on your phone and try the next code.',
      );
    const codes = newRecoveryCodes();
    await tx
      .update(s.userMfa)
      .set({ enabledAt: now, lastUsedStep: step, recoveryCodeHashes: codes.map(hashRecoveryCode) })
      .where(eq(s.userMfa.userId, session.userId));
    await tx.update(s.sessions).set({ mfaVerifiedAt: now }).where(eq(s.sessions.id, session.id));
    await auditForUser(tx, session.userId, {
      actorUserId: session.userId,
      action: 'auth.mfa_enabled',
      ip: meta.ip,
    });
    return codes;
  });
}

export type MfaCheckResult =
  { ok: true; usedRecoveryCode: boolean; recoveryCodesLeft: number } | { ok: false; message: string };

/** Check an authenticator or recovery code for this session (sign-in second step, or step-up). */
export async function verifyMfa(
  token: string,
  code: string,
  meta: RequestMeta = {},
): Promise<MfaCheckResult> {
  const result = await withContext({}, async (tx) => {
    const session = await openSession(tx, token);
    if (!session) return { kind: 'no_session' as const };
    const [row] = await tx.select().from(s.userMfa).where(eq(s.userMfa.userId, session.userId)).for('update');
    if (!row?.enabledAt) return { kind: 'not_enrolled' as const };
    const now = clock.now();
    const step = verifyTotp(
      decryptSecret(row.secretEnc, session.userId),
      code,
      now.getTime(),
      row.lastUsedStep,
    );
    let usedRecovery = false;
    let left = row.recoveryCodeHashes;
    if (step !== null) {
      await tx.update(s.userMfa).set({ lastUsedStep: step }).where(eq(s.userMfa.userId, session.userId));
    } else {
      const h = hashRecoveryCode(code);
      if (!/^[A-Za-z2-7]{4}[\s-]?[A-Za-z2-7]{4}$/.test(code.trim()) || !row.recoveryCodeHashes.includes(h)) {
        return { kind: 'wrong' as const, userId: session.userId };
      }
      left = row.recoveryCodeHashes.filter((x) => x !== h);
      usedRecovery = true;
      await tx
        .update(s.userMfa)
        .set({ recoveryCodeHashes: left })
        .where(eq(s.userMfa.userId, session.userId));
    }
    await tx.update(s.sessions).set({ mfaVerifiedAt: now }).where(eq(s.sessions.id, session.id));
    await tx
      .update(s.userCredentials)
      .set({ failedLogins: 0 })
      .where(eq(s.userCredentials.userId, session.userId));
    if (usedRecovery) {
      await auditForUser(tx, session.userId, {
        actorUserId: session.userId,
        action: 'auth.recovery_code_used',
        details: { remaining: left.length },
        ip: meta.ip,
      });
    }
    return { kind: 'ok' as const, usedRecovery, left: left.length };
  });

  switch (result.kind) {
    case 'ok':
      return { ok: true, usedRecoveryCode: result.usedRecovery, recoveryCodesLeft: result.left };
    case 'wrong': {
      const locked = await registerFailure(result.userId, 'mfa', meta);
      return {
        ok: false,
        message: locked
          ? 'Too many wrong codes. The account is locked for 15 minutes.'
          : 'That code didn’t match. Try the next code from your app, or a recovery code.',
      };
    }
    case 'not_enrolled':
      return { ok: false, message: 'No authenticator app is set up for this account.' };
    default:
      return { ok: false, message: 'Your session has ended. Sign in again.' };
  }
}
