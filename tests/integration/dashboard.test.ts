// Dashboard counts (blueprint §10.6): tenant isolation, sample and archived rows left out, and each
// part read only by a viewer who may open the list it points to (left out, never shown as 0).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createAsset,
  createCustomer,
  createDriver,
  createLocation,
  dashboardCounts,
  setAssetArchived,
  setAvailability,
  addOdometerReading,
  type TenantContext,
} from '@/server/data';
import { asRole } from '../helpers/db';
import { newOwner } from '../helpers/auth';
import { as, tag } from '../helpers/master';

let ctx: TenantContext;
let ctxB: TenantContext;

beforeAll(async () => {
  ctx = await (await newOwner('Dashboard A')).ctx();
  ctxB = await (await newOwner('Dashboard B')).ctx();

  // A: two real vehicles (one in maintenance, one with an odometer reading), one archived, one sample.
  await createAsset(ctx, 'vehicle', { registration: `DA ${tag()}`, kind: 'rigid' });
  const v2 = await createAsset(ctx, 'vehicle', { registration: `DA ${tag()}`, kind: 'rigid' });
  await setAvailability(ctx, 'vehicle', v2.id, { availability: 'in_maintenance', reason: 'Brakes' });
  await addOdometerReading(ctx, v2.id, { readingKm: '1 000' });
  const archived = await createAsset(ctx, 'vehicle', { registration: `DA ${tag()}`, kind: 'rigid' });
  await setAssetArchived(ctx, 'vehicle', archived.id, { archived: true });
  const sample = await createAsset(ctx, 'vehicle', { registration: `DA ${tag()}`, kind: 'rigid' });
  await asRole('admin', (a) => a.query('update vehicles set is_sample = true where id = $1', [sample.id]));

  await createAsset(ctx, 'trailer', { registration: `DT ${tag()}`, trailerType: 'tautliner' });
  await createDriver(ctx, { fullName: 'Sample Driver', driverCode: tag('D'), phone: '082 000 0000' });
  await createCustomer(ctx, { name: `Customer ${tag()}`, accountCode: tag('AC') });
  await createLocation(ctx, { kind: 'depot', name: `Depot ${tag()}`, province: 'GP' });

  // B: records that must never show in A's counts.
  for (let i = 0; i < 3; i++) {
    const b = await createAsset(ctxB, 'vehicle', { registration: `DB ${tag()}`, kind: 'rigid' });
    await setAvailability(ctxB, 'vehicle', b.id, { availability: 'out_of_service', reason: 'Accident' });
  }
  await createDriver(ctxB, { fullName: 'Other Driver', driverCode: tag('D'), phone: '082 000 0001' });
  await createLocation(ctxB, { kind: 'depot', name: `Depot ${tag()}`, province: 'WC' });
});

describe('dashboardCounts', () => {
  it('counts only this company’s active, non-sample records', async () => {
    const c = await dashboardCounts(ctx);
    expect(c.records).toEqual({
      vehicles: 2,
      trailers: 1,
      drivers: 1,
      customers: 1,
      locations: 1,
      depots: 1,
    });
    expect(c.availability).toEqual({
      vehicle: { inMaintenance: 1, outOfService: 0 },
      trailer: { inMaintenance: 0, outOfService: 0 },
    });
    expect(c.vehiclesWithoutOdometer).toBe(1);
    expect(c.depotsWithoutPosition).toBe(1);
  });

  it('leaves out every part the viewer can’t open, instead of reporting 0', async () => {
    const driver = await dashboardCounts(as(ctx, 'driver'));
    expect(driver).toEqual({ records: {} });

    const finance = await dashboardCounts(as(ctx, 'finance'));
    expect(finance.records.vehicles).toBe(2);
    expect(finance.vehiclesWithoutOdometer).toBeUndefined();
    expect(finance.depotsWithoutPosition).toBeUndefined();

    const viewer = await dashboardCounts(as(ctx, 'customer_viewer'));
    expect(viewer.availability).toBeUndefined();
    expect(viewer.records.vehicles).toBeUndefined();
    expect(viewer.records.drivers).toBeUndefined();
  });

  it('B’s view counts only B', async () => {
    const c = await dashboardCounts(ctxB);
    expect(c.records.vehicles).toBe(3);
    expect(c.records.drivers).toBe(1);
    expect(c.availability?.vehicle).toEqual({ inMaintenance: 0, outOfService: 3 });
  });
});
