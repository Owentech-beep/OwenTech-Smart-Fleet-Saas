// Locations (depots, terminals, customer sites...), customers and subcontractors (M2).
import 'server-only';
import { and, asc, count, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { STARTER_TERMINALS, type LocationKind } from '../../domain/master-data';
import {
  checkCustomer,
  checkLocation,
  checkSubcontractor,
  type CustomerInput,
  type LocationInput,
  type SubcontractorInput,
} from '../../domain/master-validation';
import { ConflictError, NotFoundError } from '../errors';
import type { Tx } from './db';
import { clock, recordAudit, type RequestMeta } from './internal';
import {
  assertCustomer,
  changes,
  idOrNotFound,
  reasonText,
  uniqueViolation,
  valid,
  type ArchiveFilter,
} from './master-common';
import * as s from './schema';
import { assertCan, can, withTenant, type TenantContext } from './tenant';

type Raw = Record<string, string | undefined>;

/** `%` and `_` typed by a person are literal characters, not wildcards. */
export function likePattern(q: string): string {
  return `%${q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function archiveWhere(col: AnyPgColumn, filter: ArchiveFilter): SQL | undefined {
  if (filter === 'active') return isNull(col);
  if (filter === 'archived') return isNotNull(col);
  return undefined;
}

// ---- Locations --------------------------------------------------------------------------------

export interface LocationRow {
  id: string;
  kind: LocationKind;
  name: string;
  code: string | null;
  city: string | null;
  province: string | null;
  country: string;
  customerId: string | null;
  customerName: string | null;
  /** Typed in by a person (never geocoded); both null when no map position is recorded. */
  latitude: string | null;
  longitude: string | null;
  isSample: boolean;
  archivedAt: Date | null;
}

export interface LocationDetail extends LocationRow {
  addressLine1: string | null;
  addressLine2: string | null;
  suburb: string | null;
  postalCode: string | null;
  notes: string | null;
  starterKey: string | null;
  archiveReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const locationRowColumns = {
  id: s.locations.id,
  kind: s.locations.kind,
  name: s.locations.name,
  code: s.locations.code,
  city: s.locations.city,
  province: s.locations.province,
  country: s.locations.country,
  customerId: s.locations.customerId,
  customerName: s.customers.name,
  latitude: s.locations.latitude,
  longitude: s.locations.longitude,
  isSample: s.locations.isSample,
  archivedAt: s.locations.archivedAt,
};

const customerJoin = and(
  eq(s.customers.organisationId, s.locations.organisationId),
  eq(s.customers.id, s.locations.customerId),
);

export async function listLocations(
  ctx: TenantContext,
  opts: {
    kinds?: readonly LocationKind[];
    q?: string;
    archived?: ArchiveFilter;
    /** Only locations with (or without) a typed-in map position. */
    position?: 'with' | 'without';
  } = {},
): Promise<LocationRow[]> {
  assertCan(ctx, 'locations.view');
  return withTenant(ctx, async (tx) => {
    const where: (SQL | undefined)[] = [archiveWhere(s.locations.archivedAt, opts.archived ?? 'active')];
    if (opts.kinds?.length) where.push(inArray(s.locations.kind, [...opts.kinds]));
    // Latitude and longitude are null together (locations_coordinates), so one column decides.
    if (opts.position === 'with') where.push(isNotNull(s.locations.latitude));
    if (opts.position === 'without') where.push(isNull(s.locations.latitude));
    if (opts.q?.trim()) {
      const p = likePattern(opts.q);
      where.push(or(ilike(s.locations.name, p), ilike(s.locations.code, p), ilike(s.locations.city, p)));
    }
    return tx
      .select(locationRowColumns)
      .from(s.locations)
      .leftJoin(s.customers, customerJoin)
      .where(and(...where))
      .orderBy(asc(s.locations.kind), asc(s.locations.name))
      .limit(500);
  });
}

export async function getLocation(ctx: TenantContext, id: string): Promise<LocationDetail> {
  assertCan(ctx, 'locations.view');
  const locationId = idOrNotFound(id, 'place');
  return withTenant(ctx, async (tx) => {
    const [row] = await tx
      .select({
        ...locationRowColumns,
        addressLine1: s.locations.addressLine1,
        addressLine2: s.locations.addressLine2,
        suburb: s.locations.suburb,
        postalCode: s.locations.postalCode,
        notes: s.locations.notes,
        starterKey: s.locations.starterKey,
        archiveReason: s.locations.archiveReason,
        createdAt: s.locations.createdAt,
        updatedAt: s.locations.updatedAt,
      })
      .from(s.locations)
      .leftJoin(s.customers, customerJoin)
      .where(and(eq(s.locations.organisationId, ctx.orgId), eq(s.locations.id, locationId)));
    if (!row) throw new NotFoundError('place');
    return row;
  });
}

/** Customer sites belong to customers; every other kind of place to the locations permission. */
function assertCanManageKind(ctx: TenantContext, kind: LocationKind): void {
  assertCan(ctx, kind === 'customer_site' ? 'customers.manage' : 'locations.manage');
}

const LOCATION_UNIQUE = {
  locations_org_kind_name: ['name', 'There is already a place of this type with that name.'],
} as const satisfies Record<string, [string, string]>;

function locationValues(v: LocationInput) {
  return {
    kind: v.kind,
    name: v.name,
    code: v.code,
    addressLine1: v.addressLine1,
    addressLine2: v.addressLine2,
    suburb: v.suburb,
    city: v.city,
    province: v.province,
    country: v.country,
    postalCode: v.postalCode,
    latitude: v.latitude,
    longitude: v.longitude,
    customerId: v.customerId,
    notes: v.notes,
  };
}

export async function createLocation(
  ctx: TenantContext,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  const { value } = valid(checkLocation(raw));
  assertCanManageKind(ctx, value.kind);
  return withTenant(ctx, async (tx) => {
    await assertCustomer(tx, ctx.orgId, value.customerId);
    const now = clock.now();
    const [row] = await tx
      .insert(s.locations)
      .values({ organisationId: ctx.orgId, ...locationValues(value), createdAt: now, updatedAt: now })
      .returning({ id: s.locations.id })
      .catch((e) => uniqueViolation(e, LOCATION_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'location.created',
      targetType: 'location',
      targetId: row!.id,
      details: { kind: value.kind, name: value.name },
      ip: meta.ip,
    });
    return { id: row!.id };
  });
}

async function lockLocation(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select()
    .from(s.locations)
    .where(and(eq(s.locations.organisationId, orgId), eq(s.locations.id, id)))
    .for('update');
  if (!row) throw new NotFoundError('place');
  return row;
}

/** Replaces every field: the edit form sends them all (an empty or missing field is cleared). */
export async function updateLocation(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<void> {
  const locationId = idOrNotFound(id, 'place');
  const { value } = valid(checkLocation(raw));
  assertCanManageKind(ctx, value.kind);
  await withTenant(ctx, async (tx) => {
    const before = await lockLocation(tx, ctx.orgId, locationId);
    assertCanManageKind(ctx, before.kind);
    if (before.archivedAt) throw new ConflictError('Restore this place before editing it.');
    await assertCustomer(tx, ctx.orgId, value.customerId);
    const after = locationValues(value);
    const diff = changes(before, after);
    if (!diff.changed.length) return;
    await tx
      .update(s.locations)
      .set({ ...after, updatedAt: clock.now() })
      .where(and(eq(s.locations.organisationId, ctx.orgId), eq(s.locations.id, locationId)))
      .catch((e) => uniqueViolation(e, LOCATION_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'location.updated',
      targetType: 'location',
      targetId: locationId,
      details: diff,
      ip: meta.ip,
    });
  });
}

export async function setLocationArchived(
  ctx: TenantContext,
  id: string,
  archived: boolean,
  reason?: string,
  meta: RequestMeta = {},
): Promise<void> {
  const locationId = idOrNotFound(id, 'place');
  const why = reasonText(reason, false);
  await withTenant(ctx, async (tx) => {
    const before = await lockLocation(tx, ctx.orgId, locationId);
    assertCanManageKind(ctx, before.kind);
    if (Boolean(before.archivedAt) === archived) return;
    await tx
      .update(s.locations)
      .set(
        archived
          ? {
              archivedAt: clock.now(),
              archivedBy: ctx.userId ?? null,
              archiveReason: why,
              updatedAt: clock.now(),
            }
          : { archivedAt: null, archivedBy: null, archiveReason: null, updatedAt: clock.now() },
      )
      .where(and(eq(s.locations.organisationId, ctx.orgId), eq(s.locations.id, locationId)))
      .catch((e) =>
        uniqueViolation(e, {
          locations_org_kind_name: [
            'name',
            'Another active place of this type has the same name. Rename one first.',
          ],
        }),
      );
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: archived ? 'location.archived' : 'location.restored',
      targetType: 'location',
      targetId: locationId,
      details: { name: before.name, reason: why },
      ip: meta.ip,
    });
  });
}

/**
 * Add the starter list of SA container terminals (criterion 12). Each is added once, ever: a
 * renamed or archived starter terminal isn't added again.
 */
export async function addStarterTerminals(
  ctx: TenantContext,
  meta: RequestMeta = {},
): Promise<{ added: number }> {
  assertCan(ctx, 'locations.manage');
  return withTenant(ctx, async (tx) => {
    const now = clock.now();
    const rows = await tx
      .insert(s.locations)
      .values(
        STARTER_TERMINALS.map((t) => ({
          organisationId: ctx.orgId,
          kind: 'terminal' as const,
          name: t.name,
          city: t.city,
          province: t.province,
          country: 'ZA',
          starterKey: t.key,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .onConflictDoNothing()
      .returning({ id: s.locations.id });
    if (rows.length)
      await recordAudit(tx, ctx.orgId, {
        actorUserId: ctx.userId ?? null,
        action: 'location.starter_terminals_added',
        targetType: 'location',
        details: { added: rows.length },
        ip: meta.ip,
      });
    return { added: rows.length };
  });
}

/** Non-archived depots (plan-limit counting, M10 enforces). */
export async function countDepots(ctx: TenantContext): Promise<number> {
  return withTenant(ctx, async (tx) => {
    const [r] = await tx
      .select({ n: count() })
      .from(s.locations)
      .where(and(eq(s.locations.kind, 'depot'), isNull(s.locations.archivedAt)));
    return r?.n ?? 0;
  });
}

export interface Option {
  id: string;
  name: string;
  detail?: string | null;
}

/** Active places of the given kinds, for pickers. */
export async function locationOptions(ctx: TenantContext, kinds: readonly LocationKind[]): Promise<Option[]> {
  if (!can(ctx, 'locations.view')) return [];
  return withTenant(ctx, async (tx) =>
    tx
      .select({ id: s.locations.id, name: s.locations.name, detail: s.locations.city })
      .from(s.locations)
      .where(and(isNull(s.locations.archivedAt), inArray(s.locations.kind, [...kinds])))
      .orderBy(asc(s.locations.name)),
  );
}

// ---- Customers --------------------------------------------------------------------------------

export interface CustomerRow {
  id: string;
  name: string;
  accountCode: string | null;
  contactName: string | null;
  phone: string | null;
  siteCount: number;
  isSample: boolean;
  archivedAt: Date | null;
}

export interface CustomerDetail extends CustomerInput {
  id: string;
  isSample: boolean;
  archivedAt: Date | null;
  archiveReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  sites: LocationRow[];
}

export async function listCustomers(
  ctx: TenantContext,
  opts: { q?: string; archived?: ArchiveFilter } = {},
): Promise<CustomerRow[]> {
  assertCan(ctx, 'customers.view');
  return withTenant(ctx, async (tx) => {
    const where: (SQL | undefined)[] = [archiveWhere(s.customers.archivedAt, opts.archived ?? 'active')];
    if (opts.q?.trim()) {
      const p = likePattern(opts.q);
      where.push(or(ilike(s.customers.name, p), ilike(s.customers.accountCode, p)));
    }
    const sites = tx
      .select({ customerId: s.locations.customerId, n: count().as('n') })
      .from(s.locations)
      .where(and(isNotNull(s.locations.customerId), isNull(s.locations.archivedAt)))
      .groupBy(s.locations.customerId)
      .as('sites');
    return tx
      .select({
        id: s.customers.id,
        name: s.customers.name,
        accountCode: s.customers.accountCode,
        contactName: s.customers.contactName,
        phone: s.customers.phone,
        siteCount: sql<number>`coalesce(${sites.n}, 0)::int`,
        isSample: s.customers.isSample,
        archivedAt: s.customers.archivedAt,
      })
      .from(s.customers)
      .leftJoin(sites, eq(sites.customerId, s.customers.id))
      .where(and(...where))
      .orderBy(asc(s.customers.name))
      .limit(500);
  });
}

export async function getCustomer(ctx: TenantContext, id: string): Promise<CustomerDetail> {
  assertCan(ctx, 'customers.view');
  const customerId = idOrNotFound(id, 'customer');
  return withTenant(ctx, async (tx) => {
    const [c] = await tx
      .select()
      .from(s.customers)
      .where(and(eq(s.customers.organisationId, ctx.orgId), eq(s.customers.id, customerId)));
    if (!c) throw new NotFoundError('customer');
    const sites = await tx
      .select(locationRowColumns)
      .from(s.locations)
      .leftJoin(s.customers, customerJoin)
      .where(eq(s.locations.customerId, customerId))
      .orderBy(asc(s.locations.archivedAt), asc(s.locations.name));
    return {
      id: c.id,
      name: c.name,
      accountCode: c.accountCode,
      vatNumber: c.vatNumber,
      billingAddress: c.billingAddress,
      contactName: c.contactName,
      phone: c.phone,
      email: c.email,
      notes: c.notes,
      isSample: c.isSample,
      archivedAt: c.archivedAt,
      archiveReason: c.archiveReason,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      sites,
    };
  });
}

const CUSTOMER_UNIQUE = {
  customers_org_name: ['name', 'You already have a customer with that name.'],
  customers_org_account_code: ['accountCode', 'Another customer has that account code.'],
} as const satisfies Record<string, [string, string]>;

/** Contact details of a person at the customer: audited by field name only. */
const CONTACT_FIELDS = ['contactName', 'phone', 'email'] as const;

function customerValues(v: CustomerInput) {
  return {
    name: v.name,
    accountCode: v.accountCode,
    vatNumber: v.vatNumber,
    billingAddress: v.billingAddress,
    contactName: v.contactName,
    phone: v.phone,
    email: v.email,
    notes: v.notes,
  };
}

export async function createCustomer(
  ctx: TenantContext,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  assertCan(ctx, 'customers.manage');
  const { value } = valid(checkCustomer(raw));
  return withTenant(ctx, async (tx) => {
    const now = clock.now();
    const [row] = await tx
      .insert(s.customers)
      .values({ organisationId: ctx.orgId, ...customerValues(value), createdAt: now, updatedAt: now })
      .returning({ id: s.customers.id })
      .catch((e) => uniqueViolation(e, CUSTOMER_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'customer.created',
      targetType: 'customer',
      targetId: row!.id,
      details: { name: value.name },
      ip: meta.ip,
    });
    return { id: row!.id };
  });
}

async function lockCustomer(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select()
    .from(s.customers)
    .where(and(eq(s.customers.organisationId, orgId), eq(s.customers.id, id)))
    .for('update');
  if (!row) throw new NotFoundError('customer');
  return row;
}

export async function updateCustomer(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'customers.manage');
  const customerId = idOrNotFound(id, 'customer');
  const { value } = valid(checkCustomer(raw));
  await withTenant(ctx, async (tx) => {
    const before = await lockCustomer(tx, ctx.orgId, customerId);
    if (before.archivedAt) throw new ConflictError('Restore this customer before editing it.');
    const after = customerValues(value);
    const diff = changes(before, after, CONTACT_FIELDS);
    if (!diff.changed.length) return;
    await tx
      .update(s.customers)
      .set({ ...after, updatedAt: clock.now() })
      .where(and(eq(s.customers.organisationId, ctx.orgId), eq(s.customers.id, customerId)))
      .catch((e) => uniqueViolation(e, CUSTOMER_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'customer.updated',
      targetType: 'customer',
      targetId: customerId,
      details: diff,
      ip: meta.ip,
    });
  });
}

/** Archiving a customer keeps its sites and history. M3 adds: blocked while it has open orders. */
export async function setCustomerArchived(
  ctx: TenantContext,
  id: string,
  archived: boolean,
  reason?: string,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'customers.manage');
  const customerId = idOrNotFound(id, 'customer');
  const why = reasonText(reason, false);
  await withTenant(ctx, async (tx) => {
    const before = await lockCustomer(tx, ctx.orgId, customerId);
    if (Boolean(before.archivedAt) === archived) return;
    await tx
      .update(s.customers)
      .set(
        archived
          ? {
              archivedAt: clock.now(),
              archivedBy: ctx.userId ?? null,
              archiveReason: why,
              updatedAt: clock.now(),
            }
          : { archivedAt: null, archivedBy: null, archiveReason: null, updatedAt: clock.now() },
      )
      .where(and(eq(s.customers.organisationId, ctx.orgId), eq(s.customers.id, customerId)))
      .catch((e) =>
        uniqueViolation(e, {
          customers_org_name: ['name', 'Another active customer has the same name. Rename one first.'],
          customers_org_account_code: ['accountCode', 'Another active customer has the same account code.'],
        }),
      );
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: archived ? 'customer.archived' : 'customer.restored',
      targetType: 'customer',
      targetId: customerId,
      details: { name: before.name, reason: why },
      ip: meta.ip,
    });
  });
}

export async function customerOptions(ctx: TenantContext): Promise<Option[]> {
  if (!can(ctx, 'customers.view')) return [];
  return withTenant(ctx, async (tx) =>
    tx
      .select({ id: s.customers.id, name: s.customers.name, detail: s.customers.accountCode })
      .from(s.customers)
      .where(isNull(s.customers.archivedAt))
      .orderBy(asc(s.customers.name)),
  );
}

// ---- Subcontractors ---------------------------------------------------------------------------

export interface SubcontractorRow {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  vehicleCount: number;
  driverCount: number;
  isSample: boolean;
  archivedAt: Date | null;
}

export interface SubcontractorDetail extends SubcontractorInput {
  id: string;
  isSample: boolean;
  archivedAt: Date | null;
  archiveReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  vehicleCount: number;
  trailerCount: number;
  driverCount: number;
}

async function linkedCounts(tx: Tx, subcontractorId?: string) {
  const filter = (col: AnyPgColumn) => (subcontractorId ? eq(col, subcontractorId) : isNotNull(col));
  // One connection runs one query at a time, so these run in turn.
  const v = await tx
    .select({ id: s.vehicles.subcontractorId, n: count() })
    .from(s.vehicles)
    .where(and(isNull(s.vehicles.archivedAt), filter(s.vehicles.subcontractorId)))
    .groupBy(s.vehicles.subcontractorId);
  const tr = await tx
    .select({ id: s.trailers.subcontractorId, n: count() })
    .from(s.trailers)
    .where(and(isNull(s.trailers.archivedAt), filter(s.trailers.subcontractorId)))
    .groupBy(s.trailers.subcontractorId);
  const d = await tx
    .select({ id: s.drivers.subcontractorId, n: count() })
    .from(s.drivers)
    .where(and(isNull(s.drivers.archivedAt), filter(s.drivers.subcontractorId)))
    .groupBy(s.drivers.subcontractorId);
  const map = (rows: { id: string | null; n: number }[]) => new Map(rows.map((r) => [r.id!, r.n]));
  return { vehicles: map(v), trailers: map(tr), drivers: map(d) };
}

export async function listSubcontractors(
  ctx: TenantContext,
  opts: { q?: string; archived?: ArchiveFilter } = {},
): Promise<SubcontractorRow[]> {
  assertCan(ctx, 'subcontractors.view');
  return withTenant(ctx, async (tx) => {
    const where: (SQL | undefined)[] = [archiveWhere(s.subcontractors.archivedAt, opts.archived ?? 'active')];
    if (opts.q?.trim()) where.push(ilike(s.subcontractors.name, likePattern(opts.q)));
    const rows = await tx
      .select({
        id: s.subcontractors.id,
        name: s.subcontractors.name,
        contactName: s.subcontractors.contactName,
        phone: s.subcontractors.phone,
        isSample: s.subcontractors.isSample,
        archivedAt: s.subcontractors.archivedAt,
      })
      .from(s.subcontractors)
      .where(and(...where))
      .orderBy(asc(s.subcontractors.name))
      .limit(500);
    const counts = await linkedCounts(tx);
    return rows.map((r) => ({
      ...r,
      vehicleCount: (counts.vehicles.get(r.id) ?? 0) + (counts.trailers.get(r.id) ?? 0),
      driverCount: counts.drivers.get(r.id) ?? 0,
    }));
  });
}

export async function getSubcontractor(ctx: TenantContext, id: string): Promise<SubcontractorDetail> {
  assertCan(ctx, 'subcontractors.view');
  const subId = idOrNotFound(id, 'subcontractor');
  return withTenant(ctx, async (tx) => {
    const [c] = await tx
      .select()
      .from(s.subcontractors)
      .where(and(eq(s.subcontractors.organisationId, ctx.orgId), eq(s.subcontractors.id, subId)));
    if (!c) throw new NotFoundError('subcontractor');
    const counts = await linkedCounts(tx, subId);
    return {
      id: c.id,
      name: c.name,
      companyNumber: c.companyNumber,
      vatNumber: c.vatNumber,
      contactName: c.contactName,
      phone: c.phone,
      email: c.email,
      notes: c.notes,
      isSample: c.isSample,
      archivedAt: c.archivedAt,
      archiveReason: c.archiveReason,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      vehicleCount: counts.vehicles.get(subId) ?? 0,
      trailerCount: counts.trailers.get(subId) ?? 0,
      driverCount: counts.drivers.get(subId) ?? 0,
    };
  });
}

const SUBCONTRACTOR_UNIQUE = {
  subcontractors_org_name: ['name', 'You already have a subcontractor with that name.'],
} as const satisfies Record<string, [string, string]>;

function subcontractorValues(v: SubcontractorInput) {
  return {
    name: v.name,
    companyNumber: v.companyNumber,
    vatNumber: v.vatNumber,
    contactName: v.contactName,
    phone: v.phone,
    email: v.email,
    notes: v.notes,
  };
}

export async function createSubcontractor(
  ctx: TenantContext,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  assertCan(ctx, 'subcontractors.manage');
  const { value } = valid(checkSubcontractor(raw));
  return withTenant(ctx, async (tx) => {
    const now = clock.now();
    const [row] = await tx
      .insert(s.subcontractors)
      .values({ organisationId: ctx.orgId, ...subcontractorValues(value), createdAt: now, updatedAt: now })
      .returning({ id: s.subcontractors.id })
      .catch((e) => uniqueViolation(e, SUBCONTRACTOR_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'subcontractor.created',
      targetType: 'subcontractor',
      targetId: row!.id,
      details: { name: value.name },
      ip: meta.ip,
    });
    return { id: row!.id };
  });
}

async function lockSubcontractor(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select()
    .from(s.subcontractors)
    .where(and(eq(s.subcontractors.organisationId, orgId), eq(s.subcontractors.id, id)))
    .for('update');
  if (!row) throw new NotFoundError('subcontractor');
  return row;
}

export async function updateSubcontractor(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'subcontractors.manage');
  const subId = idOrNotFound(id, 'subcontractor');
  const { value } = valid(checkSubcontractor(raw));
  await withTenant(ctx, async (tx) => {
    const before = await lockSubcontractor(tx, ctx.orgId, subId);
    if (before.archivedAt) throw new ConflictError('Restore this subcontractor before editing it.');
    const after = subcontractorValues(value);
    const diff = changes(before, after, CONTACT_FIELDS);
    if (!diff.changed.length) return;
    await tx
      .update(s.subcontractors)
      .set({ ...after, updatedAt: clock.now() })
      .where(and(eq(s.subcontractors.organisationId, ctx.orgId), eq(s.subcontractors.id, subId)))
      .catch((e) => uniqueViolation(e, SUBCONTRACTOR_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'subcontractor.updated',
      targetType: 'subcontractor',
      targetId: subId,
      details: diff,
      ip: meta.ip,
    });
  });
}

/** Blocked while active vehicles, trailers or drivers still belong to the subcontractor. */
export async function setSubcontractorArchived(
  ctx: TenantContext,
  id: string,
  archived: boolean,
  reason?: string,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'subcontractors.manage');
  const subId = idOrNotFound(id, 'subcontractor');
  const why = reasonText(reason, false);
  await withTenant(ctx, async (tx) => {
    const before = await lockSubcontractor(tx, ctx.orgId, subId);
    if (Boolean(before.archivedAt) === archived) return;
    if (archived) {
      const counts = await linkedCounts(tx, subId);
      const v = (counts.vehicles.get(subId) ?? 0) + (counts.trailers.get(subId) ?? 0);
      const d = counts.drivers.get(subId) ?? 0;
      if (v || d)
        throw new ConflictError(
          `${v} vehicles or trailers and ${d} drivers still belong to this subcontractor. Archive them or change their ownership first.`,
          'in_use',
        );
    }
    await tx
      .update(s.subcontractors)
      .set(
        archived
          ? {
              archivedAt: clock.now(),
              archivedBy: ctx.userId ?? null,
              archiveReason: why,
              updatedAt: clock.now(),
            }
          : { archivedAt: null, archivedBy: null, archiveReason: null, updatedAt: clock.now() },
      )
      .where(and(eq(s.subcontractors.organisationId, ctx.orgId), eq(s.subcontractors.id, subId)))
      .catch((e) =>
        uniqueViolation(e, {
          subcontractors_org_name: [
            'name',
            'Another active subcontractor has the same name. Rename one first.',
          ],
        }),
      );
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: archived ? 'subcontractor.archived' : 'subcontractor.restored',
      targetType: 'subcontractor',
      targetId: subId,
      details: { name: before.name, reason: why },
      ip: meta.ip,
    });
  });
}

export async function subcontractorOptions(ctx: TenantContext): Promise<Option[]> {
  if (!can(ctx, 'subcontractors.view') && !can(ctx, 'fleet.manage')) return [];
  return withTenant(ctx, async (tx) =>
    tx
      .select({ id: s.subcontractors.id, name: s.subcontractors.name })
      .from(s.subcontractors)
      .where(isNull(s.subcontractors.archivedAt))
      .orderBy(asc(s.subcontractors.name)),
  );
}
