import { defineConfig } from 'drizzle-kit';

// Generating migrations needs no database. Review every generated file: tenant tables must get
// ENABLE + FORCE ROW LEVEL SECURITY and their policy in the same migration (ADR 0002).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/data/schema/index.ts',
  out: './db/migrations',
  migrations: { schema: 'drizzle', table: '__drizzle_migrations' },
  strict: true,
  verbose: true,
});
