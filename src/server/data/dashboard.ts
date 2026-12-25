// Counts for the dashboard (blueprint §10.6). Each part is read only when the viewer may open the
// list it points to; a part they can't open is left out (undefined), never reported as 0. Only
// active records count, and sample rows (is_sample) never do. Expired and expiring documents come
// from listExpiringDocuments, so the dashboard and that list can't disagree.
import 'server-only';
import { and, asc, count, desc, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { addDays, expiryStatus, type ExpiryStatus } from '../../domain/dates';
import type { Availability, LocationKind } from '../../domain/master-data';
import type { Tx } from './db';
import { expirySettings } from './documents';
import type { AssetKind } from './fleet';
import * as s from './schema';
import { assertCan, can, withTenant, type TenantContext } from './tenant';

export interface AvailabilityCounts {
  inMaintenance: number;
  outOfService: number;
}

export interface DashboardCounts {
  /** Active, non-sample records, by the list each opens. Undefined: the viewer can't open it. */
  records: {
    vehicles?: number;
    trailers?: number;
    drivers?: number;
    customers?: number;
    locations?: number;
    /** Depots only (also counted in locations), for the set-up checklist. */
    depots?: number;
  };
  /**
   * Active sample rows (is_sample), by the list each opens: shown beside a figure ("· 8 sample"),
   * never added to it. Undefined: the viewer can't open that list.
   */
  samples?: { vehicles?: number; trailers?: number; drivers?: number };
  /** Availability as set by a person (fleet.view or fleet.costs.view). */
  availability?: { vehicle: AvailabilityCounts; trailer: AvailabilityCounts };
  /** Active vehicles with no odometer reading recorded at all (fleet.manage). */
  vehiclesWithoutOdometer?: number;
  /** Active depots with no map position typed in (locations.manage). */
  depotsWithoutPosition?: number;
}

export async function dashboardCounts(ctx: TenantContext): Promise<DashboardCounts> {
  const canListFleet = can(ctx, 'fleet.view') || can(ctx, 'fleet.costs.view');
  return withTenant(ctx, async (tx) => {
    const out: DashboardCounts = { records: {} };
    /** Active and not a sample row. */
    const real = (t: { isSample: AnyPgColumn; archivedAt: AnyPgColumn }) =>
      and(isNull(t.archivedAt), eq(t.isSample, false));

    async function tally(
      t: typeof s.vehicles | typeof s.trailers | typeof s.drivers | typeof s.customers | typeof s.locations,
    ): Promise<number> {
      const [r] = await tx.select({ n: count() }).from(t).where(real(t));
      return r?.n ?? 0;
    }

    async function samples(t: typeof s.vehicles | typeof s.trailers | typeof s.drivers): Promise<number> {
      const [r] = await tx
        .select({ n: count() })
        .from(t)
        .where(and(isNull(t.archivedAt), eq(t.isSample, true)));
      return r?.n ?? 0;
    }

    async function byAvailability(t: typeof s.vehicles | typeof s.trailers): Promise<AvailabilityCounts> {
      const rows = await tx
        .select({ availability: t.availability, n: count() })
        .from(t)
        .where(real(t))
        .groupBy(t.availability);
      const n = (a: string) => rows.find((r) => r.availability === a)?.n ?? 0;
      return { inMaintenance: n('in_maintenance'), outOfService: n('out_of_service') };
    }

    if (canListFleet) {
      out.records.vehicles = await tally(s.vehicles);
      out.records.trailers = await tally(s.trailers);
      out.samples = { vehicles: await samples(s.vehicles), trailers: await samples(s.trailers) };
      out.availability = {
        vehicle: await byAvailability(s.vehicles),
        trailer: await byAvailability(s.trailers),
      };
    }
    if (can(ctx, 'drivers.view')) {
      out.records.drivers = await tally(s.drivers);
      out.samples = { ...out.samples, drivers: await samples(s.drivers) };
    }
    if (can(ctx, 'customers.view')) out.records.customers = await tally(s.customers);
    if (can(ctx, 'locations.view')) {
      out.records.locations = await tally(s.locations);
      const [d] = await tx
        .select({ n: count() })
        .from(s.locations)
        .where(and(real(s.locations), eq(s.locations.kind, 'depot')));
      out.records.depots = d?.n ?? 0;
    }

    if (can(ctx, 'fleet.manage')) {
      const v = s.vehicles;
      const o = s.odometerReadings;
      const [r] = await tx
        .select({ n: count() })
        .from(v)
        .where(
          and(
            real(v),
            sql`not exists (select 1 from ${o} where ${o.organisationId} = ${v.organisationId} and ${o.vehicleId} = ${v.id})`,
          ),
        );
      out.vehiclesWithoutOdometer = r?.n ?? 0;
    }
    if (can(ctx, 'locations.manage')) {
      const l = s.locations;
      const [r] = await tx
        .select({ n: count() })
        .from(l)
        .where(and(real(l), eq(l.kind, 'depot'), isNull(l.latitude)));
      out.depotsWithoutPosition = r?.n ?? 0;
    }
    return out;
  });
}

// ---- Next to act on (blueprint §18.2, §13.2) --------------------------------------------------

/** A vehicle or trailer as the hero draws and labels it: its recorded type and axles, nothing else. */
export interface DashboardAsset {
  kind: AssetKind;
  id: string;
  registration: string;
  fleetNumber: string | null;
  /** Vehicle kind or trailer type. */
  type: string;
  /** Trailers only, when recorded and with fleet.view; vehicles don't record axles (null). */
  axles: number | null;
  availability: Availability;
  isSample: boolean;
  updatedAt: Date;
}

export type ActionIssue =
  | {
      kind: 'document';
      typeName: string;
      expiresOn: string;
      /** Expired or due, from the company's own warning window. */
      status: ExpiryStatus;
      blocksDispatchWhenExpired: boolean;
    }
  | {
      kind: 'availability';
      availability: Exclude<Availability, 'available'>;
      /** When it was set (its latest event); null if no event records it, or without fleet.view. */
      since: Date | null;
      reason: string | null;
    };

export interface NextToActItem extends DashboardAsset {
  /** The record's most urgent recorded issue. */
  issue: ActionIssue;
  /** How many other recorded issues the record has (documents due or expired, availability). */
  otherIssues: number;
}

export interface NextToAct {
  /** Most urgent first; real records before sample records. At most 50. */
  items: NextToActItem[];
  /** With nothing to act on: the most recently updated active vehicle (else trailer), or null. */
  lastUpdated: DashboardAsset | null;
  warningDays: number;
}

const NEXT_LIMIT = 50;

/**
 * Vehicles and trailers ordered by their most urgent recorded issue: the oldest expired document
 * first, then the soonest due, then the longest out of service, then the longest in maintenance.
 * Each record appears once, with its most urgent issue. Same permissions as the vehicle and
 * trailer lists: `fleet.view` or `fleet.costs.view`; documents, axles, and when and why a record is not
 * operational only with `fleet.view` (Finance sees the lists without them). Active records only; sample records are included, flagged, after
 * every real one, and are never counted as the company's own (the page shows their Sample pill).
 */
export async function nextToAct(ctx: TenantContext): Promise<NextToAct> {
  if (!can(ctx, 'fleet.view') && !can(ctx, 'fleet.costs.view')) assertCan(ctx, 'fleet.view');
  const withDetail = can(ctx, 'fleet.view');
  return withTenant(ctx, async (tx) => {
    const settings = await expirySettings(tx, ctx.orgId);
    const until = addDays(settings.today, settings.warningDays);
    const key = (kind: AssetKind, id: string) => `${kind}:${id}`;
    const issues = new Map<string, { kind: AssetKind; id: string; list: ActionIssue[]; sample: boolean }>();
    const add = (kind: AssetKind, id: string, issue: ActionIssue, sample: boolean) => {
      const k = key(kind, id);
      const seen = issues.get(k);
      if (seen) {
        seen.list.push(issue);
        seen.sample ||= sample;
      } else issues.set(k, { kind, id, list: [issue], sample });
    };

    if (withDetail) {
      const d = s.documents;
      const docs = await tx
        .select({
          subject: d.subjectKind,
          vehicleId: d.vehicleId,
          trailerId: d.trailerId,
          expiresOn: d.expiresOn,
          isSample: d.isSample,
          name: s.documentTypes.name,
          blocks: s.documentTypes.blocksDispatchWhenExpired,
        })
        .from(d)
        .innerJoin(
          s.documentTypes,
          and(eq(s.documentTypes.organisationId, d.organisationId), eq(s.documentTypes.id, d.documentTypeId)),
        )
        .leftJoin(
          s.vehicles,
          and(eq(s.vehicles.organisationId, d.organisationId), eq(s.vehicles.id, d.vehicleId)),
        )
        .leftJoin(
          s.trailers,
          and(eq(s.trailers.organisationId, d.organisationId), eq(s.trailers.id, d.trailerId)),
        )
        .where(
          and(
            eq(d.organisationId, ctx.orgId),
            inArray(d.subjectKind, ['vehicle', 'trailer']),
            isNull(d.supersededAt),
            isNull(d.archivedAt),
            lte(d.expiresOn, until),
            or(
              and(eq(d.subjectKind, 'vehicle'), isNull(s.vehicles.archivedAt)),
              and(eq(d.subjectKind, 'trailer'), isNull(s.trailers.archivedAt)),
            ),
          ),
        )
        // Earliest expiry first: the oldest expired, then the soonest due.
        .orderBy(asc(d.expiresOn), asc(s.documentTypes.name));
      for (const r of docs) {
        const kind = r.subject as AssetKind;
        add(
          kind,
          (kind === 'vehicle' ? r.vehicleId : r.trailerId)!,
          {
            kind: 'document',
            typeName: r.name,
            expiresOn: r.expiresOn!,
            status: expiryStatus(r.expiresOn, settings.today, settings.warningDays),
            blocksDispatchWhenExpired: r.blocks,
          },
          r.isSample,
        );
      }
    }

    // Not operational, as set by a person. When and why come from the latest availability event, which
    // needs fleet.view like the record's own history: the reason is free text and can name a person.
    for (const kind of ['vehicle', 'trailer'] as const) {
      const t = kind === 'vehicle' ? s.vehicles : s.trailers;
      const down = await tx
        .select({ id: t.id, availability: t.availability })
        .from(t)
        .where(and(eq(t.organisationId, ctx.orgId), isNull(t.archivedAt), ne(t.availability, 'available')));
      if (!down.length) continue;
      const e = s.assetStatusEvents;
      const col = kind === 'vehicle' ? e.vehicleId : e.trailerId;
      const events = !withDetail
        ? []
        : await tx
            .select({ subjectId: col, toValue: e.toValue, reason: e.reason, eventTime: e.eventTime })
            .from(e)
            .where(
              and(
                eq(e.organisationId, ctx.orgId),
                eq(e.kind, 'availability_changed'),
                inArray(
                  col,
                  down.map((r) => r.id),
                ),
              ),
            )
            .orderBy(desc(e.eventTime));
      for (const r of down) {
        const latest = events.find((ev) => ev.subjectId === r.id);
        const current = latest?.toValue === r.availability ? latest : undefined;
        add(
          kind,
          r.id,
          {
            kind: 'availability',
            availability: r.availability as Exclude<Availability, 'available'>,
            since: current?.eventTime ?? null,
            reason: current?.reason ?? null,
          },
          false,
        );
      }
    }

    const assets = await readAssets(tx, ctx, [...issues.values()]);
    const rank = (i: ActionIssue): [number, number] =>
      i.kind === 'document'
        ? [0, Date.parse(`${i.expiresOn}T00:00:00Z`)]
        : [i.availability === 'out_of_service' ? 1 : 2, i.since?.getTime() ?? 0];
    const before = (a: ActionIssue, b: ActionIssue) => {
      const [ra, ta] = rank(a);
      const [rb, tb] = rank(b);
      return ra - rb || ta - tb;
    };
    const items: NextToActItem[] = [];
    for (const entry of issues.values()) {
      const asset = assets.get(key(entry.kind, entry.id));
      if (!asset) continue;
      const list = [...entry.list].sort(before);
      items.push({
        ...asset,
        isSample: asset.isSample || entry.sample,
        issue: list[0]!,
        otherIssues: list.length - 1,
      });
    }
    items.sort(
      (a, b) =>
        Number(a.isSample) - Number(b.isSample) ||
        before(a.issue, b.issue) ||
        a.registration.localeCompare(b.registration),
    );

    let lastUpdated: DashboardAsset | null = null;
    if (!items.length) {
      for (const kind of ['vehicle', 'trailer'] as const) {
        const t = kind === 'vehicle' ? s.vehicles : s.trailers;
        const [r] = await tx
          .select({ id: t.id })
          .from(t)
          .where(and(eq(t.organisationId, ctx.orgId), isNull(t.archivedAt)))
          .orderBy(asc(t.isSample), desc(t.updatedAt), asc(t.id))
          .limit(1);
        if (r) {
          lastUpdated = (await readAssets(tx, ctx, [{ kind, id: r.id }])).get(key(kind, r.id)) ?? null;
          break;
        }
      }
    }
    return { items: items.slice(0, NEXT_LIMIT), lastUpdated, warningDays: settings.warningDays };
  });
}

/** The drawing and label fields of the given vehicles and trailers, keyed `kind:id`. */
async function readAssets(
  tx: Tx,
  ctx: TenantContext,
  refs: { kind: AssetKind; id: string }[],
): Promise<Map<string, DashboardAsset>> {
  const out = new Map<string, DashboardAsset>();
  const orgId = ctx.orgId;
  const vehicleIds = refs.filter((r) => r.kind === 'vehicle').map((r) => r.id);
  const trailerIds = refs.filter((r) => r.kind === 'trailer').map((r) => r.id);
  if (vehicleIds.length) {
    const v = s.vehicles;
    const rows = await tx
      .select({
        id: v.id,
        registration: v.registration,
        fleetNumber: v.fleetNumber,
        type: v.kind,
        availability: v.availability,
        isSample: v.isSample,
        updatedAt: v.updatedAt,
      })
      .from(v)
      .where(and(eq(v.organisationId, orgId), inArray(v.id, vehicleIds)));
    for (const r of rows) out.set(`vehicle:${r.id}`, { kind: 'vehicle', axles: null, ...r });
  }
  if (trailerIds.length) {
    const t = s.trailers;
    const rows = await tx
      .select({
        id: t.id,
        registration: t.registration,
        fleetNumber: t.fleetNumber,
        type: t.trailerType,
        axles: t.axles,
        availability: t.availability,
        isSample: t.isSample,
        updatedAt: t.updatedAt,
      })
      .from(t)
      .where(and(eq(t.organisationId, orgId), inArray(t.id, trailerIds)));
    for (const r of rows)
      out.set(`trailer:${r.id}`, { kind: 'trailer', ...r, axles: can(ctx, 'fleet.view') ? r.axles : null });
  }
  return out;
}

// ---- Recently updated records (blueprint §9.14, §13.2) ----------------------------------------

export type RecentRecord =
  | DashboardAsset
  | { kind: 'driver'; id: string; fullName: string; driverCode: string; isSample: boolean; updatedAt: Date }
  | {
      kind: 'customer';
      id: string;
      name: string;
      accountCode: string | null;
      isSample: boolean;
      updatedAt: Date;
    }
  | {
      kind: 'location';
      id: string;
      name: string;
      locationKind: LocationKind;
      isSample: boolean;
      updatedAt: Date;
    };

/**
 * The most recently updated active vehicles, trailers, drivers, customers and locations, newest
 * first, read from the records themselves (their updated_at), not the audit log. Each kind is read
 * only if the viewer may list it, with the same permission as its list: vehicles and trailers
 * `fleet.view` or `fleet.costs.view`, drivers `drivers.view`, customers `customers.view`, locations
 * `locations.view`. A viewer who may list none of them gets an empty list. Drivers carry only what
 * every `drivers.view` holder sees on the drivers list (name and driver code), never contact
 * details or notes (rule 7). Sample rows are included and flagged.
 */
export async function recentlyUpdated(ctx: TenantContext, limit = 4): Promise<RecentRecord[]> {
  const n = Math.min(Math.max(Math.trunc(limit) || 1, 1), 12);
  const fleet = can(ctx, 'fleet.view') || can(ctx, 'fleet.costs.view');
  const drivers = can(ctx, 'drivers.view');
  const customers = can(ctx, 'customers.view');
  const locations = can(ctx, 'locations.view');
  if (!fleet && !drivers && !customers && !locations) return [];
  return withTenant(ctx, async (tx) => {
    const out: RecentRecord[] = [];
    const newest = <
      T extends {
        archivedAt: AnyPgColumn;
        updatedAt: AnyPgColumn;
        organisationId: AnyPgColumn;
        id: AnyPgColumn;
      },
    >(
      t: T,
    ) => ({
      where: and(eq(t.organisationId, ctx.orgId), isNull(t.archivedAt)),
      order: [desc(t.updatedAt), asc(t.id)] as const,
    });
    if (fleet) {
      for (const kind of ['vehicle', 'trailer'] as const) {
        const t = kind === 'vehicle' ? s.vehicles : s.trailers;
        const q = newest(t);
        const rows = await tx
          .select({ id: t.id })
          .from(t)
          .where(q.where)
          .orderBy(...q.order)
          .limit(n);
        const assets = await readAssets(
          tx,
          ctx,
          rows.map((r) => ({ kind, id: r.id })),
        );
        out.push(...assets.values());
      }
    }
    if (drivers) {
      const d = s.drivers;
      const q = newest(d);
      const rows = await tx
        .select({
          id: d.id,
          fullName: d.fullName,
          driverCode: d.driverCode,
          isSample: d.isSample,
          updatedAt: d.updatedAt,
        })
        .from(d)
        .where(q.where)
        .orderBy(...q.order)
        .limit(n);
      out.push(...rows.map((r) => ({ kind: 'driver' as const, ...r })));
    }
    if (customers) {
      const c = s.customers;
      const q = newest(c);
      const rows = await tx
        .select({
          id: c.id,
          name: c.name,
          accountCode: c.accountCode,
          isSample: c.isSample,
          updatedAt: c.updatedAt,
        })
        .from(c)
        .where(q.where)
        .orderBy(...q.order)
        .limit(n);
      out.push(...rows.map((r) => ({ kind: 'customer' as const, ...r })));
    }
    if (locations) {
      const l = s.locations;
      const q = newest(l);
      const rows = await tx
        .select({
          id: l.id,
          name: l.name,
          locationKind: l.kind,
          isSample: l.isSample,
          updatedAt: l.updatedAt,
        })
        .from(l)
        .where(q.where)
        .orderBy(...q.order)
        .limit(n);
      out.push(...rows.map((r) => ({ kind: 'location' as const, ...r })));
    }
    return out
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || a.id.localeCompare(b.id))
      .slice(0, n);
  });
}
