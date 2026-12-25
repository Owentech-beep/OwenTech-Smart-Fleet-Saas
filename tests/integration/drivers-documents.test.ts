// M2: drivers (field filtering by permission) and documents with expiry dates.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addDocument,
  createAsset,
  createDocumentType,
  createDriver,
  getDriver,
  listAuditEvents,
  listDocumentTypes,
  listDocumentsFor,
  listDriverStatusEvents,
  listDrivers,
  listExpiringDocuments,
  renewDocument,
  setAssetArchived,
  setDocumentArchived,
  setDocumentTypeArchived,
  setDriverArchived,
  updateDocument,
  updateDocumentType,
  updateDriver,
  updateExpiryWarningDays,
  worstDocumentExpiry,
  type DocumentTypeRow,
  type TenantContext,
} from '@/server/data';
import { addDays, todayIn } from '@/domain/dates';
import { SYSTEM_DOCUMENT_TYPES } from '@/domain/master-data';
import { clock } from '@/server/data/internal';
import { newOwner } from '../helpers/auth';
import { asRole } from '../helpers/db';
import { as, tag } from '../helpers/master';

let ctx: TenantContext;
let ctxB: TenantContext;
let types: DocumentTypeRow[];
const typeId = (key: string) => types.find((t) => t.key === key)!.id;
const today = () => todayIn('Africa/Johannesburg', clock.now());

beforeAll(async () => {
  ctx = await (await newOwner('Drivers A')).ctx();
  ctxB = await (await newOwner('Drivers B')).ctx();
  types = await listDocumentTypes(ctx);
});

const newDriver = (c = ctx, extra: Record<string, string> = {}) =>
  createDriver(c, {
    fullName: 'Sipho Dlamini',
    driverCode: tag('D'),
    phone: '082 555 1234',
    email: 'sipho@example.test',
    notes: 'Prefers night shifts',
    ...extra,
  });

