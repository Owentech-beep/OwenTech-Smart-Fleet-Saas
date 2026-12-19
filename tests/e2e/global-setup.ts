// Playwright global setup: a throwaway database, then the production build (`npm run build` first).
//
// - Locally: an embedded Postgres in a throwaway folder under .pgdata/ (no Docker).
// - CI: set TEST_ADMIN_DATABASE_URL to the Postgres service's superuser URL.
//
// Fresh role passwords and a fresh encryption key every run. The returned teardown stops the server
// (its whole process tree) and the database, so nothing is left running.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { ROOT, migrateDatabase, provision, withCredentials } from '../../tools/db/lib';
import { freePort, startEmbeddedPostgres } from '../../tools/db/embedded';

export const E2E_PORT = 3100;
const secret = () => crypto.randomBytes(18).toString('base64url');

function killTree(child: ChildProcess): void {
  if (child.exitCode !== null || !child.pid) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else process.kill(-child.pid, 'SIGTERM');
}

async function waitForHealth(url: string, child: ChildProcess, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`next start exited with code ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${url} did not become healthy in ${timeoutMs / 1000} s`);
}

export default async function globalSetup() {
  let adminUrl = process.env.TEST_ADMIN_DATABASE_URL;
  let stopDb: (() => Promise<void>) | undefined;
  let server: ChildProcess | undefined;
  const teardown = async () => {
    if (server) killTree(server);
    await stopDb?.();
  };

  try {
    if (!adminUrl) {
      const pg = await startEmbeddedPostgres({
        dataDir: path.join(ROOT, '.pgdata', `e2e-${process.pid}-${Date.now()}`),
        port: await freePort(),
        password: secret(),
        persistent: false,
      });
      adminUrl = pg.adminUrl;
      stopDb = pg.stop;
    }
    const database = 'smartfleet_e2e';
    const migrator = { user: 'migrator', password: secret(), database };
    const appRw = { user: 'app_rw', password: secret(), database };
    const appWorker = { user: 'app_worker', password: secret(), database };
    await provision({ adminUrl, migrator, appRw, appWorker, recreate: true });
    await migrateDatabase(withCredentials(adminUrl, migrator));

    server = spawn(
      process.execPath,
      [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'start', '-p', String(E2E_PORT)],
      {
        cwd: ROOT,
        stdio: ['ignore', 'inherit', 'inherit'],
        detached: process.platform !== 'win32',
        env: {
          ...process.env,
          NODE_ENV: 'production',
          DATABASE_URL: withCredentials(adminUrl, appRw),
          WORKER_DATABASE_URL: withCredentials(adminUrl, appWorker),
          AUTH_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64'),
          NEXT_TELEMETRY_DISABLED: '1',
        },
      },
    );
    await waitForHealth(`http://localhost:${E2E_PORT}/api/health`, server);
  } catch (e) {
    await teardown();
    throw e;
  }
  return teardown;
}
