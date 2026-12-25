// The dashboard's two reads (blueprint §13.2): "Next to act on" (the hero, §18.2) and "Recently
// updated records" (the recent rail, §9.14). Each is checked for its order, for tenant isolation
// (another company's records never appear) and for permissions (a role without the list permission
// gets none of those records; driver personal fields never leave the data layer here).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addDocument,
  createAsset,
  createCustomer,
  createDriver,
  createLocation,
  listDocumentTypes,
  nextToAct,
  recentlyUpdated,
  renewDocument,
  setAssetArchived,
  setAvailability,
  updateAsset,
  getAsset,
  type TenantContext,
} from '@/server/data';
import { addDays, todayIn } from '@/domain/dates';
import { clock } from '@/server/data/internal';
import { newOwner } from '../helpers/auth';
import { asRole } from '../helpers/db';
import { as, tag } from '../helpers/master';

const today = () => todayIn('Africa/Johannesburg', clock.now());
const tick = () => new Promise((r) => setTimeout(r, 15));
const only = (ctx: TenantContext, ...permissions: string[]): TenantContext => ({
  ...ctx,
  permissions: new Set(permissions),
});
const markSample = (table: 'vehicles' | 'trailers' | 'drivers', id: string) =>
  asRole('admin', (a) => a.query(`update ${table} set is_sample = true where id = $1`, [id]));

