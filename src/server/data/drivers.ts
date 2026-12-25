// Drivers (M2). Personal data is filtered here, by permission, before anything leaves the data
// layer (criterion 4): every page and export gets the same view model.
//   drivers.view          name, code, employment, depot, status
//   drivers.contact.view  + phone (credentials: type, status and expiry, in documents.ts)
//   drivers.pii.view      + email and notes (credentials: + numbers and files)
import 'server-only';
import { and, asc, eq, ilike, isNull, or, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Employment } from '../../domain/master-data';
import { checkDriver, type DriverInput } from '../../domain/master-validation';
import { ConflictError, NotFoundError } from '../errors';
import type { Tx } from './db';
import { insertStatusEvent, statusHistory, type StatusEvent } from './fleet';
import { clock, recordAudit, type RequestMeta } from './internal';
import {
  assertDepot,
  assertSubcontractor,
  changes,
  idempotencyKey,
  idOrNotFound,
  reasonText,
  uniqueViolation,
  valid,
  type ArchiveFilter,
} from './master-common';
import { archiveWhere, likePattern, type Option } from './places';
import * as s from './schema';
import { assertCan, can, withTenant, type TenantContext } from './tenant';

type Raw = Record<string, string | undefined>;

export type DriverAccess = 'basic' | 'contact' | 'full';

export function driverAccess(ctx: TenantContext): DriverAccess {
  if (can(ctx, 'drivers.pii.view')) return 'full';
  if (can(ctx, 'drivers.contact.view')) return 'contact';
  return 'basic';
}

/** Changing a driver's record means handling personal data: both permissions. */
function assertCanManage(ctx: TenantContext): void {
  assertCan(ctx, 'fleet.manage');
  assertCan(ctx, 'drivers.pii.view');
}

export interface DriverRow {
  id: string;
  fullName: string;
  driverCode: string;
  employment: Employment;
  subcontractorName: string | null;
  homeDepotName: string | null;
  /** Only with drivers.contact.view; otherwise undefined (not null), so it can't be mistaken for "none". */
  phone?: string | null;
  isSample: boolean;
  archivedAt: Date | null;
}