describe('drivers', () => {
  it('creates a driver with a normalised phone and an upper-case code', async () => {
    const code = tag('d-');
    const { id } = await createDriver(ctx, {
      fullName: '  Thabo   Nkosi ',
      driverCode: code,
      phone: '0721234567',
    });
    expect(await getDriver(ctx, id)).toMatchObject({
      fullName: 'Thabo Nkosi',
      driverCode: code.toUpperCase(),
      phone: '+27721234567',
      employment: 'employee',
      access: 'full',
    });
  });

  it('rejects a duplicate active driver code, allowed again after archiving', async () => {
    const code = tag('DUP');
    const first = await createDriver(ctx, { fullName: 'One', driverCode: code });
    await expect(
      createDriver(ctx, { fullName: 'Two', driverCode: code.toLowerCase() }),
    ).rejects.toMatchObject({
      fields: { driverCode: expect.any(String) },
    });
    await setDriverArchived(ctx, first.id, { archived: true, reason: 'Resigned' });
    await createDriver(ctx, { fullName: 'Two', driverCode: code });
    await expect(setDriverArchived(ctx, first.id, { archived: false })).rejects.toMatchObject({
      fields: { driverCode: expect.any(String) },
    });
    expect((await listDriverStatusEvents(ctx, first.id)).map((e) => e.kind)).toEqual(['archived']);
  });

  it('shows each role only the fields it may see (criterion 4)', async () => {
    const { id } = await newDriver();
    const full = await getDriver(as(ctx, 'fleet_manager'), id);
    expect(full).toMatchObject({
      access: 'full',
      phone: '+27825551234',
      email: 'sipho@example.test',
      notes: 'Prefers night shifts',
    });

    const dispatcher = await getDriver(as(ctx, 'dispatcher'), id);
    expect(dispatcher.access).toBe('contact');
    expect(dispatcher.phone).toBe('+27825551234');
    expect(dispatcher).not.toHaveProperty('email');
    expect(dispatcher).not.toHaveProperty('notes');

    const finance = await getDriver(as(ctx, 'finance'), id);
    expect(finance.access).toBe('basic');
    expect(finance).toMatchObject({ fullName: 'Sipho Dlamini' });
    for (const k of ['phone', 'email', 'notes']) expect(finance).not.toHaveProperty(k);
    const listed = (await listDrivers(as(ctx, 'finance'))).find((d) => d.id === id)!;
    expect(listed).not.toHaveProperty('phone');

    await expect(getDriver(as(ctx, 'driver'), id)).rejects.toMatchObject({ status: 403 });
    await expect(getDriver(as(ctx, 'customer_viewer'), id)).rejects.toMatchObject({ status: 403 });
  });

  it('shows why a driver was marked inactive only with personal-data access', async () => {
    const { id } = await newDriver();
    await setDriverArchived(ctx, id, { archived: true, reason: 'Medical leave' });
    const manager = as(ctx, 'fleet_manager');
    expect((await getDriver(manager, id)).archiveReason).toBe('Medical leave');
    expect((await listDriverStatusEvents(manager, id))[0]).toMatchObject({ reason: 'Medical leave' });
    for (const role of ['dispatcher', 'finance'] as const) {
      const viewer = as(ctx, role);
      expect(await getDriver(viewer, id)).not.toHaveProperty('archiveReason');
      const events = await listDriverStatusEvents(viewer, id);
      expect(events.map((e) => [e.kind, e.reason])).toEqual([['archived', null]]);
    }
  });

  it('lets only roles with personal-data access edit drivers', async () => {
    const { id } = await newDriver();
    await expect(newDriver(as(ctx, 'dispatcher'))).rejects.toMatchObject({ status: 403 });
    await expect(
      updateDriver(as(ctx, 'finance'), id, { fullName: 'X', driverCode: 'X1' }),
    ).rejects.toMatchObject({
      status: 403,
    });
    const d = await getDriver(ctx, id);
    await updateDriver(as(ctx, 'operations_manager'), id, {
      fullName: d.fullName,
      driverCode: d.driverCode,
      phone: '0831112222',
    });
    expect((await getDriver(ctx, id)).phone).toBe('+27831112222');
  });

  it('audits personal changes by field name, never value', async () => {
    const { id } = await newDriver();
    const d = await getDriver(ctx, id);
    await updateDriver(ctx, id, {
      fullName: d.fullName,
      driverCode: d.driverCode,
      phone: '0849998888',
      email: d.email ?? '',
      notes: d.notes ?? '',
      employment: 'contractor',
    });
    const ev = (await listAuditEvents(ctx, { limit: 30 })).find(
      (e) => e.targetId === id && e.action === 'driver.updated',
    );
    expect(ev?.details).toMatchObject({
      changed: ['phone', 'employment'],
      after: { employment: 'contractor' },
    });
    expect(JSON.stringify(ev?.details)).not.toMatch(/999|555/);
  });

  it('another company’s drivers return 404', async () => {
    const { id } = await newDriver(ctxB);
    await expect(getDriver(ctx, id)).rejects.toMatchObject({ status: 404 });
    await expect(updateDriver(ctx, id, { fullName: 'X', driverCode: 'X2' })).rejects.toMatchObject({
      status: 404,
    });
    await expect(setDriverArchived(ctx, id, { archived: true })).rejects.toMatchObject({ status: 404 });
    expect((await listDrivers(ctx, { archived: 'all' })).map((d) => d.id)).not.toContain(id);
  });
});

describe('document types', () => {
  it('seeds the system types at signup', async () => {
    expect(types.map((t) => t.key).sort()).toEqual(SYSTEM_DOCUMENT_TYPES.map((t) => t.key).sort());
  });

  it('lets fleet managers add, rename and archive types, but not change what they apply to', async () => {
    const fm = as(ctx, 'fleet_manager');
    const { id } = await createDocumentType(fm, {
      name: `Hazchem ${tag()}`,
      appliesTo: 'driver',
      hasNumber: 'on',
    });
    await updateDocumentType(fm, id, {
      name: 'Dangerous goods training',
      appliesTo: 'vehicle',
      blocksDispatchWhenExpired: 'on',
    });
    const t = (await listDocumentTypes(ctx)).find((x) => x.id === id)!;
    expect(t).toMatchObject({
      name: 'Dangerous goods training',
      appliesTo: 'driver',
      blocksDispatchWhenExpired: true,
      hasNumber: false,
    });
    await setDocumentTypeArchived(fm, id, true);
    expect((await listDocumentTypes(ctx)).map((x) => x.id)).not.toContain(id);
    await expect(
      createDocumentType(as(ctx, 'dispatcher'), { name: 'X', appliesTo: 'driver' }),
    ).rejects.toMatchObject({
      status: 403,
    });
  });
});

