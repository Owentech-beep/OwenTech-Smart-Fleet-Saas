import 'server-only';
import { sql } from 'drizzle-orm';
import { getDatabase } from './db';

/** Round trip to the database. Reads no tenant data, so it needs no tenant context. */
export async function checkDatabase(): Promise<boolean> {
  try {
    const result = await getDatabase().execute(sql`select 1 as ok`);
    return result.rows[0]?.ok === 1;
  } catch {
    return false;
  }
}
