// Counts for the dashboard (blueprint §10.6). Each part is read only when the viewer may open the
// list it points to; a part they can't open is left out (undefined), never reported as 0. Only
// active records count, and sample rows (is_sample) never do. Expired and expiring documents come
// from listExpiringDocuments, so the dashboard and that list can't disagree.
import 'server-only';
import { and, count, eq, isNull, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import * as s from './schema';
import { can, withTenant, type TenantContext } from './tenant';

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
      out.availability = {
        vehicle: await byAvailability(s.vehicles),
        trailer: await byAvailability(s.trailers),
      };
    }
    if (can(ctx, 'drivers.view')) out.records.drivers = await tally(s.drivers);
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
