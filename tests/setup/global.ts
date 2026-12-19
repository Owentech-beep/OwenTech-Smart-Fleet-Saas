// Vitest global setup: one real Postgres per test run, with the production roles and migrations.
//
// - Locally: an embedded Postgres in a throwaway folder under .pgdata/ (no Docker).
// - CI: set TEST_ADMIN_DATABASE_URL to the Postgres service's superuser URL.
//
// Every run recreates the smartfleet_test database and applies all migrations as migrator.
import crypto from 'node:crypto';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import { ROOT, migrateDatabase, provision, withCredentials } from '../../tools/db/lib';
import { freePort, startEmbeddedPostgres } from '../../tools/db/embedded';

declare module 'vitest' {
  export interface ProvidedContext {
    adminUrl: string;
    migratorUrl: string;
    appUrl: string;
    workerUrl: string;
    authKey: string;
  }
}

const secret = () => crypto.randomBytes(18).toString('base64url');

export default async function setup(project: TestProject) {
  let adminUrl = process.env.TEST_ADMIN_DATABASE_URL;
  let stop: (() => Promise<void>) | undefined;

  if (!adminUrl) {
    const started = await startEmbeddedPostgres({
      dataDir: path.join(ROOT, '.pgdata', `test-${process.pid}-${Date.now()}`),
      port: await freePort(),
      password: secret(),
      persistent: false,
    });
    adminUrl = started.adminUrl;
    stop = started.stop;
  }

  const database = 'smartfleet_test';
  // Fresh passwords every run: tests never depend on credentials stored anywhere.
  const migrator = { user: 'migrator', password: secret(), database };
  const appRw = { user: 'app_rw', password: secret(), database };
  const appWorker = { user: 'app_worker', password: secret(), database };

  try {
    await provision({ adminUrl, migrator, appRw, appWorker, recreate: true });
    const migratorUrl = withCredentials(adminUrl, migrator);
    await migrateDatabase(migratorUrl);

    const testAdminUrl = new URL(adminUrl);
    testAdminUrl.pathname = '/' + database;
    project.provide('adminUrl', testAdminUrl.toString());
    project.provide('migratorUrl', migratorUrl);
    project.provide('appUrl', withCredentials(adminUrl, appRw));
    project.provide('workerUrl', withCredentials(adminUrl, appWorker));
    project.provide('authKey', crypto.randomBytes(32).toString('base64'));
  } catch (e) {
    await stop?.();
    throw e;
  }

  return async () => {
    await stop?.();
  };
}
