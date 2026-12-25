// Vehicles and trailers (M2): records, availability and archive events, odometer history.
// Availability and archived_at on the row are a projection of asset_status_events, written only
// here and only together with an event. Activity (idle, assigned, on trip) is derived from trips (M3).
import 'server-only';
import { and, asc, count, desc, eq, ilike, inArray, isNull, ne, or, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { utcToZonedLocal, zonedLocalToUtc } from '../../domain/dates';
import {
  AVAILABILITIES,
  ROLLBACK_REASONS,
  type Availability,
  type Ownership,
  type RollbackReason,
  type SourceType,
  type StatusEventKind,
} from '../../domain/master-data';
import {
  checkTrailer,
  checkVehicle,
  type TrailerInput,
  type VehicleInput,
} from '../../domain/master-validation';
import { checkOdometerReading, effectiveReadings, type OdometerReading } from '../../domain/odometer';
import { ConflictError, NotFoundError, ValidationError } from '../errors';
import type { Tx } from './db';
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
import { archiveWhere, likePattern } from './places';
import * as s from './schema';
import { assertCan, can, withTenant, type TenantContext } from './tenant';

type Raw = Record<string, string | undefined>;

export type AssetKind = 'vehicle' | 'trailer';
const WHAT: Record<AssetKind, string> = { vehicle: 'vehicle', trailer: 'trailer' };

/**
 * The columns vehicles and trailers share, through one table type. Only shared columns are used
 * through this; type-specific columns are read from the real table.
 */
function shared(kind: AssetKind): typeof s.vehicles {
  return (kind === 'vehicle' ? s.vehicles : s.trailers) as unknown as typeof s.vehicles;
}

export async function orgTimezone(tx: Tx, orgId: string): Promise<string> {
  const [o] = await tx
    .select({ tz: s.organisations.timezone })
    .from(s.organisations)
    .where(eq(s.organisations.id, orgId));
  return o?.tz ?? 'Africa/Johannesburg';
}

// ---- Lists and detail -------------------------------------------------------------------------

export interface AssetRow {
  id: string;
  registration: string;
  fleetNumber: string | null;
  /** Vehicle kind or trailer type. */
  type: string;
  make: string | null;
  model: string | null;
  ownership: Ownership;
  subcontractorName: string | null;
  homeDepotName: string | null;
  availability: Availability;
  isSample: boolean;
  archivedAt: Date | null;
}

/**
 * An availability filter: one state, or `not_operational` for in maintenance and out of service
 * together (the dashboard's "Not operational" figure opens exactly that).
 */
export type AvailabilityFilter = Availability | 'not_operational';

export interface AssetListOptions {
  q?: string;
  availability?: AvailabilityFilter;
  ownership?: Ownership;
  homeDepotId?: string;
  archived?: ArchiveFilter;
}

/** Fleet roles see everything; Finance (`fleet.costs.view`) sees the list, for costs. */
function assertCanList(ctx: TenantContext): void {
  if (!can(ctx, 'fleet.view') && !can(ctx, 'fleet.costs.view')) assertCan(ctx, 'fleet.view');
}

export async function listAssets(
  ctx: TenantContext,
  kind: AssetKind,
  opts: AssetListOptions = {},
): Promise<AssetRow[]> {
  assertCanList(ctx);
  const t = shared(kind);
  const depot = alias(s.locations, 'depot');
  return withTenant(ctx, async (tx) => {
    const where: (SQL | undefined)[] = [archiveWhere(t.archivedAt, opts.archived ?? 'active')];
    if (opts.q?.trim()) {
      const p = likePattern(opts.q);
      const key = likePattern(opts.q.toUpperCase().replace(/[^A-Z0-9]/g, ''));
      where.push(
        or(ilike(t.registrationKey, key), ilike(t.fleetNumber, p), ilike(t.make, p), ilike(t.model, p)),
      );
    }
    if (opts.availability === 'not_operational') where.push(ne(t.availability, 'available'));
    else if (opts.availability) where.push(eq(t.availability, opts.availability));
    if (opts.ownership) where.push(eq(t.ownership, opts.ownership));
    if (opts.homeDepotId) where.push(eq(t.homeDepotId, idOrNotFound(opts.homeDepotId, 'depot')));
    const typeCol = kind === 'vehicle' ? s.vehicles.kind : s.trailers.trailerType;
    const rows = await tx
      .select({
        id: t.id,
        registration: t.registration,
        fleetNumber: t.fleetNumber,
        type: typeCol,
        make: t.make,
        model: t.model,
        ownership: t.ownership,
        subcontractorName: s.subcontractors.name,
        homeDepotName: depot.name,
        availability: t.availability,
        isSample: t.isSample,
        archivedAt: t.archivedAt,
      })
      .from(t)
      .leftJoin(
        s.subcontractors,
        and(
          eq(s.subcontractors.organisationId, t.organisationId),
          eq(s.subcontractors.id, t.subcontractorId),
        ),
      )
      .leftJoin(depot, and(eq(depot.organisationId, t.organisationId), eq(depot.id, t.homeDepotId)))
      .where(and(...where))
      .orderBy(asc(t.fleetNumber), asc(t.registrationKey))
      .limit(1000);
    return rows as AssetRow[];
  });
}

export interface AssetDetail extends AssetRow {
  kind: AssetKind;
  year: number | null;
  colour: string | null;
  vin: string | null;
  subcontractorId: string | null;
  homeDepotId: string | null;
  payloadKg: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  archiveReason: string | null;
  /** Vehicles only. */
  vehicleKind?: string;
  gvmKg?: number | null;
  trackerReference?: string | null;
  /** Trailers only. */
  trailerType?: string;
  axles?: number | null;
  tareKg?: number | null;
  containerFits?: string[];
  reeferPower?: boolean;
  /** Derived from trips from M3; until then always idle. */
  activity: 'idle';
}

export async function getAsset(ctx: TenantContext, kind: AssetKind, id: string): Promise<AssetDetail> {
  assertCan(ctx, 'fleet.view');
  const assetId = idOrNotFound(id, WHAT[kind]);
  return withTenant(ctx, async (tx) => {
    const depot = alias(s.locations, 'depot');
    const t = kind === 'vehicle' ? s.vehicles : s.trailers;
    const [row] = await tx
      .select({ a: t, subcontractorName: s.subcontractors.name, homeDepotName: depot.name })
      .from(t)
      .leftJoin(
        s.subcontractors,
        and(
          eq(s.subcontractors.organisationId, t.organisationId),
          eq(s.subcontractors.id, t.subcontractorId),
        ),
      )
      .leftJoin(depot, and(eq(depot.organisationId, t.organisationId), eq(depot.id, t.homeDepotId)))
      .where(and(eq(t.organisationId, ctx.orgId), eq(t.id, assetId)));
    if (!row) throw new NotFoundError(WHAT[kind]);
    const a = row.a as typeof s.vehicles.$inferSelect & Partial<typeof s.trailers.$inferSelect>;
    return {
      kind,
      id: a.id,
      registration: a.registration,
      fleetNumber: a.fleetNumber,
      type: kind === 'vehicle' ? a.kind : a.trailerType!,
      make: a.make,
      model: a.model,
      year: a.year,
      colour: a.colour,
      vin: a.vin,
      ownership: a.ownership,
      subcontractorId: a.subcontractorId,
      subcontractorName: row.subcontractorName,
      homeDepotId: a.homeDepotId,
      homeDepotName: row.homeDepotName,
      payloadKg: a.payloadKg,
      notes: a.notes,
      availability: a.availability,
      isSample: a.isSample,
      archivedAt: a.archivedAt,
      archiveReason: a.archiveReason,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      activity: 'idle',
      ...(kind === 'vehicle'
        ? { vehicleKind: a.kind, gvmKg: a.gvmKg, trackerReference: a.trackerReference }
        : {
            trailerType: a.trailerType,
            axles: a.axles,
            tareKg: a.tareKg,
            containerFits: a.containerFits,
            reeferPower: a.reeferPower,
          }),
    };
  });
}

// ---- Create and edit --------------------------------------------------------------------------

const UNIQUE: Record<AssetKind, Record<string, [string, string]>> = {
  vehicle: {
    vehicles_org_registration: ['registration', 'An active vehicle already has this registration.'],
    vehicles_org_fleet_number: ['fleetNumber', 'An active vehicle already has this fleet number.'],
  },
  trailer: {
    trailers_org_registration: ['registration', 'An active trailer already has this registration.'],
    trailers_org_fleet_number: ['fleetNumber', 'An active trailer already has this fleet number.'],
  },
};

function vehicleValues(v: VehicleInput) {
  return {
    registration: v.registration,
    registrationKey: v.registrationKey,
    fleetNumber: v.fleetNumber,
    kind: v.kind,
    make: v.make,
    model: v.model,
    year: v.year,
    colour: v.colour,
    vin: v.vin,
    ownership: v.ownership,
    subcontractorId: v.subcontractorId,
    homeDepotId: v.homeDepotId,
    gvmKg: v.gvmKg,
    payloadKg: v.payloadKg,
    trackerReference: v.trackerReference,
    notes: v.notes,
  };
}

function trailerValues(v: TrailerInput) {
  return {
    registration: v.registration,
    registrationKey: v.registrationKey,
    fleetNumber: v.fleetNumber,
    trailerType: v.trailerType,
    make: v.make,
    model: v.model,
    year: v.year,
    colour: v.colour,
    vin: v.vin,
    ownership: v.ownership,
    subcontractorId: v.subcontractorId,
    homeDepotId: v.homeDepotId,
    axles: v.axles,
    tareKg: v.tareKg,
    payloadKg: v.payloadKg,
    containerFits: v.containerFits,
    reeferPower: v.reeferPower,
    notes: v.notes,
  };
}

/**
 * Where M10 checks the plan's active-vehicle limit: creating, restoring or importing a billable
 * vehicle, or changing a subcontracted one to owned or leased. Nothing is enforced before plan
 * data exists (M2 decision Q-A); this is the one place to add it.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the seam M10 fills
async function checkVehicleLimit(_tx: Tx, _orgId: string, _adding: number): Promise<void> {}

const isBillable = (v: { ownership: Ownership }) => v.ownership !== 'subcontracted';

export interface SaveResult {
  id: string;
  /** Saved, but worth a second look. */
  warnings: string[];
}

