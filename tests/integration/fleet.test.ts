// M2: vehicles and trailers, availability and archive events, odometer history.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addOdometerReading,
  createAsset,
  createLocation,
  createSubcontractor,
  getAsset,
  latestOdometer,
  listAssetStatusEvents,
  listAssets,
  listOdometerReadings,
  setAssetArchived,
  setAvailability,
  setSubcontractorArchived,
  updateAsset,
  type TenantContext,
} from '@/server/data';
import { countBillableVehicles } from '@/server/data/fleet';
import { asRole } from '../helpers/db';
import { advance, newOwner, type TestOwner } from '../helpers/auth';
import { as, tag } from '../helpers/master';

let a: TestOwner;
let ctx: TenantContext;
let ctxB: TenantContext;
let depotId: string;

const reg = () => `ND ${tag()}`;

beforeAll(async () => {
  a = await newOwner('Fleet A');
  ctx = await a.ctx();
  ctxB = await (await newOwner('Fleet B')).ctx();
  depotId = (await createLocation(ctx, { kind: 'depot', name: 'Durban depot', province: 'KZN' })).id;
});

describe('vehicles', () => {
  it('creates a truck-tractor with its home depot and reads it back', async () => {
    const r = reg();
    const { id, warnings } = await createAsset(ctx, 'vehicle', {
      registration: r.toLowerCase(),
      fleetNumber: tag('H'),
      kind: 'truck_tractor',
      make: 'Volvo',
      model: 'FH 440',
      year: '2021',
      vin: 'YV2RT40A0LB123456',
      homeDepotId: depotId,
      gvmKg: '26 000',
      payloadKg: '34,000',
    });
    expect(warnings).toEqual([]);
    const v = await getAsset(ctx, 'vehicle', id);
    expect(v).toMatchObject({
      registration: r.toUpperCase(),
      type: 'truck_tractor',
      homeDepotName: 'Durban depot',
      gvmKg: 26000,
      payloadKg: 34000,
      availability: 'available',
      activity: 'idle',
      ownership: 'owned',
    });
  });

  it('warns about an unusual VIN but saves', async () => {
    const { warnings } = await createAsset(ctx, 'vehicle', {
      registration: reg(),
      kind: 'rigid',
      vin: 'OLD123',
    });
    expect(warnings[0]).toMatch(/17/);
  });

  it('rejects a duplicate registration however it is typed (criterion 2), and allows it in another company', async () => {
    const r = `CA ${tag()}`;
    await createAsset(ctx, 'vehicle', { registration: r, kind: 'rigid' });
    await expect(
      createAsset(ctx, 'vehicle', { registration: r.toLowerCase().replace(' ', '-'), kind: 'rigid' }),
    ).rejects.toMatchObject({ status: 400, fields: { registration: expect.stringMatching(/already/) } });
    await createAsset(ctxB, 'vehicle', { registration: r, kind: 'rigid' });
  });

  it('needs a subcontractor for a subcontracted vehicle, and only an active one of its own', async () => {
    await expect(
      createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid', ownership: 'subcontracted' }),
    ).rejects.toMatchObject({ fields: { subcontractorId: expect.any(String) } });
    const subB = await createSubcontractor(ctxB, { name: 'B haulage' });
    await expect(
      createAsset(ctx, 'vehicle', {
        registration: reg(),
        kind: 'rigid',
        ownership: 'subcontracted',
        subcontractorId: subB.id,
      }),
    ).rejects.toMatchObject({ status: 400, fields: { subcontractorId: expect.any(String) } });
    const sub = await createSubcontractor(ctx, { name: `Sub ${tag()}` });
    const { id } = await createAsset(ctx, 'vehicle', {
      registration: reg(),
      kind: 'rigid',
      ownership: 'subcontracted',
      subcontractorId: sub.id,
    });
    expect((await getAsset(ctx, 'vehicle', id)).subcontractorName).toMatch(/^Sub /);
    // The subcontractor can't be archived while the vehicle belongs to it.
    await expect(setSubcontractorArchived(ctx, sub.id, true)).rejects.toMatchObject({ status: 409 });
  });

  it('rejects a home depot that isn’t one of this company’s active depots', async () => {
    const terminal = await createLocation(ctx, { kind: 'terminal', name: `T ${tag()}`, province: 'KZN' });
    const depotB = await createLocation(ctxB, { kind: 'depot', name: 'B depot', province: 'GP' });
    for (const homeDepotId of [terminal.id, depotB.id])
      await expect(
        createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid', homeDepotId }),
      ).rejects.toMatchObject({ fields: { homeDepotId: expect.any(String) } });
  });

  it('edits a vehicle and keeps availability out of the edit form', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    const v = await getAsset(ctx, 'vehicle', id);
    await updateAsset(ctx, 'vehicle', id, {
      registration: v.registration,
      kind: 'rigid',
      colour: 'White',
      availability: 'out_of_service',
    });
    expect(await getAsset(ctx, 'vehicle', id)).toMatchObject({ colour: 'White', availability: 'available' });
  });

  it('records availability changes as events with a reason (criterion 6), once per submit', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    await expect(
      setAvailability(ctx, 'vehicle', id, { availability: 'in_maintenance' }),
    ).rejects.toMatchObject({
      fields: { reason: expect.any(String) },
    });
    const key = `avail-${tag()}`;
    await setAvailability(ctx, 'vehicle', id, {
      availability: 'in_maintenance',
      reason: 'Brakes',
      idempotencyKey: key,
    });
    await setAvailability(ctx, 'vehicle', id, {
      availability: 'in_maintenance',
      reason: 'Brakes',
      idempotencyKey: key,
    });
    await setAvailability(ctx, 'vehicle', id, { availability: 'available' });
    const events = await listAssetStatusEvents(ctx, 'vehicle', id);
    expect(events.map((e) => [e.fromValue, e.toValue, e.reason])).toEqual([
      ['in_maintenance', 'available', null],
      ['available', 'in_maintenance', 'Brakes'],
    ]);
    expect(events[0]).toMatchObject({ sourceType: 'web', actorName: 'Olwethu Owner' });
    expect(events[0]!.receivedTime).toBeInstanceOf(Date);
    expect((await getAsset(ctx, 'vehicle', id)).availability).toBe('available');
  });

  it('archives with an event, hides from lists, and restores (criterion 7)', async () => {
    const r = reg();
    const { id } = await createAsset(ctx, 'vehicle', { registration: r, kind: 'rigid' });
    await setAssetArchived(ctx, 'vehicle', id, { archived: true, reason: 'Sold' });
    expect((await listAssets(ctx, 'vehicle')).map((x) => x.id)).not.toContain(id);
    expect((await listAssets(ctx, 'vehicle', { archived: 'archived' })).map((x) => x.id)).toContain(id);
    await expect(
      setAvailability(ctx, 'vehicle', id, { availability: 'out_of_service', reason: 'x' }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(updateAsset(ctx, 'vehicle', id, { registration: r, kind: 'rigid' })).rejects.toMatchObject({
      status: 409,
    });
    // A new vehicle may now use the registration; restoring the old one then clashes.
    const replacement = await createAsset(ctx, 'vehicle', { registration: r, kind: 'rigid' });
    await expect(setAssetArchived(ctx, 'vehicle', id, { archived: false })).rejects.toMatchObject({
      status: 400,
      fields: { registration: expect.any(String) },
    });
    await setAssetArchived(ctx, 'vehicle', replacement.id, { archived: true });
    await setAssetArchived(ctx, 'vehicle', id, { archived: false });
    const kinds = (await listAssetStatusEvents(ctx, 'vehicle', id)).map((e) => e.kind);
    expect(kinds).toEqual(['restored', 'archived']);
  });

  it('searches registrations ignoring spaces and hyphens', async () => {
    const r = `GP ${tag()}-XY`;
    const { id } = await createAsset(ctx, 'vehicle', { registration: r, kind: 'rigid' });
    const key = r.replace(/[^A-Z0-9]/gi, '').toLowerCase();
    expect((await listAssets(ctx, 'vehicle', { q: key })).map((x) => x.id)).toContain(id);
  });

  it('counts owned and leased power units only (for M10)', async () => {
    const o = await newOwner('Billable');
    const c = await o.ctx();
    const sub = await createSubcontractor(c, { name: 'S' });
    await createAsset(c, 'vehicle', { registration: 'AA1', kind: 'truck_tractor' });
    await createAsset(c, 'vehicle', { registration: 'AA2', kind: 'rigid', ownership: 'leased' });
    await createAsset(c, 'vehicle', {
      registration: 'AA3',
      kind: 'rigid',
      ownership: 'subcontracted',
      subcontractorId: sub.id,
    });
    const gone = await createAsset(c, 'vehicle', { registration: 'AA4', kind: 'rigid' });
    await createAsset(c, 'trailer', { registration: 'TT1', trailerType: 'tri_axle' });
    await setAssetArchived(c, 'vehicle', gone.id, { archived: true });
    expect(await countBillableVehicles(c)).toBe(2);
  });
});

