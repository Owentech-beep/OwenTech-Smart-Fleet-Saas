// M2 criterion 8: CSV imports report row-level errors, save only valid rows, and save them once.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  commitImport,
  createAsset,
  createLocation,
  createSubcontractor,
  getAsset,
  listAssets,
  listDrivers,
  previewImport,
  type TenantContext,
} from '@/server/data';
import { asRole } from '../helpers/db';
import { newOwner, type TestOwner } from '../helpers/auth';
import { as } from '../helpers/master';

let owner: TestOwner;
let ctx: TenantContext;

beforeAll(async () => {
  owner = await newOwner('Import A');
  ctx = await owner.ctx();
  await createLocation(ctx, { kind: 'depot', name: 'Durban Depot', province: 'KZN' });
  await createSubcontractor(ctx, { name: 'Zulu Haulage' });
  await createAsset(ctx, 'vehicle', { registration: 'ND 999-999', kind: 'rigid' });
});

const vehiclesCsv = [
  'Registration;Fleet number;Type;Home depot;Ownership;Subcontractor;Payload kg;Year;Colour',
  'ND 100-001;H1;horse;durban depot;;;34 000;2021;White',
  'ND 100-002;H2;rigid;;subcontracted;Zulu Haulage;;;',
  'nd 999 999;H3;rigid;;;;;;', // already in SmartFleet
  'ND 100-004;H4;bakkie;;;;;;', // unknown type
  'ND 100-001;H5;rigid;;;;;;', // same as row 2
  'ND 100-006;H6;rigid;Cape Town depot;;;;1890;', // unknown depot, bad year
  '',
].join('\r\n');