export async function createAsset(
  ctx: TenantContext,
  kind: AssetKind,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<SaveResult> {
  assertCan(ctx, 'fleet.manage');
  const checked = kind === 'vehicle' ? valid(checkVehicle(raw)) : valid(checkTrailer(raw));
  return withTenant(ctx, async (tx) => {
    const id = await insertAsset(tx, ctx, kind, checked.value, { sourceType: 'web' });
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: `${kind}.created`,
      targetType: kind,
      targetId: id,
      details: { registration: checked.value.registration },
      ip: meta.ip,
    });
    return { id, warnings: checked.warnings };
  });
}

/** Shared by create and import. Checks references and the plan-limit seam; maps unique violations. */
export async function insertAsset(
  tx: Tx,
  ctx: TenantContext,
  kind: AssetKind,
  value: VehicleInput | TrailerInput,
  source: { sourceType: SourceType; importBatchId?: string },
): Promise<string> {
  await assertDepot(tx, ctx.orgId, value.homeDepotId);
  await assertSubcontractor(tx, ctx.orgId, value.subcontractorId);
  if (kind === 'vehicle' && isBillable(value)) await checkVehicleLimit(tx, ctx.orgId, 1);
  const now = clock.now();
  const common = {
    organisationId: ctx.orgId,
    importBatchId: source.importBatchId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  const insert =
    kind === 'vehicle'
      ? tx
          .insert(s.vehicles)
          .values({ ...common, ...vehicleValues(value as VehicleInput) })
          .returning({ id: s.vehicles.id })
      : tx
          .insert(s.trailers)
          .values({ ...common, ...trailerValues(value as TrailerInput) })
          .returning({ id: s.trailers.id });
  const [row] = await insert.catch((e) => uniqueViolation(e, UNIQUE[kind]));
  return row!.id;
}

async function lockAsset(tx: Tx, kind: AssetKind, orgId: string, id: string) {
  const t = shared(kind);
  const [row] = await tx
    .select()
    .from(t)
    .where(and(eq(t.organisationId, orgId), eq(t.id, id)))
    .for('update');
  if (!row) throw new NotFoundError(WHAT[kind]);
  return row as typeof s.vehicles.$inferSelect & Partial<typeof s.trailers.$inferSelect>;
}

/** Replaces every field: the edit form sends them all (an empty or missing field is cleared). */
export async function updateAsset(
  ctx: TenantContext,
  kind: AssetKind,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ warnings: string[] }> {
  assertCan(ctx, 'fleet.manage');
  const assetId = idOrNotFound(id, WHAT[kind]);
  const checked = kind === 'vehicle' ? valid(checkVehicle(raw)) : valid(checkTrailer(raw));
  await withTenant(ctx, async (tx) => {
    const before = await lockAsset(tx, kind, ctx.orgId, assetId);
    if (before.archivedAt) throw new ConflictError(`Restore this ${WHAT[kind]} before editing it.`);
    await assertDepot(tx, ctx.orgId, checked.value.homeDepotId);
    await assertSubcontractor(tx, ctx.orgId, checked.value.subcontractorId);
    if (kind === 'vehicle' && !isBillable(before) && isBillable(checked.value))
      await checkVehicleLimit(tx, ctx.orgId, 1);
    const after =
      kind === 'vehicle'
        ? vehicleValues(checked.value as VehicleInput)
        : trailerValues(checked.value as TrailerInput);
    const diff = changes(before, after);
    if (!diff.changed.length) return;
    const t = kind === 'vehicle' ? s.vehicles : s.trailers;
    await tx
      .update(t)
      .set({ ...after, updatedAt: clock.now() } as never)
      .where(and(eq(t.organisationId, ctx.orgId), eq(t.id, assetId)))
      .catch((e) => uniqueViolation(e, UNIQUE[kind]));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: `${kind}.updated`,
      targetType: kind,
      targetId: assetId,
      details: diff,
      ip: meta.ip,
    });
  });
  return { warnings: checked.warnings };
}