describe('trailers', () => {
  it('creates a skeletal trailer with container fits and reefer power', async () => {
    const { id } = await createAsset(ctx, 'trailer', {
      registration: reg(),
      trailerType: 'skeletal_combo',
      axles: '3',
      containerFits: '1x40, 2x20',
      reeferPower: 'on',
    });
    expect(await getAsset(ctx, 'trailer', id)).toMatchObject({
      type: 'skeletal_combo',
      axles: 3,
      containerFits: ['1x40', '2x20'],
      reeferPower: true,
    });
    await expect(
      createAsset(ctx, 'trailer', { registration: reg(), trailerType: 'skeletal_20', containerFits: '3x20' }),
    ).rejects.toMatchObject({ fields: { containerFits: expect.any(String) } });
  });

  it('keeps trailer registrations separate from vehicles', async () => {
    const r = reg();
    await createAsset(ctx, 'vehicle', { registration: r, kind: 'rigid' });
    await createAsset(ctx, 'trailer', { registration: r, trailerType: 'tautliner' });
    await expect(
      createAsset(ctx, 'trailer', { registration: r, trailerType: 'tautliner' }),
    ).rejects.toMatchObject({
      fields: { registration: expect.any(String) },
    });
  });

  it('records trailer availability events', async () => {
    const { id } = await createAsset(ctx, 'trailer', { registration: reg(), trailerType: 'reefer' });
    await setAvailability(ctx, 'trailer', id, { availability: 'out_of_service', reason: 'Genset fault' });
    expect((await listAssetStatusEvents(ctx, 'trailer', id))[0]).toMatchObject({ toValue: 'out_of_service' });
  });
});

