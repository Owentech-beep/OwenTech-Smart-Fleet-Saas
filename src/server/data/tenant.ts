import 'server-only';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { ForbiddenError, StepUpRequiredError } from '../errors';
import { getDatabase, type Tx } from './db';

/**
 * Who is acting, for which organisation. Built on the server from the session cookie
 * (src/server/auth/session.ts), never from request input.
 */
export interface TenantContext {
  readonly orgId: string;
  readonly userId?: string | null;
  /** Permission strings from the member's role. Data functions check these, deny by default. */
  readonly permissions?: ReadonlySet<string>;
  /** When the session last passed an authenticator check (for step-up). */
  readonly mfaVerifiedAt?: Date | null;
}

/** Narrower contexts used before a tenant is known (sign-in, session lookup, invitation links). */
export interface DbContext {
  orgId?: string | null;
  userId?: string | null;
  sessionHash?: string | null;
  loginEmail?: string | null;
  inviteHash?: string | null;
}

const uuid = z.uuid().nullish();
const hash = z
  .string()
  .regex(/^[0-9a-f]{64}$/)
  .nullish();
const ContextSchema = z.object({
  orgId: uuid,
  userId: uuid,
  sessionHash: hash,
  loginEmail: z.string().max(254).nullish(),
  inviteHash: hash,
});

const KEYS = {
  orgId: 'app.org_id',
  userId: 'app.user_id',
  sessionHash: 'app.session_hash',
  loginEmail: 'app.login_email',
  inviteHash: 'app.invite_hash',
} as const;

/**
 * Set context keys for the rest of this transaction only (`set_config(..., true)`). Keys not
 * passed keep their value; pass null to clear one.
 */
export async function setContext(tx: Tx, ctx: DbContext): Promise<void> {
  const parsed = ContextSchema.safeParse(ctx);
  if (!parsed.success) throw new Error('Invalid database context.');
  const calls = (Object.entries(KEYS) as [keyof DbContext, string][])
    .filter(([k]) => k in ctx)
    .map(([k, setting]) => sql`set_config(${setting}, ${parsed.data[k] ?? ''}, true)`);
  if (calls.length) await tx.execute(sql`select ${sql.join(calls, sql`, `)}`);
}

/** Run `fn` in one transaction with the given context. Row-level security reads only that. */
export async function withContext<T>(ctx: DbContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!ContextSchema.safeParse(ctx).success) throw new Error('Invalid database context.');
  return getDatabase().transaction(async (tx) => {
    await setContext(tx, ctx);
    return fn(tx);
  });
}

/**
 * Run `fn` in one transaction with the tenant context set for that transaction only.
 *
 * `set_config(..., true)` is transaction-local: Postgres discards it at COMMIT or ROLLBACK, so it
 * cannot leak to the next request on a pooled connection. Row-level security policies read it
 * through app.current_org_id(); with no context they match no rows.
 */
export async function withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const parsed = z.object({ orgId: z.uuid(), userId: z.uuid().nullish() }).safeParse(ctx);
  if (!parsed.success) throw new Error('withTenant needs a valid organisation ID (and user ID, if given).');
  return withContext({ orgId: parsed.data.orgId, userId: parsed.data.userId ?? null }, fn);
}

export function can(ctx: TenantContext, permission: string): boolean {
  return ctx.permissions?.has(permission) ?? false;
}

export function assertCan(ctx: TenantContext, permission: string): void {
  if (!can(ctx, permission)) throw new ForbiddenError(permission);
}

export const STEP_UP_WINDOW_MS = 15 * 60 * 1000;

/** Sensitive actions need an authenticator check in the last 15 minutes (ADR 0005). */
export function assertRecentMfa(ctx: TenantContext, now = new Date()): void {
  const at = ctx.mfaVerifiedAt;
  if (!at || now.getTime() - at.getTime() > STEP_UP_WINDOW_MS) throw new StepUpRequiredError();
}
