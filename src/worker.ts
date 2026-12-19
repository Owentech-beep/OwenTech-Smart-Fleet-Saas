// Background worker entry point: `npm run worker`. Runs as app_worker with row-level security on.
// M0 registers no jobs; handlers arrive with the features that need them (reminders, alert sweeps,
// grace periods). Each handler reads the organisation ID from its payload and sets tenant context.
import { closeDatabase, configureDatabase } from '@/server/data';
import { serverEnv } from '@/server/env';
import { createJobQueue } from '@/server/jobs/boss';
import { QUEUES } from '@/server/jobs/queues';

const log = (level: 'info' | 'error', msg: string, extra: Record<string, unknown> = {}) =>
  console[level](JSON.stringify({ time: new Date().toISOString(), level, service: 'worker', msg, ...extra }));

async function main() {
  const env = serverEnv();
  const url = env.WORKER_DATABASE_URL ?? env.DATABASE_URL;
  configureDatabase({ url, applicationName: 'smartfleet-worker', max: 4 });

  const queue = createJobQueue({ url, applicationName: 'smartfleet-worker', supervise: true });
  queue.on('error', (e) => log('error', 'Job queue error', { error: String(e) }));
  await queue.start();
  log('info', 'Worker started', { queues: QUEUES.map((q) => q.name) });

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    log('info', 'Worker stopping', { signal });
    await queue.stop({ graceful: true, timeout: 30_000 });
    await closeDatabase();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((e: unknown) => {
  log('error', 'Worker failed to start', { error: e instanceof Error ? e.message : String(e) });
  process.exit(1);
});