// ---- Availability and archive (events) --------------------------------------------------------

/** Insert an event; false when its idempotency key was already used (a repeated submit). */
export async function insertStatusEvent(
  tx: Tx,
  orgId: string,
  subject: { vehicleId?: string; trailerId?: string; driverId?: string },
  e: {
    kind: StatusEventKind;
    fromValue: string | null;
    toValue: string | null;
    reason: string | null;
    sourceType: SourceType;
    sourceId?: string | null;
    actorUserId: string | null;
    eventTime: Date;
    idempotencyKey: string;
  },
): Promise<boolean> {
  const rows = await tx
    .insert(s.assetStatusEvents)
    .values({
      organisationId: orgId,
      vehicleId: subject.vehicleId ?? null,
      trailerId: subject.trailerId ?? null,
      driverId: subject.driverId ?? null,
      kind: e.kind,
      fromValue: e.fromValue,
      toValue: e.toValue,
      reason: e.reason,
      sourceType: e.sourceType,
      sourceId: e.sourceId ?? null,
      actorUserId: e.actorUserId,
      eventTime: e.eventTime,
      receivedTime: clock.now(),
      idempotencyKey: e.idempotencyKey,
    })
    .onConflictDoNothing()
    .returning({ id: s.assetStatusEvents.id });
  return rows.length > 0;
}

