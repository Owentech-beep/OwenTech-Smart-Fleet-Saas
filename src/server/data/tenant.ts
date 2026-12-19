import 'server-only';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDatabase, type Tx } from './db';

/**
 * Who is acting, for which organisation. Built on the server from the session (M1), never from
 * request input. M1 adds permissions and scope (driver, customer).
 */
export interface TenantContext {
  readonly orgId: string;
  readonly userId?: string | null;
}

const ContextSchema = z.object({
  orgId: z.uuid(),
  userId: z.uuid().nullish(),
});

/**
 * Run `fn` in one transaction with the tenant context set for that transaction only.
 *
 * `set_config(..., true)` is transaction-local: Postgres discards it at COMMIT or ROLLBACK, so it
 * cannot leak to the next request on a pooled connection. Row-level security policies read it
 * through app.current_org_id(); with no context they match no rows.
 */
export async function withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const parsed = ContextSchema.safeParse(ctx);
  if (!parsed.success) throw new Error('withTenant needs a valid organisation ID (and user ID, if given).');
  const { orgId, userId } = parsed.data;

  return getDatabase().transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.user_id', ${userId ?? ''}, true)`,
    );
    return fn(tx);
  });
}
