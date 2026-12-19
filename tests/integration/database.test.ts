import { describe, expect, it } from 'vitest';
import { checkDatabase, closeDatabase } from '@/server/data';
import { createJobQueue } from '@/server/jobs/boss';
import { asRole } from '../helpers/db';

describe('migrated database', () => {
  it('records the applied migrations', async () => {
    const r = await asRole('migrator', (c) =>
      c.query('select count(*)::int as n from drizzle.__drizzle_migrations'),
    );
    expect(r.rows[0].n).toBeGreaterThanOrEqual(1);
  });

  it('returns no tenant when no context is set', async () => {
    const r = await asRole('app', (c) =>
      c.query('select app.current_org_id() as org, app.current_user_id() as usr'),
    );
    expect(r.rows[0]).toEqual({ org: null, usr: null });
  });

  it('stores times in UTC', async () => {
    const r = await asRole('app', (c) => c.query('show timezone'));
    expect(r.rows[0].TimeZone).toBe('UTC');
  });

  it('answers the health check as app_rw', async () => {
    expect(await checkDatabase()).toBe(true);
    await closeDatabase();
  });

  it('lets the worker role start the job queue without schema privileges', async () => {
    const queue = createJobQueue({
      url: process.env.WORKER_DATABASE_URL!,
      applicationName: 'test-worker',
      supervise: false,
    });
    const errors: unknown[] = [];
    queue.on('error', (e) => errors.push(e));
    await queue.start();
    await queue.stop({ graceful: false });
    expect(errors).toEqual([]);
  });
});
