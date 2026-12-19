// Database administration shared by the local dev server, the test setup and CI.
// Runs with admin or migrator credentials, so nothing under src/ may import it.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { PgBoss } from 'pg-boss';
import { QUEUES } from '../../src/server/jobs/queues';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const MIGRATIONS_DIR = path.join(ROOT, 'db/migrations');
export const APP_ROLES = ['app_rw', 'app_worker'] as const;
export const PGBOSS_SCHEMA = 'pgboss';

export interface Credentials {
  user: string;
  password: string;
  database: string;
}

/** Read user, password and database name from a postgres:// URL. */
export function credentialsFrom(url: string): Credentials {
  const u = new URL(url);
  const database = decodeURIComponent(u.pathname.replace(/^\//, ''));
  if (!u.username || !database) throw new Error('Database URL must include a user and a database name.');
  return {
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database,
  };
}

/** The same server as `url`, with different credentials and database. */
export function withCredentials(url: string, c: Credentials): string {
  const u = new URL(url);
  u.username = encodeURIComponent(c.user);
  u.password = encodeURIComponent(c.password);
  u.pathname = '/' + encodeURIComponent(c.database);
  return u.toString();
}

async function withClient<T>(url: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({
    connectionString: url,
    application_name: 'smartfleet-admin',
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export interface ProvisionOptions {
  /** A role that can create roles and databases (the cluster superuser locally and in CI). */
  adminUrl: string;
  migrator: Credentials;
  appRw: Credentials;
  appWorker: Credentials;
  /** Drop and recreate the database first. Tests only. */
  recreate?: boolean;
}

/**
 * Create (or update the passwords of) the three roles and the database, owned by migrator.
 * Roles are cluster-wide and carry passwords, so they live here rather than in migrations.
 */
export async function provision(o: ProvisionOptions): Promise<void> {
  const dbName = o.migrator.database;
  const roles: [Credentials, string][] = [
    [o.migrator, 'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS'],
    [o.appRw, 'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT'],
    [o.appWorker, 'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT'],
  ];
  const expected = {
    migrator: o.migrator.user,
    app_rw: o.appRw.user,
    app_worker: o.appWorker.user,
  };
  for (const [role, user] of Object.entries(expected)) {
    if (role !== user) throw new Error(`The ${role} URL must log in as "${role}", not "${user}".`);
  }

  await withClient(o.adminUrl, async (c) => {
    for (const [cred, attrs] of roles) {
      const exists = await c.query('select 1 from pg_roles where rolname = $1', [cred.user]);
      const verb = exists.rowCount ? 'ALTER' : 'CREATE';
      await c.query(
        `${verb} ROLE ${c.escapeIdentifier(cred.user)} WITH ${attrs} PASSWORD ${c.escapeLiteral(cred.password)}`,
      );
    }
    if (o.recreate) await c.query(`DROP DATABASE IF EXISTS ${c.escapeIdentifier(dbName)} WITH (FORCE)`);
    const db = await c.query('select 1 from pg_database where datname = $1', [dbName]);
    if (!db.rowCount) {
      await c.query(
        `CREATE DATABASE ${c.escapeIdentifier(dbName)} OWNER ${c.escapeIdentifier(o.migrator.user)} ENCODING 'UTF8' TEMPLATE template0`,
      );
    }
    const id = c.escapeIdentifier(dbName);
    await c.query(`REVOKE ALL ON DATABASE ${id} FROM PUBLIC`);
    await c.query(`GRANT CONNECT ON DATABASE ${id} TO migrator, app_rw, app_worker`);
    // UTC is stored; Africa/Johannesburg is applied only when displaying.
    await c.query(`ALTER DATABASE ${id} SET timezone TO 'UTC'`);
  });

  const inDb = new URL(o.adminUrl);
  inDb.pathname = '/' + encodeURIComponent(dbName);
  await withClient(inDb.toString(), async (c) => {
    await c.query('ALTER SCHEMA public OWNER TO migrator');
    await c.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
  });
}

/** Apply drizzle migrations as migrator, then install or upgrade the job queue schema. */
export async function migrateDatabase(
  migratorUrl: string,
  log: (m: string) => void = () => {},
): Promise<void> {
  const pool = new pg.Pool({
    connectionString: migratorUrl,
    max: 1,
    application_name: 'smartfleet-migrate',
  });
  try {
    await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_DIR });
    log('Migrations applied.');
  } finally {
    await pool.end();
  }

  // pg-boss installs its own tables. Doing it here, as migrator, means the worker role never
  // needs to create or alter schema objects.
  const boss = new PgBoss({
    connectionString: migratorUrl,
    schema: PGBOSS_SCHEMA,
    supervise: false,
    schedule: false,
    registerInstance: false,
    application_name: 'smartfleet-migrate',
  });
  boss.on('error', (e) => log(`Job queue error during install: ${String(e)}`));
  await boss.start();
  for (const q of QUEUES) await boss.createQueue(q.name, q.options);
  await boss.stop({ graceful: false });

  await withClient(migratorUrl, async (c) => {
    const s = c.escapeIdentifier(PGBOSS_SCHEMA);
    await c.query(`GRANT USAGE ON SCHEMA ${s} TO app_rw, app_worker`);
    await c.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${s} TO app_rw, app_worker`);
    await c.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${s} TO app_rw, app_worker`);
    await c.query(`GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA ${s} TO app_rw, app_worker`);
  });
  log('Job queue schema ready.');
}
