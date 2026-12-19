// `npm run db:dev`: a local Postgres for development, no Docker needed.
// First run creates the cluster in .pgdata/dev, the roles and the database from the URLs in .env,
// then applies migrations. Later runs start the same cluster and apply any new migrations.
// Stop with Ctrl+C.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { ROOT, credentialsFrom, migrateDatabase, provision } from './lib';
import { startEmbeddedPostgres } from './embedded';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. Copy .env.example to .env first.`);
  return v;
}

function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

async function main() {
  const adminUrl = new URL(required('LOCAL_PG_ADMIN_URL'));
  const migratorUrl = required('MIGRATOR_DATABASE_URL');
  const host = adminUrl.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error('db:dev only runs a local Postgres. LOCAL_PG_ADMIN_URL must point at localhost.');
  }

  const port = Number(adminUrl.port || 5432);
  if (await portInUse(port)) {
    throw new Error(
      `Port ${port} is already in use (another Postgres?). Stop it, or change the port in all four database URLs in .env.`,
    );
  }

  const dataDir = path.join(ROOT, '.pgdata', 'dev');
  const existing = fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  const pg = await startEmbeddedPostgres({
    dataDir,
    port,
    password: decodeURIComponent(adminUrl.password),
    persistent: true,
    existing,
  });
  console.log(existing ? 'Started local Postgres.' : 'Created and started local Postgres in .pgdata/dev.');

  await provision({
    adminUrl: pg.adminUrl,
    migrator: credentialsFrom(migratorUrl),
    appRw: credentialsFrom(required('DATABASE_URL')),
    appWorker: credentialsFrom(required('WORKER_DATABASE_URL')),
  });
  await migrateDatabase(migratorUrl, (m) => console.log(m));
  console.log(`Ready on port ${port}. Press Ctrl+C to stop.`);

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await pg.stop();
    console.log('Stopped local Postgres.');
    process.exit(0);
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
}

main().catch((e: unknown) => {
  console.error(
    e instanceof Error ? e.message : `Local Postgres failed to start: ${String(e)}. See .pgdata/dev/log.`,
  );
  process.exit(1);
});