const subjectOf = (kind: AssetKind, id: string) =>
  kind === 'vehicle' ? { vehicleId: id } : { trailerId: id };

export async function setAvailability(
  ctx: TenantContext,
  kind: AssetKind,
  id: string,
  input: { availability: string; reason?: string; idempotencyKey?: string },
): Promise<void> {
  assertCan(ctx, 'fleet.manage');
  const assetId = idOrNotFound(id, WHAT[kind]);
  if (!(AVAILABILITIES as readonly string[]).includes(input.availability))
    throw new ValidationError('Choose the availability.', { availability: 'Choose the availability.' });
  const to = input.availability as Availability;
  const why = reasonText(input.reason, to !== 'available');
  await withTenant(ctx, async (tx) => {
    const before = await lockAsset(tx, kind, ctx.orgId, assetId);
    if (before.archivedAt) throw new ConflictError(`This ${WHAT[kind]} is archived.`);
    if (before.availability === to) return;
    const fresh = await insertStatusEvent(tx, ctx.orgId, subjectOf(kind, assetId), {
      kind: 'availability_changed',
      fromValue: before.availability,
      toValue: to,
      reason: why,
      sourceType: 'web',
      actorUserId: ctx.userId ?? null,
      eventTime: clock.now(),
      idempotencyKey: idempotencyKey(input.idempotencyKey),
    });
    if (!fresh) return;
    const t = shared(kind);
    await tx
      .update(t)
      .set({ availability: to, updatedAt: clock.now() })
      .where(and(eq(t.organisationId, ctx.orgId), eq(t.id, assetId)));
  });
}