export interface DriverDetail extends DriverRow {
  access: DriverAccess;
  subcontractorId: string | null;
  homeDepotId: string | null;
  /** Only with drivers.pii.view. */
  email?: string | null;
  notes?: string | null;
  /** Free text about a person, so only with drivers.pii.view. */
  archiveReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const depot = alias(s.locations, 'depot');

function baseQuery(tx: Tx) {
  const d = s.drivers;
  return tx
    .select({
      d,
      subcontractorName: s.subcontractors.name,
      homeDepotName: depot.name,
    })
    .from(d)
    .leftJoin(
      s.subcontractors,
      and(eq(s.subcontractors.organisationId, d.organisationId), eq(s.subcontractors.id, d.subcontractorId)),
    )
    .leftJoin(depot, and(eq(depot.organisationId, d.organisationId), eq(depot.id, d.homeDepotId)));
}

type BaseRow = Awaited<ReturnType<ReturnType<typeof baseQuery>['execute']>>[number];

function toRow(r: BaseRow, access: DriverAccess): DriverRow {
  const row: DriverRow = {
    id: r.d.id,
    fullName: r.d.fullName,
    driverCode: r.d.driverCode,
    employment: r.d.employment,
    subcontractorName: r.subcontractorName,
    homeDepotName: r.homeDepotName,
    isSample: r.d.isSample,
    archivedAt: r.d.archivedAt,
  };
  if (access !== 'basic') row.phone = r.d.phone;
  return row;
}

export async function listDrivers(
  ctx: TenantContext,
  opts: { q?: string; archived?: ArchiveFilter; homeDepotId?: string } = {},
): Promise<DriverRow[]> {
  assertCan(ctx, 'drivers.view');
  const access = driverAccess(ctx);
  return withTenant(ctx, async (tx) => {
    const where: (SQL | undefined)[] = [archiveWhere(s.drivers.archivedAt, opts.archived ?? 'active')];
    if (opts.q?.trim()) {
      const p = likePattern(opts.q);
      where.push(or(ilike(s.drivers.fullName, p), ilike(s.drivers.driverCode, p)));
    }
    if (opts.homeDepotId) where.push(eq(s.drivers.homeDepotId, idOrNotFound(opts.homeDepotId, 'depot')));
    const rows = await baseQuery(tx)
      .where(and(...where))
      .orderBy(asc(s.drivers.fullName))
      .limit(1000);
    return rows.map((r) => toRow(r, access));
  });
}

export async function getDriver(ctx: TenantContext, id: string): Promise<DriverDetail> {
  assertCan(ctx, 'drivers.view');
  const access = driverAccess(ctx);
  const driverId = idOrNotFound(id, 'driver');
  return withTenant(ctx, async (tx) => {
    const [r] = await baseQuery(tx).where(
      and(eq(s.drivers.organisationId, ctx.orgId), eq(s.drivers.id, driverId)),
    );
    if (!r) throw new NotFoundError('driver');
    const detail: DriverDetail = {
      ...toRow(r, access),
      access,
      subcontractorId: r.d.subcontractorId,
      homeDepotId: r.d.homeDepotId,
      createdAt: r.d.createdAt,
      updatedAt: r.d.updatedAt,
    };
    if (access === 'full') {
      detail.email = r.d.email;
      detail.notes = r.d.notes;
      detail.archiveReason = r.d.archiveReason;
    }
    return detail;
  });
}

const UNIQUE = {
  drivers_org_code: ['driverCode', 'An active driver already has this driver code.'],
} as const satisfies Record<string, [string, string]>;

/** Personal fields: audited by name only. */
const PERSONAL = ['fullName', 'phone', 'email', 'notes'] as const;

function driverValues(v: DriverInput) {
  return {
    fullName: v.fullName,
    driverCode: v.driverCode,
    phone: v.phone,
    email: v.email,
    employment: v.employment,
    subcontractorId: v.subcontractorId,
    homeDepotId: v.homeDepotId,
    notes: v.notes,
  };
}

/** Shared by create and import. */
export async function insertDriver(
  tx: Tx,
  ctx: TenantContext,
  value: DriverInput,
  source: { importBatchId?: string } = {},
): Promise<string> {
  await assertDepot(tx, ctx.orgId, value.homeDepotId);
  await assertSubcontractor(tx, ctx.orgId, value.subcontractorId);
  const now = clock.now();
  const [row] = await tx
    .insert(s.drivers)
    .values({
      organisationId: ctx.orgId,
      ...driverValues(value),
      importBatchId: source.importBatchId ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: s.drivers.id })
    .catch((e) => uniqueViolation(e, UNIQUE));
  return row!.id;
}

export async function createDriver(
  ctx: TenantContext,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  assertCanManage(ctx);
  const { value } = valid(checkDriver(raw));
  return withTenant(ctx, async (tx) => {
    const id = await insertDriver(tx, ctx, value);
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'driver.created',
      targetType: 'driver',
      targetId: id,
      details: { driverCode: value.driverCode },
      ip: meta.ip,
    });
    return { id };
  });
}

async function lockDriver(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select()
    .from(s.drivers)
    .where(and(eq(s.drivers.organisationId, orgId), eq(s.drivers.id, id)))
    .for('update');
  if (!row) throw new NotFoundError('driver');
  return row;
}

