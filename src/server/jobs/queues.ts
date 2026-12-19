import type { Queue } from 'pg-boss';

/**
 * Every background job queue, declared in one place. Queues are created by `npm run db:migrate`
 * (as the migrator role), so the worker never needs schema privileges.
 *
 * Rules (ADR 0002 §6): each job payload carries exactly one organisation ID, and the handler sets
 * tenant context from it. Cross-tenant sweeps enqueue one job per organisation.
 */
export interface QueueDefinition {
  name: string;
  options?: Omit<Queue, 'name'>;
}

export const QUEUES: readonly QueueDefinition[] = [];