describe('odometer', () => {
  it('needs a reason for a lower reading (criterion 5) and keeps both in the history', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'truck_tractor' });
    await addOdometerReading(ctx, id, { readingKm: '412 000' });
    advance(60_000);
    await expect(addOdometerReading(ctx, id, { readingKm: '12' })).rejects.toMatchObject({
      status: 400,
      fields: { rollbackReason: expect.stringMatching(/lower than the reading of 412/) },
    });
    await addOdometerReading(ctx, id, {
      readingKm: '12',
      rollbackReason: 'meter_replaced',
      note: 'New cluster',
    });
    const history = await listOdometerReadings(ctx, id);
    expect(history.map((h) => [h.readingKm, h.rollbackReason])).toEqual([
      [12, 'meter_replaced'],
      [412000, null],
    ]);
    expect((await latestOdometer(ctx, [id])).get(id)).toBe(12);
  });

  it('corrects a typo by adding a reading, never by editing one', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    await addOdometerReading(ctx, id, { readingKm: '100000' });
    advance(60_000);
    const typo = await addOdometerReading(ctx, id, { readingKm: '1010000' });
    await addOdometerReading(ctx, id, { readingKm: '101000', correctsId: typo.id! });
    const history = await listOdometerReadings(ctx, id);
    expect(history.find((h) => h.id === typo.id)?.corrected).toBe(true);
    expect((await latestOdometer(ctx, [id])).get(id)).toBe(101000);
    await expect(addOdometerReading(ctx, id, { readingKm: '1', correctsId: typo.id! })).rejects.toMatchObject(
      {
        status: 400,
      },
    );
  });

  it('takes a typed time in the company’s time zone, rejects future times, and saves a repeat once', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    await addOdometerReading(ctx, id, { readingKm: '500', readAt: '2026-01-05T07:30' });
    const [r] = await listOdometerReadings(ctx, id);
    expect(r!.readAt.toISOString()).toBe('2026-01-05T05:30:00.000Z');
    await expect(
      addOdometerReading(ctx, id, { readingKm: '600', readAt: '2099-01-01T00:00' }),
    ).rejects.toMatchObject({
      fields: { readAt: expect.any(String) },
    });
    const key = `odo-${tag()}`;
    await addOdometerReading(ctx, id, { readingKm: '700', idempotencyKey: key });
    const again = await addOdometerReading(ctx, id, { readingKm: '700', idempotencyKey: key });
    expect(again.id).toBeNull();
    expect((await listOdometerReadings(ctx, id)).filter((h) => h.readingKm === 700)).toHaveLength(1);
  });

  it('rejects fractions and words', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    for (const readingKm of ['12.5', 'lots', ''])
      await expect(addOdometerReading(ctx, id, { readingKm })).rejects.toMatchObject({ status: 400 });
  });
});