/** Replaces every field: the edit form sends them all (an empty or missing field is cleared). */
export async function updateDriver(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<void> {
  assertCanManage(ctx);
  const driverId = idOrNotFound(id, 'driver');
  const { value } = valid(checkDriver(raw));
  await withTenant(ctx, async (tx) => {
    const before = await lockDriver(tx, ctx.orgId, driverId);
    if (before.archivedAt) throw new ConflictError('Restore this driver before editing.');
    await assertDepot(tx, ctx.orgId, value.homeDepotId);
    await assertSubcontractor(tx, ctx.orgId, value.subcontractorId);
    const after = driverValues(value);
    const diff = changes(before, after, PERSONAL);
    if (!diff.changed.length) return;
    await tx
      .update(s.drivers)
      .set({ ...after, updatedAt: clock.now() })
      .where(and(eq(s.drivers.organisationId, ctx.orgId), eq(s.drivers.id, driverId)))
      .catch((e) => uniqueViolation(e, UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'driver.updated',
      targetType: 'driver',
      targetId: driverId,
      details: diff,
      ip: meta.ip,
    });
  });
}

/** M3 adds: blocked while the driver is on a planned or active trip. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the seam M3 fills
async function archiveBlockers(_tx: Tx, _driverId: string): Promise<string[]> {
  return [];
}

/** Archive = inactive. Only fleet.manage is needed: it changes no personal data. */
export async function setDriverArchived(
  ctx: TenantContext,
  id: string,
  input: { archived: boolean; reason?: string; idempotencyKey?: string },
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'fleet.manage');
  const driverId = idOrNotFound(id, 'driver');
  const why = reasonText(input.reason, false);
  await withTenant(ctx, async (tx) => {
    const before = await lockDriver(tx, ctx.orgId, driverId);
    if (Boolean(before.archivedAt) === input.archived) return;
    if (input.archived) {
      const blockers = await archiveBlockers(tx, driverId);
      if (blockers.length) throw new ConflictError(blockers.join(' '), 'in_use');
    }
    const now = clock.now();
    const fresh = await insertStatusEvent(
      tx,
      ctx.orgId,
      { driverId },
      {
        kind: input.archived ? 'archived' : 'restored',
        fromValue: null,
        toValue: null,
        reason: why,
        sourceType: 'web',
        actorUserId: ctx.userId ?? null,
        eventTime: now,
        idempotencyKey: idempotencyKey(input.idempotencyKey),
      },
    );
    if (!fresh) return;
    await tx
      .update(s.drivers)
      .set(
        input.archived
          ? { archivedAt: now, archivedBy: ctx.userId ?? null, archiveReason: why, updatedAt: now }
          : { archivedAt: null, archivedBy: null, archiveReason: null, updatedAt: now },
      )
      .where(and(eq(s.drivers.organisationId, ctx.orgId), eq(s.drivers.id, driverId)))
      .catch((e) =>
        uniqueViolation(e, {
          drivers_org_code: [
            'driverCode',
            'Another active driver now has this driver code. Change it first.',
          ],
        }),
      );
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: input.archived ? 'driver.archived' : 'driver.restored',
      targetType: 'driver',
      targetId: driverId,
      details: { driverCode: before.driverCode, reason: why },
      ip: meta.ip,
    });
  });
}

export async function listDriverStatusEvents(ctx: TenantContext, id: string): Promise<StatusEvent[]> {
  assertCan(ctx, 'drivers.view');
  const driverId = idOrNotFound(id, 'driver');
  const events = await withTenant(ctx, (tx) => statusHistory(tx, { driverId }));
  // A reason is free text about a person ("medical", "dismissed"): only with drivers.pii.view.
  return driverAccess(ctx) === 'full' ? events : events.map((e) => ({ ...e, reason: null }));
}

export async function driverOptions(ctx: TenantContext): Promise<Option[]> {
  if (!can(ctx, 'drivers.view')) return [];
  return withTenant(ctx, async (tx) =>
    tx
      .select({ id: s.drivers.id, name: s.drivers.fullName, detail: s.drivers.driverCode })
      .from(s.drivers)
      .where(isNull(s.drivers.archivedAt))
      .orderBy(asc(s.drivers.fullName)),
  );
}