/**
 * Reasons an asset can't be archived right now. M3 adds: on an active or planned trip (Review 03
 * M2 criterion 3). Archiving never touches a trip in progress.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the seam M3 fills
async function archiveBlockers(_tx: Tx, _kind: AssetKind, _id: string): Promise<string[]> {
  return [];
}

export async function setAssetArchived(
  ctx: TenantContext,
  kind: AssetKind,
  id: string,
  input: { archived: boolean; reason?: string; idempotencyKey?: string },
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'fleet.manage');
  const assetId = idOrNotFound(id, WHAT[kind]);
  const why = reasonText(input.reason, false);
  await withTenant(ctx, async (tx) => {
    const before = await lockAsset(tx, kind, ctx.orgId, assetId);
    if (Boolean(before.archivedAt) === input.archived) return;
    if (input.archived) {
      const blockers = await archiveBlockers(tx, kind, assetId);
      if (blockers.length) throw new ConflictError(blockers.join(' '), 'in_use');
    } else if (kind === 'vehicle' && isBillable(before)) {
      await checkVehicleLimit(tx, ctx.orgId, 1);
    }
    const now = clock.now();
    const fresh = await insertStatusEvent(tx, ctx.orgId, subjectOf(kind, assetId), {
      kind: input.archived ? 'archived' : 'restored',
      fromValue: null,
      toValue: null,
      reason: why,
      sourceType: 'web',
      actorUserId: ctx.userId ?? null,
      eventTime: now,
      idempotencyKey: idempotencyKey(input.idempotencyKey),
    });
    if (!fresh) return;
    const t = shared(kind);
    const restoreUnique: Record<string, [string, string]> = Object.fromEntries(
      Object.entries(UNIQUE[kind]).map(([k, [field]]) => [
        k,
        [
          field,
          `Another active ${WHAT[kind]} now has the same ${field === 'registration' ? 'registration' : 'fleet number'}. Change or archive it first.`,
        ],
      ]),
    );
    await tx
      .update(t)
      .set(
        input.archived
          ? { archivedAt: now, archivedBy: ctx.userId ?? null, archiveReason: why, updatedAt: now }
          : { archivedAt: null, archivedBy: null, archiveReason: null, updatedAt: now },
      )
      .where(and(eq(t.organisationId, ctx.orgId), eq(t.id, assetId)))
      .catch((e) => uniqueViolation(e, restoreUnique));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: `${kind}.${input.archived ? 'archived' : 'restored'}`,
      targetType: kind,
      targetId: assetId,
      details: { registration: before.registration, reason: why },
      ip: meta.ip,
    });
  });
}

export interface StatusEvent {
  id: string;
  kind: StatusEventKind;
  fromValue: string | null;
  toValue: string | null;
  reason: string | null;
  sourceType: SourceType;
  actorName: string | null;
  eventTime: Date;
  receivedTime: Date;
}

export async function statusHistory(
  tx: Tx,
  subject: { vehicleId?: string; trailerId?: string; driverId?: string },
): Promise<StatusEvent[]> {
  const e = s.assetStatusEvents;
  const where = subject.vehicleId
    ? eq(e.vehicleId, subject.vehicleId)
    : subject.trailerId
      ? eq(e.trailerId, subject.trailerId)
      : eq(e.driverId, subject.driverId!);
  return tx
    .select({
      id: e.id,
      kind: e.kind,
      fromValue: e.fromValue,
      toValue: e.toValue,
      reason: e.reason,
      sourceType: e.sourceType,
      actorName: s.users.name,
      eventTime: e.eventTime,
      receivedTime: e.receivedTime,
    })
    .from(e)
    .leftJoin(s.users, eq(s.users.id, e.actorUserId))
    .where(where)
    .orderBy(desc(e.eventTime), desc(e.receivedTime))
    .limit(200);
}

export async function listAssetStatusEvents(
  ctx: TenantContext,
  kind: AssetKind,
  id: string,
): Promise<StatusEvent[]> {
  assertCan(ctx, 'fleet.view');
  const assetId = idOrNotFound(id, WHAT[kind]);
  return withTenant(ctx, (tx) => statusHistory(tx, subjectOf(kind, assetId)));
}

// ---- Odometer ---------------------------------------------------------------------------------

export interface OdometerEntry extends OdometerReading {
  sourceType: SourceType;
  actorName: string | null;
  note: string | null;
  /** True when a later correction replaced this reading. */
  corrected: boolean;
}