describe('vehicle import', () => {
  it('previews every row with its errors and saves nothing', async () => {
    const before = (await listAssets(ctx, 'vehicle')).length;
    const p = await previewImport(ctx, 'vehicles', { fileName: 'C:\\fleet\\trucks.csv', text: vehiclesCsv });
    expect(p).toMatchObject({
      fileName: 'trucks.csv',
      totalRows: 6,
      validRows: 2,
      errorRows: 4,
      unknownColumns: [],
    });
    const byRow = Object.fromEntries(p.rows.map((r) => [r.row, r]));
    expect(byRow[2]).toMatchObject({ ok: true, label: 'ND 100-001' });
    expect(byRow[2]!.values).toBeUndefined();
    expect(byRow[3]).toMatchObject({ ok: true });
    expect(byRow[4]!.errors).toEqual([
      { column: 'registration', message: expect.stringMatching(/already has this registration/) },
    ]);
    expect(byRow[5]!.errors).toEqual([{ column: 'type', message: expect.any(String) }]);
    expect(byRow[6]!.errors).toEqual([{ column: 'registration', message: 'Same as row 2 of this file.' }]);
    expect(byRow[7]!.errors.map((e) => e.column).sort()).toEqual(['home_depot', 'year']);
    expect(byRow[7]!.values).toMatchObject({ registration: 'ND 100-006', home_depot: 'Cape Town depot' });
    expect((await listAssets(ctx, 'vehicle')).length).toBe(before);
  });

  it('imports only the valid rows, once, with their batch', async () => {
    const p = await previewImport(ctx, 'vehicles', { fileName: 'trucks.csv', text: vehiclesCsv });
    const input = { fileName: 'trucks.csv', text: vehiclesCsv, idempotencyKey: p.idempotencyKey };
    const r = await commitImport(ctx, 'vehicles', input);
    expect(r).toMatchObject({ imported: 2, skipped: 4, repeated: false });
    const again = await commitImport(ctx, 'vehicles', input);
    expect(again).toMatchObject({ batchId: r.batchId, imported: 2, repeated: true });
    const list = await listAssets(ctx, 'vehicle', { q: 'ND100' });
    expect(list.map((v) => v.registration).sort()).toEqual(['ND 100-001', 'ND 100-002']);
    const h1 = await getAsset(ctx, 'vehicle', list.find((v) => v.fleetNumber === 'H1')!.id);
    expect(h1).toMatchObject({
      type: 'truck_tractor',
      homeDepotName: 'Durban Depot',
      payloadKg: 34000,
      year: 2021,
    });
    const h2 = list.find((v) => v.fleetNumber === 'H2')!;
    expect(h2).toMatchObject({ ownership: 'subcontracted', subcontractorName: 'Zulu Haulage' });
    // The batch ID is on the rows.
    const rows = await asRole('app', async (c) => {
      await c.query('begin');
      await c.query(`select set_config('app.org_id', $1, true)`, [owner.orgId]);
      const res = await c.query('select count(*)::int as n from vehicles where import_batch_id = $1', [
        r.batchId,
      ]);
      await c.query('rollback');
      return res.rows[0].n as number;
    });
    expect(rows).toBe(2);
  });

  it('re-validates at import: a row that became a duplicate since the preview is skipped', async () => {
    const text = 'registration,type\nGP 1,rigid\nGP 2,rigid\n';
    const p = await previewImport(ctx, 'vehicles', { fileName: 'a.csv', text });
    expect(p.validRows).toBe(2);
    await createAsset(ctx, 'vehicle', { registration: 'GP 2', kind: 'rigid' });
    const r = await commitImport(ctx, 'vehicles', {
      fileName: 'a.csv',
      text,
      idempotencyKey: p.idempotencyKey,
    });
    expect(r).toMatchObject({ imported: 1, skipped: 1 });
  });

  it('refuses a file with nothing importable, or without required headings', async () => {
    const bad = 'registration,type\nND 999-999,rigid\n';
    const p = await previewImport(ctx, 'vehicles', { fileName: 'b.csv', text: bad });
    await expect(
      commitImport(ctx, 'vehicles', { fileName: 'b.csv', text: bad, idempotencyKey: p.idempotencyKey }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      previewImport(ctx, 'vehicles', { fileName: 'c.csv', text: 'registration\nND 1\n' }),
    ).rejects.toMatchObject({
      status: 400,
      fields: { file: expect.stringMatching(/type/) },
    });
    await expect(previewImport(ctx, 'vehicles', { fileName: 'd.csv', text: '' })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('lists headings it doesn’t recognise', async () => {
    const p = await previewImport(ctx, 'vehicles', {
      fileName: 'e.csv',
      text: 'reg,type,licence expiry\nKZ 1,rigid,2027-01-01\n',
    });
    expect(p).toMatchObject({ validRows: 1, unknownColumns: ['licence_expiry'] });
  });
});

describe('trailer and driver import', () => {
  it('imports trailers with container fits', async () => {
    const text =
      'registration,type,container_fits,reefer_power,axles\nTR 1,skeletal_combo,1x40 2x20,yes,3\nTR 2,link,,,\n';
    const p = await previewImport(ctx, 'trailers', { fileName: 't.csv', text });
    expect(p.validRows).toBe(2);
    await commitImport(ctx, 'trailers', { fileName: 't.csv', text, idempotencyKey: p.idempotencyKey });
    const list = await listAssets(ctx, 'trailer', { q: 'TR' });
    expect(list.map((t) => [t.registration, t.type]).sort()).toEqual([
      ['TR 1', 'skeletal_combo'],
      ['TR 2', 'interlink'],
    ]);
  });

  it('accepts the on-screen labels, and asks rather than guesses for ambiguous words', async () => {
    const text = [
      'registration,type',
      'LB 1,Skeletal 20 ft', // label from the screen
      'LB 2,skeletal', // 20 ft or 40 ft?
      'LB 3,Superlink',
    ].join('\n');
    const p = await previewImport(ctx, 'trailers', { fileName: 'labels.csv', text });
    expect(p.rows.map((r) => [r.row, r.ok])).toEqual([
      [2, true],
      [3, false],
      [4, true],
    ]);
    expect(p.rows[1]!.errors[0]!.column).toBe('type');
    const v = await previewImport(ctx, 'vehicles', {
      fileName: 'v.csv',
      text: 'registration,type\nLB 4,truck\nLB 5,Rigid truck\nLB 6,horse\n',
    });
    expect(v.rows.map((r) => r.ok)).toEqual([false, true, true]);
  });

  it('refuses the template’s example row if it was left in', async () => {
    const { importTemplate } = await import('@/server/data');
    for (const kind of ['vehicles', 'trailers', 'drivers'] as const) {
      const t = importTemplate(kind);
      const text = [
        t.headers.join(','),
        t.example.map((v) => (v.includes(',') ? `"${v}"` : v)).join(','),
      ].join('\n');
      const p = await previewImport(ctx, kind, { fileName: 'template.csv', text });
      expect(p.rows[0]!.errors.map((e) => e.message)).toContain(
        'This is the template’s example row. Delete it.',
      );
      expect(p.validRows).toBe(0);
    }
  });

  it('imports drivers and reports bad phone numbers and duplicate codes per row', async () => {
    const text = [
      'Name,Code,Cell,Employment,Subcontractor',
      'Sipho Dlamini,D1,082 123 4567,,',
      'Thabo Nkosi,d1,0821234568,,', // same code as row 2
      'Lerato Mokoena,D3,12345,,', // bad phone
      'Pieter Botha,D4,,subcontractor,', // needs a subcontractor
      'Ayanda Zulu,D5,,subcontractor,zulu haulage',
    ].join('\n');
    const p = await previewImport(ctx, 'drivers', { fileName: 'drivers.csv', text });
    const errs = Object.fromEntries(p.rows.map((r) => [r.row, r.errors.map((e) => e.column)]));
    expect(errs).toEqual({ 2: [], 3: ['driver_code'], 4: ['phone'], 5: ['subcontractor'], 6: [] });
    const r = await commitImport(ctx, 'drivers', {
      fileName: 'drivers.csv',
      text,
      idempotencyKey: p.idempotencyKey,
    });
    expect(r).toMatchObject({ imported: 2, skipped: 3 });
    const names = (await listDrivers(ctx)).map((d) => d.fullName).sort();
    expect(names).toEqual(['Ayanda Zulu', 'Sipho Dlamini']);
  });

  it('needs fleet.manage, and personal-data access for drivers', async () => {
    const text = 'full_name,driver_code\nX,X1\n';
    await expect(
      previewImport(as(ctx, 'dispatcher'), 'vehicles', { fileName: 'x', text }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(previewImport(as(ctx, 'finance'), 'drivers', { fileName: 'x', text })).rejects.toMatchObject(
      { status: 403 },
    );
    await previewImport(as(ctx, 'fleet_manager'), 'drivers', { fileName: 'x', text });
  });

  it('never resolves another company’s depot by name', async () => {
    const other = await (await newOwner('Import B')).ctx();
    await createLocation(other, { kind: 'depot', name: 'Secret Depot', province: 'GP' });
    const p = await previewImport(ctx, 'vehicles', {
      fileName: 'x',
      text: 'registration,type,home_depot\nZZ 1,rigid,Secret Depot\n',
    });
    expect(p.rows[0]!.errors).toEqual([
      { column: 'home_depot', message: expect.stringMatching(/No active depot/) },
    ]);
  });
});
