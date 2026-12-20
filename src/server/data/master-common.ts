// Helpers shared by the master-data modules (M2). Not exported from the data layer's index.
import 'server-only';
import crypto from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Checked } from '../../domain/master-validation';
import { NotFoundError, ValidationError } from '../errors';
import type { Tx } from './db';
import { pgError } from './internal';
import * as s from './schema';

const Uuid = z.uuid();

/** A malformed ID looks exactly like another tenant's ID: not found. */
export function idOrNotFound(id: string, what: string): string {
  if (typeof id !== 'string' || !Uuid.safeParse(id).success) throw new NotFoundError(what);
  return id.toLowerCase();
}

/** The value, or a ValidationError carrying every field's message. */
export function valid<T>(c: Checked<T>): { value: T; warnings: string[] } {
  if (!c.ok) throw ValidationError.fromFields(c.errors);
  return { value: c.value, warnings: c.warnings };
}

/** Turn a unique-index violation into a message on the right field; rethrow anything else. */
export function uniqueViolation(
  e: unknown,
  messages: Record<string, [field: string, message: string]>,
): never {
  const { code, constraint } = pgError(e);
  if (code === '23505' && constraint && messages[constraint]) {
    const [field, message] = messages[constraint];
    throw new ValidationError(message, { [field]: message });
  }
  throw e;
}

/** Idempotency key from a form (hidden field) or a fresh one. Bounded and printable. */
export function idempotencyKey(fromForm?: string | null): string {
  const k = (fromForm ?? '').trim();
  return /^[A-Za-z0-9_.:-]{8,100}$/.test(k) ? k : crypto.randomUUID();
}

/** Reason text for archive, restore and status changes. */
export function reasonText(raw: string | undefined | null, required: boolean): string | null {
  const v = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!v) {
    if (required) throw new ValidationError('Give a short reason.', { reason: 'Give a short reason.' });
    return null;
  }
  if (v.length > 300)
    throw new ValidationError('Keep the reason under 300 characters.', { reason: 'Too long.' });
  return v;
}

/**
 * What changed, for the audit log. Personal fields are listed by name only, so an anonymisation
 * request later never has to touch the append-only audit log.
 */
export function changes(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  personal: readonly string[] = [],
): { changed: string[]; before: Record<string, unknown>; after: Record<string, unknown> } {
  const changed: string[] = [];
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const k of Object.keys(after)) {
    const x = before[k] instanceof Date ? (before[k] as Date).toISOString() : before[k];
    const y = after[k] instanceof Date ? (after[k] as Date).toISOString() : after[k];
    if (JSON.stringify(x ?? null) === JSON.stringify(y ?? null)) continue;
    changed.push(k);
    if (!personal.includes(k)) {
      b[k] = x ?? null;
      a[k] = y ?? null;
    }
  }
  return { changed, before: b, after: a };
}

/** A depot chosen as a home depot must exist here, be a depot and not be archived. */
export async function assertDepot(
  tx: Tx,
  orgId: string,
  id: string | null,
  field = 'homeDepotId',
): Promise<void> {
  if (!id) return;
  const [row] = await tx
    .select({ kind: s.locations.kind, archivedAt: s.locations.archivedAt })
    .from(s.locations)
    .where(and(eq(s.locations.organisationId, orgId), eq(s.locations.id, id)));
  if (!row || row.kind !== 'depot' || row.archivedAt)
    throw new ValidationError('Choose one of your depots.', { [field]: 'Choose one of your depots.' });
}

export async function assertSubcontractor(
  tx: Tx,
  orgId: string,
  id: string | null,
  field = 'subcontractorId',
): Promise<void> {
  if (!id) return;
  const [row] = await tx
    .select({ id: s.subcontractors.id })
    .from(s.subcontractors)
    .where(
      and(
        eq(s.subcontractors.organisationId, orgId),
        eq(s.subcontractors.id, id),
        isNull(s.subcontractors.archivedAt),
      ),
    );
  if (!row)
    throw new ValidationError('Choose one of your subcontractors.', {
      [field]: 'Choose one of your subcontractors.',
    });
}

export async function assertCustomer(
  tx: Tx,
  orgId: string,
  id: string | null,
  field = 'customerId',
): Promise<void> {
  if (!id) return;
  const [row] = await tx
    .select({ id: s.customers.id })
    .from(s.customers)
    .where(
      and(eq(s.customers.organisationId, orgId), eq(s.customers.id, id), isNull(s.customers.archivedAt)),
    );
  if (!row)
    throw new ValidationError('Choose one of your customers.', { [field]: 'Choose one of your customers.' });
}

/** Archive columns for a list filter. */
export type ArchiveFilter = 'active' | 'archived' | 'all';

export interface ArchiveInfo {
  archivedAt: Date | null;
  archivedByName: string | null;
  archiveReason: string | null;
}