async function readingsFor(tx: Tx, vehicleId: string): Promise<OdometerEntry[]> {
  const o = s.odometerReadings;
  const rows = await tx
    .select({
      id: o.id,
      readingKm: o.readingKm,
      readAt: o.readAt,
      receivedAt: o.receivedAt,
      rollbackReason: o.rollbackReason,
      correctsId: o.correctsId,
      sourceType: o.sourceType,
      actorName: s.users.name,
      note: o.note,
    })
    .from(o)
    .leftJoin(s.users, eq(s.users.id, o.actorUserId))
    .where(eq(o.vehicleId, vehicleId))
    .orderBy(desc(o.readAt), desc(o.receivedAt));
  const corrected = new Set(rows.map((r) => r.correctsId).filter(Boolean));
  return rows.map((r) => ({ ...r, corrected: corrected.has(r.id) }));
}

export async function listOdometerReadings(ctx: TenantContext, vehicleId: string): Promise<OdometerEntry[]> {
  assertCan(ctx, 'fleet.view');
  const id = idOrNotFound(vehicleId, 'vehicle');
  return withTenant(ctx, async (tx) => {
    const [v] = await tx.select({ id: s.vehicles.id }).from(s.vehicles).where(eq(s.vehicles.id, id));
    if (!v) throw new NotFoundError('vehicle');
    return readingsFor(tx, id);
  });
}

