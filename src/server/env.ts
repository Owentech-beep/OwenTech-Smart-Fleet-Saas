import { z } from 'zod';

const postgresUrl = z.string().regex(/^postgres(ql)?:\/\//, 'must be a postgres:// URL');

const ServerEnv = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** The web app connects as app_rw (row-level security enforced). */
  DATABASE_URL: postgresUrl,
  /** The worker connects as app_worker. Falls back to DATABASE_URL in development. */
  WORKER_DATABASE_URL: postgresUrl.optional(),
  DEFAULT_TIMEZONE: z.string().default('Africa/Johannesburg'),
  DEFAULT_CURRENCY: z.literal('ZAR').default('ZAR'),
});

export type ServerEnv = z.infer<typeof ServerEnv>;

/** Parse server configuration. Errors name the missing or invalid variables, never their values. */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = ServerEnv.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid server configuration. ${issues}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
