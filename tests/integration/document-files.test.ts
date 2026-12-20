// M2 (Q-B): document scans behind the storage interface. Local folder in tests; off in production.
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addDocument,
  attachDocumentFile,
  createAsset,
  createDriver,
  getDocumentFile,
  listAuditEvents,
  listDocumentTypes,
  listDocumentsFor,
  renewDocument,
  type TenantContext,
} from '@/server/data';
import { newOwner } from '../helpers/auth';
import { as, tag } from '../helpers/master';

let dir: string;
let ctx: TenantContext;
let ctxB: TenantContext;
let vehicleId: string;
let vehicleDoc: string;
let driverDoc: string;

const pdf = (s: string) => new Uint8Array(Buffer.from(`%PDF-1.4 ${s}`));
const jpegWithGps = new Uint8Array([
  0xff,
  0xd8,
  0xff,
  0xe1,
  0x00,
  0x0c,
  ...Buffer.from('Exif GPS!!'),
  0xff,
  0xda,
  0x00,
  0x04,
  0x01,
  0x02,
  0x33,
  0x44,
  0xff,
  0xd9,
]);

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'sf-files-'));
  process.env.LOCAL_FILE_STORAGE_DIR = dir;
  ctx = await (await newOwner('Files A')).ctx();
  ctxB = await (await newOwner('Files B')).ctx();
  const types = await listDocumentTypes(ctx);
  const type = (key: string) => types.find((t) => t.key === key)!.id;
  const v = await createAsset(ctx, 'vehicle', { registration: tag('FS '), kind: 'truck_tractor' });
  vehicleId = v.id;
  vehicleDoc = (
    await addDocument(ctx, 'vehicle', v.id, {
      documentTypeId: type('vehicle_licence_disc'),
      expiresOn: '2027-06-30',
    })
  ).id;
  const d = await createDriver(ctx, { fullName: 'Ayanda Nkosi', driverCode: tag('F') });
  driverDoc = (
    await addDocument(ctx, 'driver', d.id, {
      documentTypeId: type('driving_licence'),
      number: 'DL123',
      expiresOn: '2029-01-01',
    })
  ).id;
});

afterAll(async () => {
  delete process.env.LOCAL_FILE_STORAGE_DIR;
  await rm(dir, { recursive: true, force: true });
});

describe('document scans', () => {
  it('stores a PDF under the organisation and returns it', async () => {
    await attachDocumentFile(ctx, vehicleDoc, { name: 'disc.pdf', bytes: pdf('disc') });
    const file = await getDocumentFile(ctx, vehicleDoc);
    expect(file.contentType).toBe('application/pdf');
    expect(file.fileName).toBe('disc.pdf');
    expect(Buffer.from(file.bytes).toString()).toBe('%PDF-1.4 disc');
    expect(await readdir(dir)).toContain(ctx.orgId);
  });

  it('removes photo metadata before storing', async () => {
    await attachDocumentFile(ctx, driverDoc, { name: 'licence.jpg', bytes: jpegWithGps });
    const file = await getDocumentFile(ctx, driverDoc);
    expect(file.contentType).toBe('image/jpeg');
    expect(Buffer.from(file.bytes).toString('latin1')).not.toContain('GPS');
    const orgDir = path.join(dir, ctx.orgId, 'documents');
    for (const f of await readdir(orgDir))
      expect((await readFile(path.join(orgDir, f))).toString('latin1')).not.toContain('GPS');
  });

  it('rejects files that are not PDF, JPEG or PNG, by their content', async () => {
    await expect(
      attachDocumentFile(ctx, vehicleDoc, { name: 'disc.pdf', bytes: new Uint8Array(Buffer.from('<html>')) }),
    ).rejects.toMatchObject({ fields: { file: expect.stringMatching(/PDF, JPEG or PNG/) } });
  });

  it('keeps the replaced scan and records both in the audit log without the file name', async () => {
    await attachDocumentFile(ctx, vehicleDoc, { name: 'disc-v2.pdf', bytes: pdf('second') });
    expect(Buffer.from((await getDocumentFile(ctx, vehicleDoc)).bytes).toString()).toBe('%PDF-1.4 second');
    expect(await readdir(path.join(dir, ctx.orgId, 'documents'))).toHaveLength(3);
    const rows = await listAuditEvents(ctx, { limit: 200 });
    const actions = rows.map((r) => r.action);
    expect(actions).toContain('document.file_attached');
    expect(actions).toContain('document.file_replaced');
    expect(JSON.stringify(rows)).not.toContain('disc-v2');
  });

  it('shows a driver scan only to people who may see driver details, and logs each opening', async () => {
    for (const role of ['dispatcher', 'finance'] as const)
      await expect(getDocumentFile(as(ctx, role), driverDoc)).rejects.toMatchObject({ status: 404 });
    await getDocumentFile(as(ctx, 'fleet_manager'), driverDoc);
    const rows = await listAuditEvents(ctx, { limit: 200 });
    expect(rows.filter((r) => r.action === 'document.file_viewed').length).toBeGreaterThanOrEqual(2);
    // Vehicle scans need fleet.view, which Finance doesn't have.
    await expect(getDocumentFile(as(ctx, 'finance'), vehicleDoc)).rejects.toMatchObject({ status: 404 });
    await expect(getDocumentFile(as(ctx, 'dispatcher'), vehicleDoc)).resolves.toBeTruthy();
  });

  it('only lets people who can change the document attach one', async () => {
    await expect(
      attachDocumentFile(as(ctx, 'dispatcher'), vehicleDoc, { name: 'x.pdf', bytes: pdf('x') }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      attachDocumentFile(as(ctx, 'finance'), driverDoc, { name: 'x.pdf', bytes: pdf('x') }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('hides another company’s scans', async () => {
    await expect(getDocumentFile(ctxB, vehicleDoc)).rejects.toMatchObject({ status: 404 });
    await expect(
      attachDocumentFile(ctxB, vehicleDoc, { name: 'x.pdf', bytes: pdf('x') }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('attaches only to the current version of a document', async () => {
    await renewDocument(ctx, vehicleDoc, { expiresOn: '2028-06-30' });
    await expect(
      attachDocumentFile(ctx, vehicleDoc, { name: 'old.pdf', bytes: pdf('old') }),
    ).rejects.toMatchObject({ status: 409 });
    // The old version's scan is still there for history.
    await expect(getDocumentFile(ctx, vehicleDoc)).resolves.toBeTruthy();
    const docs = await listDocumentsFor(ctx, 'vehicle', vehicleId);
    expect(docs.find((d) => d.id === vehicleDoc)?.hasFile).toBe(true);
  });

  it('is switched off when the server has no file storage', async () => {
    process.env.FILE_STORAGE = 'off';
    try {
      await expect(
        attachDocumentFile(ctx, driverDoc, { name: 'x.pdf', bytes: pdf('x') }),
      ).rejects.toMatchObject({ status: 409, message: /switched off/ });
      await expect(getDocumentFile(ctx, driverDoc)).rejects.toMatchObject({ status: 404 });
    } finally {
      delete process.env.FILE_STORAGE;
    }
  });
});
