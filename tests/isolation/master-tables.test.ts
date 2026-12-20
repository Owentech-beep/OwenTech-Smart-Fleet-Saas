// Tenant isolation and history rules for the M2 master-data tables, as raw SQL run by app_rw (the
// web app's database role). Data-function IDOR tests live with each module's integration tests.
import { beforeAll, describe, expect, it } from 'vitest';
import { asRole } from '../helpers/db';
import { newOwner, type TestOwner } from '../helpers/auth';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw rows in a test
type Row = Record<string, any>;
type Q = (sql: string, p?: unknown[]) => Promise<Row[]>;

const MASTER_TABLES = [
  'subcontractors',
  'customers',
  'locations',
  'import_batches',
  'vehicles',
  'trailers',
  'drivers',
  'document_types',
  'documents',
  'odometer_readings',
  'asset_status_events',
];
const APPEND_ONLY = ['import_batches', 'odometer_readings', 'asset_status_events'];

/** Run SQL as app_rw in one transaction with the organisation context set. Commits unless `rollback`. */
async function asTenant<T>(orgId: string | null, fn: (q: Q) => Promise<T>, rollback = true): Promise<T> {
  return asRole('app', async (c) => {
    await c.query('begin');
    let ok = false;
    try {
      if (orgId) await c.query(`select set_config('app.org_id', $1, true)`, [orgId]);
      const result = await fn(async (sql, p) => {
        await c.query('savepoint q');
        try {
          const rows = (await c.query(sql, p)).rows;
          await c.query('release savepoint q');
          return rows;
        } catch (e) {
          await c.query('rollback to savepoint q');
          throw e;
        }
      });
      ok = true;
      return result;
    } finally {
      await c.query(ok && !rollback ? 'commit' : 'rollback');
    }
  });
}

interface Fixture {
  depot: string;
  customer: string;
  subcontractor: string;
  vehicle: string;
  trailer: string;
  driver: string;
  vehicleDocType: string;
  driverDocType: string;
  document: string;
  reading: string;
  event: string;
  batch: string;
}

/** One of everything, committed under the organisation's own context. */
async function seed(orgId: string, tag: string): Promise<Fixture> {
  return asTenant(
    orgId,
    async (q) => {
      const one = async (sql: string, p: unknown[] = []) => (await q(sql, [orgId, ...p]))[0]!.id as string;
      const depot = await one(
        `insert into locations (organisation_id, kind, name, province) values ($1, 'depot', $2, 'KZN') returning id`,
        [`Depot ${tag}`],
      );
      const customer = await one(
        `insert into customers (organisation_id, name) values ($1, $2) returning id`,
        [`Customer ${tag}`],
      );
      const subcontractor = await one(
        `insert into subcontractors (organisation_id, name) values ($1, $2) returning id`,
        [`Sub ${tag}`],
      );
      const batch = await one(
        `insert into import_batches (organisation_id, kind, file_name, total_rows, imported_rows, skipped_rows, idempotency_key)
         values ($1, 'vehicles', 'fleet.csv', 1, 1, 0, $2) returning id`,
        [`batch-${tag}`],
      );
      const vehicle = await one(
        `insert into vehicles (organisation_id, registration, registration_key, kind, home_depot_id, import_batch_id)
         values ($1, 'ND 123-456', 'ND123456', 'truck_tractor', $2, $3) returning id`,
        [depot, batch],
      );
      const trailer = await one(
        `insert into trailers (organisation_id, registration, registration_key, trailer_type, container_fits)
         values ($1, 'ND 654-321', 'ND654321', 'skeletal_40', '{1x40,2x20}') returning id`,
      );
      const driver = await one(
        `insert into drivers (organisation_id, full_name, driver_code, phone) values ($1, 'Sipho Dlamini', 'D001', '+27821234567') returning id`,
      );
      const vehicleDocType = await one(
        `insert into document_types (organisation_id, name, applies_to) values ($1, 'Fixture vehicle doc', 'vehicle') returning id`,
      );
      const driverDocType = await one(
        `insert into document_types (organisation_id, name, applies_to) values ($1, 'Fixture driver doc', 'driver') returning id`,
      );
      const document = await one(
        `insert into documents (organisation_id, document_type_id, subject_kind, vehicle_id, expires_on)
         values ($1, $2, 'vehicle', $3, '2027-01-31') returning id`,
        [vehicleDocType, vehicle],
      );
      const reading = await one(
        `insert into odometer_readings (organisation_id, vehicle_id, reading_km, read_at, source_type, idempotency_key)
         values ($1, $2, 120000, now(), 'web', $3) returning id`,
        [vehicle, `odo-${tag}`],
      );
      const event = await one(
        `insert into asset_status_events (organisation_id, vehicle_id, kind, from_value, to_value, source_type, event_time, idempotency_key)
         values ($1, $2, 'availability_changed', 'available', 'in_maintenance', 'web', now(), $3) returning id`,
        [vehicle, `evt-${tag}`],
      );
      return {
        depot,
        customer,
        subcontractor,
        vehicle,
        trailer,
        driver,
        vehicleDocType,
        driverDocType,
        document,
        reading,
        event,
        batch,
      };
    },
    false,
  );
}