describe('documents', () => {
  it('adds a licence disc to a vehicle, and renewing keeps the old one as history', async () => {
    const v = await createAsset(ctx, 'vehicle', { registration: `ND ${tag()}`, kind: 'rigid' });
    const { id } = await addDocument(ctx, 'vehicle', v.id, {
      documentTypeId: typeId('vehicle_licence_disc'),
      number: 'L123',
      expiresOn: '31/03/2027',
    });
    const renewed = await renewDocument(ctx, id, { number: 'L456', expiresOn: '2028-03-31' });
    const docs = await listDocumentsFor(ctx, 'vehicle', v.id);
    expect(docs.map((d) => [d.id, d.expiresOn, d.supersededAt === null])).toEqual([
      [renewed.id, '2028-03-31', true],
      [id, '2027-03-31', false],
    ]);
    await expect(renewDocument(ctx, id, { expiresOn: '2029-01-01' })).rejects.toMatchObject({ status: 409 });
    await expect(
      updateDocument(ctx, id, { documentTypeId: typeId('vehicle_licence_disc'), number: 'X' }),
    ).rejects.toMatchObject({
      status: 409,
    });
  });

  it('only accepts a type meant for that kind of record', async () => {
    const v = await createAsset(ctx, 'vehicle', { registration: `ND ${tag()}`, kind: 'rigid' });
    await expect(
      addDocument(ctx, 'vehicle', v.id, { documentTypeId: typeId('prdp'), expiresOn: '2027-01-01' }),
    ).rejects.toMatchObject({ fields: { documentTypeId: expect.any(String) } });
    const bType = (await listDocumentTypes(ctxB)).find((t) => t.key === 'vehicle_licence_disc')!;
    await expect(
      addDocument(ctx, 'vehicle', v.id, { documentTypeId: bType.id, expiresOn: '2027-01-01' }),
    ).rejects.toMatchObject({ fields: { documentTypeId: expect.any(String) } });
    await expect(
      addDocument(ctx, 'vehicle', v.id, {
        documentTypeId: typeId('vehicle_insurance'),
        issuedOn: '2027-02-01',
        expiresOn: '2027-01-01',
      }),
    ).rejects.toMatchObject({ fields: { expiresOn: expect.any(String) } });
  });

  it('hides driver credential numbers from dispatchers and all of them from finance', async () => {
    const { id } = await newDriver();
    await addDocument(ctx, 'driver', id, {
      documentTypeId: typeId('driving_licence'),
      number: '1234567890AB',
      expiresOn: '2030-06-30',
    });
    const [full] = await listDocumentsFor(as(ctx, 'fleet_manager'), 'driver', id);
    expect(full).toMatchObject({ number: '1234567890AB', expiresOn: '2030-06-30' });
    const [dispatch] = await listDocumentsFor(as(ctx, 'dispatcher'), 'driver', id);
    expect(dispatch).toMatchObject({
      typeName: 'Driving licence',
      expiresOn: '2030-06-30',
      status: { state: 'valid' },
    });
    expect(dispatch).not.toHaveProperty('number');
    expect(dispatch).not.toHaveProperty('notes');
    await expect(listDocumentsFor(as(ctx, 'finance'), 'driver', id)).rejects.toMatchObject({ status: 403 });
    await expect(
      addDocument(as(ctx, 'dispatcher'), 'driver', id, {
        documentTypeId: typeId('prdp'),
        expiresOn: '2027-01-01',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('lists expired and soon-expiring current documents on active records (criterion 9)', async () => {
    const o = await newOwner('Expiring');
    const c = await o.ctx();
    const t = await listDocumentTypes(c);
    const tid = (k: string) => t.find((x) => x.key === k)!.id;
    const now = today();
    const v1 = await createAsset(c, 'vehicle', {
      registration: 'EX 1',
      fleetNumber: 'H1',
      kind: 'truck_tractor',
    });
    const v2 = await createAsset(c, 'vehicle', { registration: 'EX 2', kind: 'truck_tractor' });
    const tr = await createAsset(c, 'trailer', { registration: 'EX 3', trailerType: 'tri_axle' });
    const d = await createDriver(c, { fullName: 'Lerato Mokoena', driverCode: 'D7' });

    const expired = await addDocument(c, 'vehicle', v1.id, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -3),
    });
    await addDocument(c, 'vehicle', v1.id, {
      documentTypeId: tid('vehicle_roadworthy'),
      expiresOn: addDays(now, 30),
    });
    await addDocument(c, 'vehicle', v1.id, {
      documentTypeId: tid('vehicle_insurance'),
      expiresOn: addDays(now, 31),
    });
    await addDocument(c, 'vehicle', v1.id, { documentTypeId: tid('vehicle_cross_border_permit') }); // no expiry
    await addDocument(c, 'trailer', tr.id, { documentTypeId: tid('trailer_licence_disc'), expiresOn: now });
    await addDocument(c, 'driver', d.id, {
      documentTypeId: tid('prdp'),
      number: 'P1',
      expiresOn: addDays(now, 10),
    });
    // Renewed: the old one no longer counts.
    const old = await addDocument(c, 'vehicle', v2.id, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, 5),
    });
    await renewDocument(c, old.id, { expiresOn: addDays(now, 365) });
    // Archived vehicle: its documents don't count.
    const v3 = await createAsset(c, 'vehicle', { registration: 'EX 4', kind: 'rigid' });
    await addDocument(c, 'vehicle', v3.id, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -1),
    });
    await setAssetArchived(c, 'vehicle', v3.id, { archived: true });
    // Archived document (recorded in error): doesn't count.
    const wrong = await addDocument(c, 'vehicle', v2.id, {
      documentTypeId: tid('vehicle_insurance'),
      expiresOn: addDays(now, -9),
    });
    await setDocumentArchived(c, wrong.id, true, 'Wrong vehicle');

    const res = await listExpiringDocuments(c);
    expect(res.warningDays).toBe(30);
    expect(res.rows.map((r) => [r.subjectLabel, r.typeName, r.status.state, r.status.daysLeft])).toEqual([
      ['EX 1', 'Licence disc', 'expired', -3],
      ['EX 3', 'Licence disc', 'due', 0],
      ['Lerato Mokoena', 'Professional driving permit (PrDP)', 'due', 10],
      ['EX 1', 'Roadworthy certificate or COF', 'due', 30],
    ]);
    expect(res.rows[0]).toMatchObject({
      id: expired.id,
      subjectDetail: 'H1',
      blocksDispatchWhenExpired: true,
    });

    // Finance sees no fleet or driver documents; a dispatcher sees driver rows without numbers.
    await expect(listExpiringDocuments(as(c, 'finance'))).rejects.toMatchObject({ status: 403 });
    const dispatcherRows = (await listExpiringDocuments(as(c, 'dispatcher'))).rows;
    expect(dispatcherRows).toHaveLength(4);
    expect(dispatcherRows.find((r) => r.subject === 'driver')).not.toHaveProperty('number');

    // Sample data (rule 2): a sample vehicle's documents are flagged so they are never counted as
    // real (the dashboard leaves them out); everything else stays real.
    expect(res.rows.every((r) => !r.isSample)).toBe(true);
    await asRole('admin', (a) => a.query('update vehicles set is_sample = true where id = $1', [v1.id]));
    const flagged = (await listExpiringDocuments(c)).rows;
    expect(flagged.filter((r) => r.isSample).map((r) => r.subjectLabel)).toEqual(['EX 1', 'EX 1']);
    await asRole('admin', (a) => a.query('update vehicles set is_sample = false where id = $1', [v1.id]));

    // A wider window picks up the insurance.
    await updateExpiryWarningDays(c, '31');
    expect((await listExpiringDocuments(c)).rows).toHaveLength(5);
    await expect(updateExpiryWarningDays(c, '0')).rejects.toMatchObject({ status: 400 });
    await expect(updateExpiryWarningDays(as(c, 'fleet_manager'), '10')).rejects.toMatchObject({
      status: 403,
    });
  });

  it('gives each record its worst current document for the lists’ Documents column', async () => {
    const o = await newOwner('Worst expiry');
    const c = await o.ctx();
    const t = await listDocumentTypes(c);
    const tid = (k: string) => t.find((x) => x.key === k)!.id;
    const now = today();
    const v1 = await createAsset(c, 'vehicle', { registration: 'WX 1', kind: 'truck_tractor' });
    const v2 = await createAsset(c, 'vehicle', { registration: 'WX 2', kind: 'truck_tractor' });
    const v3 = await createAsset(c, 'vehicle', { registration: 'WX 3', kind: 'rigid' });
    const v4 = await createAsset(c, 'vehicle', { registration: 'WX 4', kind: 'rigid' });
    const d = await createDriver(c, { fullName: 'Sample Driver', driverCode: tag('W') });

    // v1: one expired, one due, one valid, one with no expiry date.
    await addDocument(c, 'vehicle', v1.id, { documentTypeId: tid('vehicle_cross_border_permit') });
    await addDocument(c, 'vehicle', v1.id, {
      documentTypeId: tid('vehicle_insurance'),
      expiresOn: addDays(now, 200),
    });
    await addDocument(c, 'vehicle', v1.id, {
      documentTypeId: tid('vehicle_roadworthy'),
      expiresOn: addDays(now, 4),
    });
    await addDocument(c, 'vehicle', v1.id, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -2),
    });
    // v2: only a document without an expiry date.
    await addDocument(c, 'vehicle', v2.id, { documentTypeId: tid('vehicle_cross_border_permit') });
    // v3: an expired disc renewed, and an expired insurance archived as a mistake: both ignored.
    const old = await addDocument(c, 'vehicle', v3.id, {
      documentTypeId: tid('vehicle_licence_disc'),
      expiresOn: addDays(now, -30),
    });
    await renewDocument(c, old.id, { expiresOn: addDays(now, 300) });
    const wrong = await addDocument(c, 'vehicle', v3.id, {
      documentTypeId: tid('vehicle_insurance'),
      expiresOn: addDays(now, -5),
    });
    await setDocumentArchived(c, wrong.id, true, 'Wrong vehicle');
    // v4: no documents at all.
    await addDocument(c, 'driver', d.id, {
      documentTypeId: tid('prdp'),
      number: 'P9',
      expiresOn: addDays(now, -1),
    });

    const worst = await worstDocumentExpiry(c, 'vehicle', [v1.id, v2.id, v3.id, v4.id]);
    expect(worst.get(v1.id)).toEqual({
      status: { state: 'expired', daysLeft: -2 },
      typeName: 'Licence disc',
      blocksDispatchWhenExpired: true,
      needingAction: 2,
    });
    expect(worst.get(v2.id)).toMatchObject({ status: { state: 'no_expiry' }, needingAction: 0 });
    expect(worst.get(v3.id)).toMatchObject({ status: { state: 'valid', daysLeft: 300 }, needingAction: 0 });
    expect(worst.has(v4.id)).toBe(false);
    expect(await worstDocumentExpiry(c, 'vehicle', [])).toEqual(new Map());

    // Drivers: dispatchers (drivers.contact.view) see the state; finance sees neither drivers'
    // credentials nor the fleet's documents.
    const forDispatcher = await worstDocumentExpiry(as(c, 'dispatcher'), 'driver', [d.id]);
    expect(forDispatcher.get(d.id)).toMatchObject({
      status: { state: 'expired' },
      typeName: expect.any(String),
    });
    expect(forDispatcher.get(d.id)).not.toHaveProperty('number');
    await expect(worstDocumentExpiry(as(c, 'finance'), 'driver', [d.id])).rejects.toMatchObject({
      status: 403,
    });
    await expect(worstDocumentExpiry(as(c, 'finance'), 'vehicle', [v1.id])).rejects.toMatchObject({
      status: 403,
    });

    // Another company's IDs find nothing, even passed in directly.
    expect((await worstDocumentExpiry(ctxB, 'vehicle', [v1.id, v2.id])).size).toBe(0);
  });

  it('another company’s documents return 404, and B’s rows never appear', async () => {
    const v = await createAsset(ctxB, 'vehicle', { registration: 'BX 1', kind: 'rigid' });
    const bType = (await listDocumentTypes(ctxB)).find((t) => t.key === 'vehicle_licence_disc')!;
    const doc = await addDocument(ctxB, 'vehicle', v.id, {
      documentTypeId: bType.id,
      expiresOn: addDays(today(), 1),
    });
    const nf = { status: 404 };
    await expect(listDocumentsFor(ctx, 'vehicle', v.id)).rejects.toMatchObject(nf);
    await expect(
      addDocument(ctx, 'vehicle', v.id, { documentTypeId: typeId('vehicle_licence_disc') }),
    ).rejects.toMatchObject(nf);
    await expect(updateDocument(ctx, doc.id, { documentTypeId: bType.id })).rejects.toMatchObject(nf);
    await expect(renewDocument(ctx, doc.id, { expiresOn: '2030-01-01' })).rejects.toMatchObject(nf);
    await expect(setDocumentArchived(ctx, doc.id, true)).rejects.toMatchObject(nf);
    await expect(updateDocumentType(ctx, bType.id, { name: 'Hijack' })).rejects.toMatchObject(nf);
    expect((await listExpiringDocuments(ctx)).rows.map((r) => r.id)).not.toContain(doc.id);
  });
});