export async function addOdometerReading(
  ctx: TenantContext,
  vehicleId: string,
  input: {
    readingKm: string;
    /** `YYYY-MM-DDTHH:mm` in the organisation's time zone; empty means now. */
    readAt?: string;
    rollbackReason?: string;
    correctsId?: string;
    note?: string;
    idempotencyKey?: string;
  },
  meta: RequestMeta = {},
): Promise<{ id: string | null }> {
  assertCan(ctx, 'fleet.manage');
  const id = idOrNotFound(vehicleId, 'vehicle');
  const km = (input.readingKm ?? '').replace(/[\s,]/g, '');
  if (!/^\d{1,7}$/.test(km))
    throw new ValidationError('Enter the odometer reading in whole kilometres.', {
      readingKm: 'Enter the reading in whole kilometres.',
    });
  const reason = (input.rollbackReason ?? '').trim() || null;
  if (reason && !(ROLLBACK_REASONS as readonly string[]).includes(reason))
    throw new ValidationError('Choose why the reading went down.', { rollbackReason: 'Choose a reason.' });
  const note = (input.note ?? '').trim().slice(0, 300) || null;
  const correctsId = input.correctsId ? idOrNotFound(input.correctsId, 'reading') : null;

  return withTenant(ctx, async (tx) => {
    // Lock the vehicle so two readings for it can't interleave.
    const vehicle = await lockAsset(tx, 'vehicle', ctx.orgId, id);
    if (vehicle.archivedAt) throw new ConflictError('This vehicle is archived.');
    const tz = await orgTimezone(tx, ctx.orgId);
    const history = await readingsFor(tx, id);
    const now = clock.now();
    let readAt = now;
    if (correctsId) {
      const target = history.find((r) => r.id === correctsId);
      if (!target) throw new NotFoundError('reading');
      readAt = target.readAt;
    } else if (input.readAt?.trim()) {
      const parsed = zonedLocalToUtc(input.readAt, tz);
      if (!parsed)
        throw new ValidationError('Enter the date and time of the reading.', {
          readAt: 'Enter a date and time.',
        });
      readAt = parsed;
    }
    const problem = checkOdometerReading(
      history,
      { readingKm: Number(km), readAt, rollbackReason: reason as RollbackReason | null, correctsId },
      now,
      (d) => utcToZonedLocal(d, tz).replace('T', ' '),
    );
    if (problem) {
      const field =
        problem.code === 'needs_reason'
          ? 'rollbackReason'
          : problem.code === 'future'
            ? 'readAt'
            : 'readingKm';
      throw new ValidationError(problem.message, { [field]: problem.message });
    }
    const rows = await tx
      .insert(s.odometerReadings)
      .values({
        organisationId: ctx.orgId,
        vehicleId: id,
        readingKm: Number(km),
        readAt,
        receivedAt: now,
        sourceType: 'web',
        actorUserId: ctx.userId ?? null,
        idempotencyKey: idempotencyKey(input.idempotencyKey),
        rollbackReason: reason as RollbackReason | null,
        correctsId,
        note,
      })
      .onConflictDoNothing()
      .returning({ id: s.odometerReadings.id })
      .catch((e) =>
        uniqueViolation(e, {
          odometer_readings_corrects_once: ['correctsId', 'That reading has already been corrected.'],
        }),
      );
    if (rows[0] && (reason || correctsId))
      await recordAudit(tx, ctx.orgId, {
        actorUserId: ctx.userId ?? null,
        action: correctsId ? 'odometer.corrected' : 'odometer.rolled_back',
        targetType: 'vehicle',
        targetId: id,
        details: { readingKm: Number(km), reason, correctsId },
        ip: meta.ip,
      });
    return { id: rows[0]?.id ?? null };
  });
}

/** The latest reading that counts, for each vehicle given. */
export async function latestOdometer(ctx: TenantContext, vehicleIds: string[]): Promise<Map<string, number>> {
  const ids = vehicleIds.filter((v) => /^[0-9a-f-]{36}$/i.test(v));
  if (!ids.length || !can(ctx, 'fleet.view')) return new Map();
  return withTenant(ctx, async (tx) => {
    const o = s.odometerReadings;
    const rows = await tx
      .select({
        id: o.id,
        vehicleId: o.vehicleId,
        readingKm: o.readingKm,
        readAt: o.readAt,
        receivedAt: o.receivedAt,
        rollbackReason: o.rollbackReason,
        correctsId: o.correctsId,
      })
      .from(o)
      .where(inArray(o.vehicleId, ids));
    const byVehicle = new Map<string, OdometerReading[]>();
    for (const r of rows) byVehicle.set(r.vehicleId, [...(byVehicle.get(r.vehicleId) ?? []), r]);
    const out = new Map<string, number>();
    for (const [v, list] of byVehicle) {
      const last = effectiveReadings(list).at(-1);
      if (last) out.set(v, last.readingKm);
    }
    return out;
  });
}

// ---- Counting and pickers ---------------------------------------------------------------------

/** Owned or leased truck-tractors and rigids that aren't archived (doc 04 definition, Q2). M10 enforces. */
export async function countBillableVehicles(ctx: TenantContext): Promise<number> {
  return withTenant(ctx, async (tx) => {
    const [r] = await tx
      .select({ n: count() })
      .from(s.vehicles)
      .where(and(isNull(s.vehicles.archivedAt), ne(s.vehicles.ownership, 'subcontracted')));
    return r?.n ?? 0;
  });
}