let a: TestOwner;
let b: TestOwner;
let fa: Fixture;
let fb: Fixture;

beforeAll(async () => {
  a = await newOwner('Master A');
  b = await newOwner('Master B');
  fa = await seed(a.orgId, 'A');
  fb = await seed(b.orgId, 'B');
});

describe('M2 tables as app_rw', () => {
  it('sees nothing in any master table with no context', async () => {
    await asTenant(null, async (q) => {
      for (const t of MASTER_TABLES)
        expect((await q(`select count(*)::int as n from ${t}`))[0]!.n, t).toBe(0);
    });
  });

  it('under A sees only A’s rows, and B’s IDs find nothing', async () => {
    await asTenant(a.orgId, async (q) => {
      for (const t of MASTER_TABLES) {
        const orgs = await q(`select distinct organisation_id from ${t}`);
        expect(
          orgs.map((r) => r.organisation_id),
          t,
        ).toEqual([a.orgId]);
      }
      expect(await q('select id from vehicles where id = $1', [fb.vehicle])).toEqual([]);
      expect(await q('select id from drivers where id = $1', [fb.driver])).toEqual([]);
      expect(await q('select id from documents where id = $1', [fb.document])).toEqual([]);
    });
  });

  it('under A cannot change B’s rows (updates match nothing)', async () => {
    await asTenant(a.orgId, async (q) => {
      expect(await q(`update vehicles set notes = 'x' where id = $1 returning id`, [fb.vehicle])).toEqual([]);
      expect(await q(`update drivers set notes = 'x' where id = $1 returning id`, [fb.driver])).toEqual([]);
      expect(await q(`update locations set name = 'x' where id = $1 returning id`, [fb.depot])).toEqual([]);
    });
  });

  it('under A cannot insert a row for B', async () => {
    await asTenant(a.orgId, async (q) => {
      await expect(
        q(`insert into customers (organisation_id, name) values ($1, 'Smuggled')`, [b.orgId]),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        q(
          `insert into vehicles (organisation_id, registration, registration_key, kind) values ($1, 'X', 'X', 'rigid')`,
          [b.orgId],
        ),
      ).rejects.toMatchObject({ code: '42501' });
    });
  });

  it('rejects A’s records that point at B’s records (composite foreign keys)', async () => {
    await asTenant(a.orgId, async (q) => {
      const fk = { code: '23503' };
      await expect(
        q(
          `insert into vehicles (organisation_id, registration, registration_key, kind, home_depot_id) values ($1, 'FK 1', 'FK1', 'rigid', $2)`,
          [a.orgId, fb.depot],
        ),
      ).rejects.toMatchObject(fk);
      await expect(
        q(
          `insert into vehicles (organisation_id, registration, registration_key, kind, ownership, subcontractor_id)
           values ($1, 'FK 2', 'FK2', 'rigid', 'subcontracted', $2)`,
          [a.orgId, fb.subcontractor],
        ),
      ).rejects.toMatchObject(fk);
      await expect(
        q(
          `insert into locations (organisation_id, kind, name, province, customer_id) values ($1, 'customer_site', 'Site', 'GP', $2)`,
          [a.orgId, fb.customer],
        ),
      ).rejects.toMatchObject(fk);
      await expect(
        q(
          `insert into documents (organisation_id, document_type_id, subject_kind, vehicle_id) values ($1, $2, 'vehicle', $3)`,
          [a.orgId, fb.vehicleDocType, fa.vehicle],
        ),
      ).rejects.toMatchObject(fk);
      await expect(
        q(
          `insert into documents (organisation_id, document_type_id, subject_kind, vehicle_id) values ($1, $2, 'vehicle', $3)`,
          [a.orgId, fa.vehicleDocType, fb.vehicle],
        ),
      ).rejects.toMatchObject(fk);
      await expect(
        q(
          `insert into odometer_readings (organisation_id, vehicle_id, reading_km, read_at, source_type, idempotency_key)
           values ($1, $2, 1, now(), 'web', 'fk-odo')`,
          [a.orgId, fb.vehicle],
        ),
      ).rejects.toMatchObject(fk);
      await expect(
        q(
          `insert into asset_status_events (organisation_id, driver_id, kind, source_type, event_time, idempotency_key)
           values ($1, $2, 'archived', 'web', now(), 'fk-evt')`,
          [a.orgId, fb.driver],
        ),
      ).rejects.toMatchObject(fk);
    });
  });

  it('rejects a document whose type is for a different kind of subject', async () => {
    await asTenant(a.orgId, async (q) => {
      // A driver document type on a vehicle: the (type, subject) composite key doesn't exist.
      await expect(
        q(
          `insert into documents (organisation_id, document_type_id, subject_kind, vehicle_id) values ($1, $2, 'vehicle', $3)`,
          [a.orgId, fa.driverDocType, fa.vehicle],
        ),
      ).rejects.toMatchObject({ code: '23503' });
      // Subject kind that doesn't match the ID column set.
      await expect(
        q(
          `insert into documents (organisation_id, document_type_id, subject_kind, vehicle_id) values ($1, $2, 'driver', $3)`,
          [a.orgId, fa.driverDocType, fa.vehicle],
        ),
      ).rejects.toMatchObject({ code: '23514' });
    });
  });

  it('cannot delete from any master table, even its own rows', async () => {
    await asTenant(a.orgId, async (q) => {
      for (const t of MASTER_TABLES)
        await expect(q(`delete from ${t}`), t).rejects.toMatchObject({ code: '42501' });
    });
  });

  it('cannot update the append-only history tables', async () => {
    await asTenant(a.orgId, async (q) => {
      for (const t of APPEND_ONLY)
        await expect(q(`update ${t} set organisation_id = organisation_id`), t).rejects.toMatchObject({
          code: '42501',
        });
    });
  });

  it('the history triggers stop even the table owner changing history', async () => {
    await asRole('migrator', async (c) => {
      await c.query('begin');
      try {
        for (const t of APPEND_ONLY) {
          await c.query('savepoint q');
          await expect(c.query(`delete from ${t} where false`), t).rejects.toThrow(/append-only/);
          await c.query('rollback to savepoint q');
        }
      } finally {
        await c.query('rollback');
      }
    });
  });

  it('keeps registrations unique per organisation among active vehicles only', async () => {
    // B already has ND123456; A may use it too (it does, in the fixture).
    await asTenant(a.orgId, async (q) => {
      await expect(
        q(
          `insert into vehicles (organisation_id, registration, registration_key, kind) values ($1, 'nd123456', 'ND123456', 'rigid')`,
          [a.orgId],
        ),
      ).rejects.toMatchObject({ code: '23505' });
      await q(`update vehicles set archived_at = now() where id = $1`, [fa.vehicle]);
      const [row] = await q(
        `insert into vehicles (organisation_id, registration, registration_key, kind) values ($1, 'ND 123 456', 'ND123456', 'rigid') returning id`,
        [a.orgId],
      );
      expect(row!.id).toBeTruthy();
    });
  });

  it('rejects malformed values the data layer should never send', async () => {
    await asTenant(a.orgId, async (q) => {
      const bad = { code: '23514' };
      await expect(
        q(
          `insert into vehicles (organisation_id, registration, registration_key, kind) values ($1, 'a b', 'a b', 'rigid')`,
          [a.orgId],
        ),
      ).rejects.toMatchObject(bad);
      await expect(
        q(
          `insert into vehicles (organisation_id, registration, registration_key, kind, ownership) values ($1, 'S1', 'S1', 'rigid', 'subcontracted')`,
          [a.orgId],
        ),
      ).rejects.toMatchObject(bad);
      await expect(
        q(
          `insert into drivers (organisation_id, full_name, driver_code, phone) values ($1, 'X', 'D9', '0821234567')`,
          [a.orgId],
        ),
      ).rejects.toMatchObject(bad);
      await expect(
        q(`insert into locations (organisation_id, kind, name) values ($1, 'customer_site', 'No customer')`, [
          a.orgId,
        ]),
      ).rejects.toMatchObject(bad);
      await expect(
        q(
          `insert into trailers (organisation_id, registration, registration_key, trailer_type, container_fits)
           values ($1, 'T9', 'T9', 'skeletal_20', '{3x20}')`,
          [a.orgId],
        ),
      ).rejects.toMatchObject(bad);
    });
  });
});