describe('nextToAct', () => {
  let ctx: TenantContext;
  let ctxB: TenantContext;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    ctx = await (await newOwner('Next A')).ctx();
    ctxB = await (await newOwner('Next B')).ctx();
    const types = await listDocumentTypes(ctx);
    const tid = (key: string) => types.find((t) => t.key === key)!.id;
    const now = today();
    const vehicle = async (name: string, kind = 'truck_tractor') =>
      (ids[name] = (await createAsset(ctx, 'vehicle', { registration: `NA ${tag()}`, kind })).id);

    // v1: expired 3 days ago, and a roadworthy due in 5 days (one item, one other issue).
    await vehicle('v1');
    await addDocument(ctx, 'vehicle', ids.v1!, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -3),
    });
    await addDocument(ctx, 'vehicle', ids.v1!, {
      documentTypeId: tid('vehicle_roadworthy'),
      expiresOn: addDays(now, 5),
    });
    // v2: expired 10 days ago, the oldest real expiry, so first.
    await vehicle('v2', 'rigid');
    await addDocument(ctx, 'vehicle', ids.v2!, {
      documentTypeId: tid('vehicle_roadworthy'),
      expiresOn: addDays(now, -10),
    });
    // tr1: a trailer with three recorded axles and a licence disc due in 2 days.
    ids.tr1 = (
      await createAsset(ctx, 'trailer', { registration: `NT ${tag()}`, trailerType: 'tri_axle', axles: '3' })
    ).id;
    await addDocument(ctx, 'trailer', ids.tr1, {
      documentTypeId: tid('trailer_licence_disc'),
      expiresOn: addDays(now, 2),
    });
    // v3 out of service, tr2 in maintenance: after every document issue, out of service first.
    await vehicle('v3');
    await setAvailability(ctx, 'vehicle', ids.v3!, { availability: 'out_of_service', reason: 'Accident' });
    ids.tr2 = (
      await createAsset(ctx, 'trailer', { registration: `NT ${tag()}`, trailerType: 'tautliner' })
    ).id;
    await setAvailability(ctx, 'trailer', ids.tr2, { availability: 'in_maintenance', reason: 'Brakes' });
    // v4: nothing to act on (a document valid beyond the window). Never listed.
    await vehicle('v4');
    await addDocument(ctx, 'vehicle', ids.v4!, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, 60),
    });
    // v5: renewed, so its expired document was superseded. Never listed.
    await vehicle('v5');
    const old = await addDocument(ctx, 'vehicle', ids.v5!, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -30),
    });
    await renewDocument(ctx, old.id, { expiresOn: addDays(now, 365) });
    // An archived vehicle with an expired document. Never listed.
    await vehicle('archived');
    await addDocument(ctx, 'vehicle', ids.archived!, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -40),
    });
    await setAssetArchived(ctx, 'vehicle', ids.archived!, { archived: true });
    // A sample vehicle expired longest of all: still listed, but after every real record.
    await vehicle('sample');
    await addDocument(ctx, 'vehicle', ids.sample!, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -50),
    });
    await markSample('vehicles', ids.sample!);

    // B: worse issues than A's, which must never show in A's list.
    const typesB = await listDocumentTypes(ctxB);
    const b = await createAsset(ctxB, 'vehicle', { registration: `NB ${tag()}`, kind: 'rigid' });
    ids.b = b.id;
    await addDocument(ctxB, 'vehicle', b.id, {
      documentTypeId: typesB.find((t) => t.key === 'vehicle_licence_disc')!.id,
      expiresOn: addDays(now, -100),
    });
    const bDown = await createAsset(ctxB, 'trailer', { registration: `NB ${tag()}`, trailerType: 'reefer' });
    ids.bDown = bDown.id;
    await setAvailability(ctxB, 'trailer', bDown.id, { availability: 'out_of_service', reason: 'Crash' });
  });

  it('orders by the most urgent recorded issue, one item per record, samples last', async () => {
    const next = await nextToAct(ctx);
    expect(next.items.map((i) => i.id)).toEqual([ids.v2, ids.v1, ids.tr1, ids.v3, ids.tr2, ids.sample]);
    expect(next.lastUpdated).toBeNull();
    expect(next.warningDays).toBe(30);

    const [v2, v1, tr1, v3, tr2, sample] = next.items;
    expect(v2).toMatchObject({
      kind: 'vehicle',
      type: 'rigid',
      axles: null,
      isSample: false,
      otherIssues: 0,
    });
    expect(v2!.issue).toMatchObject({ kind: 'document', status: { state: 'expired', daysLeft: -10 } });
    expect(v1!.issue).toMatchObject({ kind: 'document', typeName: 'Licence disc', status: { daysLeft: -3 } });
    expect(v1!.otherIssues).toBe(1);
    expect(tr1).toMatchObject({ kind: 'trailer', type: 'tri_axle', axles: 3 });
    expect(tr1!.issue).toMatchObject({ kind: 'document', status: { state: 'due', daysLeft: 2 } });
    expect(v3!.issue).toMatchObject({
      kind: 'availability',
      availability: 'out_of_service',
      reason: 'Accident',
    });
    expect((v3!.issue as { since: Date | null }).since).toBeInstanceOf(Date);
    expect(tr2!.issue).toMatchObject({
      kind: 'availability',
      availability: 'in_maintenance',
      reason: 'Brakes',
    });
    expect(sample).toMatchObject({ isSample: true, issue: { kind: 'document', status: { daysLeft: -50 } } });
  });

  it('never shows another company’s records', async () => {
    const a = await nextToAct(ctx);
    expect(a.items.map((i) => i.id)).not.toContain(ids.b);
    expect(a.items.map((i) => i.id)).not.toContain(ids.bDown);
    const b = await nextToAct(ctxB);
    expect(b.items.map((i) => i.id)).toEqual([ids.b, ids.bDown]);
  });

  it('follows the list permissions: documents only with fleet.view, nothing without a fleet list', async () => {
    // Finance opens the fleet lists without documents (fleet.costs.view): availability issues only.
    const finance = await nextToAct(as(ctx, 'finance'));
    expect(finance.items.map((i) => i.id)).toEqual([ids.v3, ids.tr2]);
    // The state only: when and why it was set is the record's history, which needs fleet.view.
    for (const i of finance.items) {
      expect(i.issue).toMatchObject({ kind: 'availability', since: null, reason: null });
      expect(i.axles).toBeNull();
    }
    expect(JSON.stringify(finance)).not.toMatch(/Accident|Brakes/);
    await expect(nextToAct(as(ctx, 'driver'))).rejects.toMatchObject({ permission: 'fleet.view' });
    await expect(nextToAct(as(ctx, 'customer_viewer'))).rejects.toMatchObject({ permission: 'fleet.view' });
    await expect(nextToAct(only(ctx, 'drivers.view', 'customers.view'))).rejects.toThrow();
  });

  it('with nothing to act on, names the most recently updated vehicle; with no fleet, nothing', async () => {
    const quiet = await (await newOwner('Next C')).ctx();
    expect(await nextToAct(quiet)).toEqual({ items: [], lastUpdated: null, warningDays: 30 });
    const first = await createAsset(quiet, 'vehicle', { registration: `NC ${tag()}`, kind: 'rigid' });
    await tick();
    const second = await createAsset(quiet, 'vehicle', { registration: `NC ${tag()}`, kind: 'rigid' });
    await tick();
    const v = await getAsset(quiet, 'vehicle', first.id);
    await updateAsset(quiet, 'vehicle', first.id, {
      registration: v.registration,
      kind: 'rigid',
      fleetNumber: 'C1',
    });
    const next = await nextToAct(quiet);
    expect(next.items).toEqual([]);
    expect(next.lastUpdated).toMatchObject({ id: first.id, fleetNumber: 'C1', kind: 'vehicle' });
    expect(next.lastUpdated?.id).not.toBe(second.id);
  });
});

