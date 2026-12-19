// `npm run db:migrate`: apply migrations as the migrator role (deploys and staging).
// Then checks row-level security, so a deploy stops if a tenant table is unprotected.
import pg from 'pg';
import { migrateDatabase } from './lib';
import { auditAppRoles, auditRls } from './rls-audit';

async function main() {
  const url = process.env.MIGRATOR_DATABASE_URL;
  if (!url) throw new Error('MIGRATOR_DATABASE_URL is not set.');
  await migrateDatabase(url, (m) => console.log(m));

  const client = new pg.Client({ connectionString: url, application_name: 'smartfleet-migrate' });
  await client.connect();
  try {
    const query = (sql: string) => client.query(sql);
    const problems = [
      ...(await auditRls(query)).map((p) => `${p.table}: ${p.problem}`),
      ...(await auditAppRoles(query, ['app_rw', 'app_worker'])).map((p) => `${p.role}: ${p.problem}`),
    ];
    if (problems.length) {
      throw new Error(`Tenant isolation check failed:\n- ${problems.join('\n- ')}`);
    }
    console.log('Tenant isolation check passed.');
  } finally {
    await client.end();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
