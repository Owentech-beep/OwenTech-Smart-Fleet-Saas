// Starts a real Postgres from npm-installed binaries, so Windows needs no Docker (ADR 0001).
import net from 'node:net';
import EmbeddedPostgres from 'embedded-postgres';

export interface RunningPostgres {
  adminUrl: string;
  stop: () => Promise<void>;
}

export async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });
}

export interface StartOptions {
  dataDir: string;
  port: number;
  password: string;
  /** Keep the data directory after stopping (local development). */
  persistent: boolean;
  /** Skip initdb because the data directory already holds a cluster. */
  existing?: boolean;
  log?: (m: string) => void;
}

export async function startEmbeddedPostgres(o: StartOptions): Promise<RunningPostgres> {
  const pg = new EmbeddedPostgres({
    databaseDir: o.dataDir,
    port: o.port,
    user: 'postgres',
    password: o.password,
    persistent: o.persistent,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    // Listen on localhost only.
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'timezone=UTC'],
    onLog: (m) => o.log?.(String(m).trimEnd()),
    onError: (e) => o.log?.(String(e).trimEnd()),
  });
  if (!o.existing) await pg.initialise();
  await pg.start();
  return {
    adminUrl: `postgres://postgres:${encodeURIComponent(o.password)}@127.0.0.1:${o.port}/postgres`,
    stop: () => pg.stop(),
  };
}
