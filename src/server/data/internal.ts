// Helpers shared by data-layer modules. Not exported from the data layer's index.
import 'server-only';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { sha256 } from '../auth/crypto';
import type { Tx } from './db';
import * as s from './schema';
import { setContext } from './tenant';

/** The clock, replaceable in tests. All expiry rules compare against this. */
export const clock = { now: (): Date => new Date() };

export const SESSION_IDLE_MS = 8 * 60 * 60 * 1000;
export const SESSION_ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000;
export const LOCK_AFTER_FAILURES = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const TRIAL_DAYS = 14;
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface RequestMeta {
  ip?: string | null;
  userAgent?: string | null;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Postgres error code and constraint, whether or not Drizzle wrapped the error. */
export function pgError(e: unknown): { code?: string; constraint?: string } {
  const err = e as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  return { code: err?.code ?? err?.cause?.code, constraint: err?.constraint ?? err?.cause?.constraint };
}

export interface OpenSession {
  id: string;
  userId: string;
  activeOrgId: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  mfaVerifiedAt: Date | null;
}

/**
 * Find the live session for a cookie token and set the user context for the rest of the
 * transaction. Returns null when the token is unknown, revoked, idle too long or past its
 * absolute expiry.
 */
export async function openSession(tx: Tx, token: string): Promise<OpenSession | null> {
  if (typeof token !== 'string' || token.length < 32 || token.length > 128) return null;
  const now = clock.now();
  await setContext(tx, { sessionHash: sha256(token) });
  const [row] = await tx
    .select({
      id: s.sessions.id,
      userId: s.sessions.userId,
      activeOrgId: s.sessions.activeOrgId,
      createdAt: s.sessions.createdAt,
      lastSeenAt: s.sessions.lastSeenAt,
      mfaVerifiedAt: s.sessions.mfaVerifiedAt,
    })
    .from(s.sessions)
    .where(
      and(
        eq(s.sessions.tokenHash, sha256(token)),
        isNull(s.sessions.revokedAt),
        gt(s.sessions.expiresAt, now),
        gt(s.sessions.lastSeenAt, new Date(now.getTime() - SESSION_IDLE_MS)),
      ),
    )
    .limit(1);
  if (!row) return null;
  await setContext(tx, { userId: row.userId });
  return row;
}

/**
 * Like openSession, but only for a session that has finished signing in: if the account has an
 * authenticator app, this session must have passed it. A password alone can't change the account.
 */
export async function openVerifiedSession(tx: Tx, token: string): Promise<OpenSession | null> {
  const session = await openSession(tx, token);
  if (!session || session.mfaVerifiedAt) return session;
  const [mfa] = await tx
    .select({ enabledAt: s.userMfa.enabledAt })
    .from(s.userMfa)
    .where(eq(s.userMfa.userId, session.userId));
  return mfa?.enabledAt ? null : session;
}

/** Append an audit event. The organisation context must already be set to `orgId`. */
export async function recordAudit(
  tx: Tx,
  orgId: string,
  event: {
    actorUserId: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    details?: Record<string, unknown>;
    ip?: string | null;
  },
): Promise<void> {
  await tx.insert(s.auditEvents).values({
    organisationId: orgId,
    at: clock.now(),
    actorUserId: event.actorUserId,
    action: event.action,
    targetType: event.targetType ?? null,
    targetId: event.targetId ?? null,
    details: event.details ?? {},
    ip: event.ip ?? null,
  });
}

/** Active memberships of the current user (needs the user context). */
export async function ownActiveOrgIds(tx: Tx, userId: string): Promise<string[]> {
  const rows = await tx
    .select({ orgId: s.memberships.organisationId })
    .from(s.memberships)
    .where(and(eq(s.memberships.userId, userId), eq(s.memberships.status, 'active')))
    .orderBy(s.memberships.createdAt);
  return rows.map((r) => r.orgId);
}

/** Write the same audit event into each organisation the user belongs to. */
export async function auditForUser(
  tx: Tx,
  userId: string,
  event: Parameters<typeof recordAudit>[2],
): Promise<void> {
  for (const orgId of await ownActiveOrgIds(tx, userId)) {
    await setContext(tx, { orgId });
    await recordAudit(tx, orgId, event);
  }
  await setContext(tx, { orgId: null });
}