describe('permissions', () => {
  it('lets dispatchers read the fleet but not change it, and finance only list it', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    const d = as(ctx, 'dispatcher');
    await expect(getAsset(d, 'vehicle', id)).resolves.toMatchObject({ id });
    await expect(createAsset(d, 'vehicle', { registration: reg(), kind: 'rigid' })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      setAvailability(d, 'vehicle', id, { availability: 'out_of_service', reason: 'x' }),
    ).rejects.toMatchObject({
      status: 403,
    });
    await expect(addOdometerReading(d, id, { readingKm: '1' })).rejects.toMatchObject({ status: 403 });
    const f = as(ctx, 'finance');
    await expect(listAssets(f, 'vehicle')).resolves.toBeInstanceOf(Array);
    await expect(getAsset(f, 'vehicle', id)).rejects.toMatchObject({ status: 403 });
    await expect(listAssets(as(ctx, 'driver'), 'vehicle')).rejects.toMatchObject({ status: 403 });
    const fm = as(ctx, 'fleet_manager');
    await setAvailability(fm, 'vehicle', id, { availability: 'in_maintenance', reason: 'Service' });
  });
});

describe('another organisation’s vehicles and trailers', () => {
  it('return 404 for every action, and B is unchanged', async () => {
    const v = await createAsset(ctxB, 'vehicle', { registration: 'BB 1', kind: 'rigid' });
    const t = await createAsset(ctxB, 'trailer', { registration: 'BB 2', trailerType: 'tri_axle' });
    const nf = { status: 404 };
    await expect(getAsset(ctx, 'vehicle', v.id)).rejects.toMatchObject(nf);
    await expect(getAsset(ctx, 'trailer', t.id)).rejects.toMatchObject(nf);
    // A vehicle ID asked for as a trailer is not found either.
    await expect(getAsset(ctxB, 'trailer', v.id)).rejects.toMatchObject(nf);
    await expect(
      updateAsset(ctx, 'vehicle', v.id, { registration: 'X1', kind: 'rigid' }),
    ).rejects.toMatchObject(nf);
    await expect(
      setAvailability(ctx, 'vehicle', v.id, { availability: 'out_of_service', reason: 'x' }),
    ).rejects.toMatchObject(nf);
    await expect(setAssetArchived(ctx, 'trailer', t.id, { archived: true })).rejects.toMatchObject(nf);
    await expect(addOdometerReading(ctx, v.id, { readingKm: '1' })).rejects.toMatchObject(nf);
    await expect(listOdometerReadings(ctx, v.id)).rejects.toMatchObject(nf);
    expect(await listAssetStatusEvents(ctx, 'vehicle', v.id)).toEqual([]);
    expect((await latestOdometer(ctx, [v.id])).size).toBe(0);
    expect((await listAssets(ctx, 'vehicle', { archived: 'all' })).map((x) => x.id)).not.toContain(v.id);
    expect(await getAsset(ctxB, 'vehicle', v.id)).toMatchObject({
      registration: 'BB 1',
      availability: 'available',
    });
  });

  it('the app role can’t rewrite availability history', async () => {
    const { id } = await createAsset(ctx, 'vehicle', { registration: reg(), kind: 'rigid' });
    await setAvailability(ctx, 'vehicle', id, { availability: 'out_of_service', reason: 'Crash' });
    await asRole('app', async (c) => {
      await c.query('begin');
      await c.query(`select set_config('app.org_id', $1, true)`, [a.orgId]);
      await expect(
        c.query(`update asset_status_events set reason = 'Nothing happened'`),
      ).rejects.toMatchObject({
        code: '42501',
      });
      await c.query('rollback');
    });
  });
});
