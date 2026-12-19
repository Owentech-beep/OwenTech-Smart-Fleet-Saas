import { PgBoss } from 'pg-boss';

export const JOB_SCHEMA = 'pgboss';

/**
 * The job queue as the worker (or web app) uses it. The schema and queues are installed by
 * `npm run db:migrate`, so this connection never migrates, creates schemas or rebuilds indexes:
 * the app_worker role has no privileges for that.
 */
export function createJobQueue(options: {
  url: string;
  applicationName: string;
  supervise: boolean;
}): PgBoss {
  return new PgBoss({
    connectionString: options.url,
    application_name: options.applicationName,
    schema: JOB_SCHEMA,
    migrate: false,
    createSchema: false,
    reindex: false,
    supervise: options.supervise,
    schedule: options.supervise,
    max: 4,
  });
}
