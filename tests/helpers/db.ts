import pg from 'pg';
import { inject } from 'vitest';

export type Role = 'admin' | 'migrator' | 'app' | 'worker';

const urls = (): Record<Role, string> => ({
  admin: inject('adminUrl'),
  migrator: inject('migratorUrl'),
  app: inject('appUrl'),
  worker: inject('workerUrl'),
});

/** A single connection as the given role. Close it with `end()`. */
export async function connect(role: Role): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: urls()[role], application_name: `test-${role}` });
  await client.connect();
  return client;
}

export async function asRole<T>(role: Role, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = await connect(role);
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** Run `fn` in a transaction that is always rolled back, so nothing it creates is ever visible. */
export async function inRolledBackTransaction<T>(role: Role, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  return asRole(role, async (c) => {
    await c.query('begin');
    try {
      return await fn(c);
    } finally {
      await c.query('rollback');
    }
  });
}