describe('recentlyUpdated', () => {
  let ctx: TenantContext;
  let ctxB: TenantContext;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    ctx = await (await newOwner('Recent A')).ctx();
    ctxB = await (await newOwner('Recent B')).ctx();
    ids.archived = (await createAsset(ctx, 'vehicle', { registration: `RA ${tag()}`, kind: 'rigid' })).id;
    await tick();
    ids.vehicle = (
      await createAsset(ctx, 'vehicle', { registration: `RA ${tag()}`, kind: 'truck_tractor' })
    ).id;
    await tick();
    ids.trailer = (
      await createAsset(ctx, 'trailer', {
        registration: `RT ${tag()}`,
        trailerType: 'skeletal_40',
        axles: '3',
      })
    ).id;
    await tick();
    ids.driver = (
      await createDriver(ctx, {
        fullName: 'Sample Driver',
        driverCode: tag('D'),
        phone: '082 000 0000',
        email: 'driver@example.test',
        notes: 'Private note',
      })
    ).id;
    await tick();
    ids.customer = (await createCustomer(ctx, { name: `Customer ${tag()}`, accountCode: tag('AC') })).id;
    await tick();
    ids.location = (await createLocation(ctx, { kind: 'depot', name: `Depot ${tag()}`, province: 'GP' })).id;
    await tick();
    // Archived last, so it is the newest change: archived records are left out of the rail.
    await setAssetArchived(ctx, 'vehicle', ids.archived!, { archived: true });
    await tick();
    // B changes after A, so B's records are the newest anywhere.
    ids.b = (await createAsset(ctxB, 'vehicle', { registration: `RB ${tag()}`, kind: 'rigid' })).id;
    ids.bDriver = (await createDriver(ctxB, { fullName: 'Other Driver', driverCode: tag('D') })).id;
  });

  it('lists the newest active records of every kind the viewer may list, newest first', async () => {
    const recent = await recentlyUpdated(ctx);
    expect(recent.map((r) => [r.kind, r.id])).toEqual([
      ['location', ids.location],
      ['customer', ids.customer],
      ['driver', ids.driver],
      ['trailer', ids.trailer],
    ]);
    const six = await recentlyUpdated(ctx, 6);
    expect(six.map((r) => r.id)).toEqual([ids.location, ids.customer, ids.driver, ids.trailer, ids.vehicle]);
    expect(six[3]).toMatchObject({
      kind: 'trailer',
      type: 'skeletal_40',
      axles: 3,
      availability: 'available',
    });
  });

  it('gives drivers’ names and codes only, never contact details or notes', async () => {
    const driver = (await recentlyUpdated(ctx)).find((r) => r.kind === 'driver')!;
    expect(Object.keys(driver).sort()).toEqual([
      'driverCode',
      'fullName',
      'id',
      'isSample',
      'kind',
      'updatedAt',
    ]);
  });

  it('never shows another company’s records', async () => {
    const a = await recentlyUpdated(ctx, 12);
    expect(a.map((r) => r.id)).not.toContain(ids.b);
    expect(a.map((r) => r.id)).not.toContain(ids.bDriver);
    const b = await recentlyUpdated(ctxB, 12);
    expect(b.map((r) => r.id).sort()).toEqual([ids.b, ids.bDriver].sort());
  });

  it('reads each kind only with its list permission', async () => {
    // A role with none of the list permissions gets nothing at all.
    expect(await recentlyUpdated(as(ctx, 'customer_viewer'), 12)).toEqual([]);
    expect(await recentlyUpdated(as(ctx, 'driver'), 12)).toEqual([]);
    expect(await recentlyUpdated(only(ctx), 12)).toEqual([]);
    // One list permission, one kind.
    const kinds = async (...p: string[]) => [
      ...new Set((await recentlyUpdated(only(ctx, ...p), 12)).map((r) => r.kind)),
    ];
    expect(await kinds('customers.view')).toEqual(['customer']);
    expect(await kinds('locations.view')).toEqual(['location']);
    expect(await kinds('drivers.view')).toEqual(['driver']);
    expect((await kinds('fleet.costs.view')).sort()).toEqual(['trailer', 'vehicle']);
    // A dispatcher without the fleet permissions would see no vehicles; one with them sees all kinds.
    expect((await kinds('drivers.view', 'customers.view')).sort()).toEqual(['customer', 'driver']);
  });

  it('flags sample records rather than hiding them', async () => {
    await markSample('drivers', ids.driver!);
    const driver = (await recentlyUpdated(ctx)).find((r) => r.id === ids.driver);
    expect(driver?.isSample).toBe(true);
  });
});
