// The only place that creates database connections for application code (ADR 0001).
// A lint rule stops anything outside src/server/data from importing this module, pg or drizzle.
import 'server-only';
import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { serverEnv } from '../env';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;
/** A transaction handle. Only data-layer functions ever see one. */
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface DatabaseOptions {
  url: string;
  /** Shown in pg_stat_activity, e.g. smartfleet-web or smartfleet-worker. */
  applicationName: string;
  max?: number;
}

let current: { pool: Pool; db: Database } | undefined;

/** Choose the connection before first use. The worker calls this with WORKER_DATABASE_URL. */
export function configureDatabase(options: DatabaseOptions): void {
  if (current) throw new Error('The database is already configured. Call closeDatabase() first.');
  const pool = new Pool({
    connectionString: options.url,
    application_name: options.applicationName,
    max: options.max ?? 10,
    // A query that runs away must not hold a pooled connection, or a tenant transaction, forever.
    statement_timeout: 15_000,
    idle_in_transaction_session_timeout: 15_000,
  });
  // An idle pooled connection can be closed by the server (restart, failover, network). pg reports
  // that as an 'error' event; unhandled, it would crash the process. The pool replaces the client.
  pool.on('error', (err) => {
    console.error(JSON.stringify({ level: 'warn', msg: 'idle database connection lost', err: err.message }));
  });
  current = { pool, db: drizzle(pool, { schema }) };
}

export function getDatabase(): Database {
  if (!current) configureDatabase({ url: serverEnv().DATABASE_URL, applicationName: 'smartfleet-web' });
  return current!.db;
}

export async function closeDatabase(): Promise<void> {
  const c = current;
  current = undefined;
  await c?.pool.end();
}
