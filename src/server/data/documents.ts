// Document types and documents with expiry dates (M2): licence discs, roadworthies, insurance,
// driving licences, PrDPs. A renewal is a new document; the one it replaces is kept.
//
// Who sees what:
//   vehicle and trailer documents   view: fleet.view           change: fleet.manage
//   driver documents                type, status and expiry: drivers.contact.view
//                                   + number, notes and file: drivers.pii.view
//                                   change: fleet.manage and drivers.pii.view
import 'server-only';
import crypto from 'node:crypto';
import { and, asc, count, desc, eq, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { addDays, expiryStatus, todayIn, type ExpiryStatus } from '../../domain/dates';
import { SYSTEM_DOCUMENT_TYPES, type DocumentSubject } from '../../domain/master-data';
import { checkDocument, checkDocumentType, type DocumentInput } from '../../domain/master-validation';
import { prepareUpload } from '../../domain/files';
import { fileStore } from '../storage';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors';
import type { Tx } from './db';
import { clock, recordAudit, type RequestMeta } from './internal';
import { changes, idOrNotFound, reasonText, uniqueViolation, valid } from './master-common';
import * as s from './schema';
import { assertCan, can, withTenant, type TenantContext } from './tenant';

type Raw = Record<string, string | undefined>;

// ---- Permissions by subject -------------------------------------------------------------------

function canView(ctx: TenantContext, subject: DocumentSubject): boolean {
  return subject === 'driver' ? can(ctx, 'drivers.contact.view') : can(ctx, 'fleet.view');
}

/** Numbers, notes and files: personal data for drivers. */
function canSeeDetail(ctx: TenantContext, subject: DocumentSubject): boolean {
  return subject === 'driver' ? can(ctx, 'drivers.pii.view') : can(ctx, 'fleet.view');
}

function assertCanView(ctx: TenantContext, subject: DocumentSubject): void {
  if (!canView(ctx, subject))
    throw new ForbiddenError(subject === 'driver' ? 'drivers.contact.view' : 'fleet.view');
}

function assertCanManage(ctx: TenantContext, subject: DocumentSubject): void {
  assertCan(ctx, 'fleet.manage');
  if (subject === 'driver') assertCan(ctx, 'drivers.pii.view');
}

// ---- Document types ---------------------------------------------------------------------------

/** Add any missing system types (at signup, and for organisations created before M2). */
export async function ensureSystemDocumentTypes(tx: Tx, orgId: string): Promise<void> {
  const now = clock.now();
  await tx
    .insert(s.documentTypes)
    .values(
      SYSTEM_DOCUMENT_TYPES.map((t) => ({
        organisationId: orgId,
        key: t.key,
        name: t.name,
        appliesTo: t.appliesTo,
        hasNumber: t.hasNumber,
        blocksDispatchWhenExpired: t.blocksDispatchWhenExpired,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoNothing();
}

export interface DocumentTypeRow {
  id: string;
  key: string | null;
  name: string;
  appliesTo: DocumentSubject;
  hasNumber: boolean;
  blocksDispatchWhenExpired: boolean;
  archivedAt: Date | null;
}

export async function listDocumentTypes(
  ctx: TenantContext,
  opts: { appliesTo?: DocumentSubject; includeArchived?: boolean } = {},
): Promise<DocumentTypeRow[]> {
  if (!can(ctx, 'fleet.view') && !can(ctx, 'drivers.contact.view')) assertCan(ctx, 'fleet.view');
  return withTenant(ctx, async (tx) => {
    const [existing] = await tx.select({ n: count() }).from(s.documentTypes);
    if (!existing?.n) await ensureSystemDocumentTypes(tx, ctx.orgId);
    const t = s.documentTypes;
    const where: (SQL | undefined)[] = [];
    if (!opts.includeArchived) where.push(isNull(t.archivedAt));
    if (opts.appliesTo) where.push(eq(t.appliesTo, opts.appliesTo));
    return tx
      .select({
        id: t.id,
        key: t.key,
        name: t.name,
        appliesTo: t.appliesTo,
        hasNumber: t.hasNumber,
        blocksDispatchWhenExpired: t.blocksDispatchWhenExpired,
        archivedAt: t.archivedAt,
      })
      .from(t)
      .where(and(...where))
      .orderBy(asc(t.appliesTo), asc(t.archivedAt), asc(t.name));
  });
}

const TYPE_UNIQUE = {
  document_types_org_name: [
    'name',
    'There is already a document type with that name for this kind of record.',
  ],
} as const satisfies Record<string, [string, string]>;

export async function createDocumentType(
  ctx: TenantContext,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  assertCan(ctx, 'fleet.manage');
  const { value } = valid(checkDocumentType(raw));
  return withTenant(ctx, async (tx) => {
    const now = clock.now();
    const [row] = await tx
      .insert(s.documentTypes)
      .values({ organisationId: ctx.orgId, ...value, createdAt: now, updatedAt: now })
      .returning({ id: s.documentTypes.id })
      .catch((e) => uniqueViolation(e, TYPE_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'document_type.created',
      targetType: 'document_type',
      targetId: row!.id,
      details: value as unknown as Record<string, unknown>,
      ip: meta.ip,
    });
    return { id: row!.id };
  });
}

/** What a type applies to can't change: its documents are keyed to it. */
export async function updateDocumentType(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'fleet.manage');
  const typeId = idOrNotFound(id, 'document type');
  await withTenant(ctx, async (tx) => {
    const [before] = await tx
      .select()
      .from(s.documentTypes)
      .where(and(eq(s.documentTypes.organisationId, ctx.orgId), eq(s.documentTypes.id, typeId)))
      .for('update');
    if (!before) throw new NotFoundError('document type');
    const { value } = valid(checkDocumentType({ ...raw, appliesTo: before.appliesTo }));
    const after = {
      name: value.name,
      hasNumber: value.hasNumber,
      blocksDispatchWhenExpired: value.blocksDispatchWhenExpired,
    };
    const diff = changes(before, after);
    if (!diff.changed.length) return;
    await tx
      .update(s.documentTypes)
      .set({ ...after, updatedAt: clock.now() })
      .where(and(eq(s.documentTypes.organisationId, ctx.orgId), eq(s.documentTypes.id, typeId)))
      .catch((e) => uniqueViolation(e, TYPE_UNIQUE));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'document_type.updated',
      targetType: 'document_type',
      targetId: typeId,
      details: diff,
      ip: meta.ip,
    });
  });
}

export async function setDocumentTypeArchived(
  ctx: TenantContext,
  id: string,
  archived: boolean,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'fleet.manage');
  const typeId = idOrNotFound(id, 'document type');
  await withTenant(ctx, async (tx) => {
    const now = clock.now();
    const rows = await tx
      .update(s.documentTypes)
      .set(
        archived
          ? { archivedAt: now, archivedBy: ctx.userId ?? null, updatedAt: now }
          : { archivedAt: null, archivedBy: null, updatedAt: now },
      )
      .where(and(eq(s.documentTypes.organisationId, ctx.orgId), eq(s.documentTypes.id, typeId)))
      .returning({ name: s.documentTypes.name })
      .catch((e) => uniqueViolation(e, TYPE_UNIQUE));
    if (!rows[0]) throw new NotFoundError('document type');
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: archived ? 'document_type.archived' : 'document_type.restored',
      targetType: 'document_type',
      targetId: typeId,
      details: { name: rows[0].name },
      ip: meta.ip,
    });
  });
}

// ---- Documents --------------------------------------------------------------------------------

export interface DocumentRow {
  id: string;
  subject: DocumentSubject;
  subjectId: string;
  documentTypeId: string;
  typeName: string;
  blocksDispatchWhenExpired: boolean;
  issuedOn: string | null;
  expiresOn: string | null;
  status: ExpiryStatus;
  supersededAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  /** Undefined when this user may not see it (driver documents without drivers.pii.view). */
  number?: string | null;
  notes?: string | null;
  hasFile?: boolean;
  fileName?: string | null;
}

/** Today in the organisation's time zone and its warning window (days), for expiry states. */
export async function expirySettings(tx: Tx, orgId: string): Promise<{ today: string; warningDays: number }> {
  const [o] = await tx
    .select({ tz: s.organisations.timezone, days: s.organisations.expiryWarningDays })
    .from(s.organisations)
    .where(eq(s.organisations.id, orgId));
  return { today: todayIn(o?.tz ?? 'Africa/Johannesburg', clock.now()), warningDays: o?.days ?? 30 };
}

const subjectColumn = (subject: DocumentSubject) =>
  subject === 'vehicle'
    ? s.documents.vehicleId
    : subject === 'trailer'
      ? s.documents.trailerId
      : s.documents.driverId;

function toDocumentRow(
  ctx: TenantContext,
  d: typeof s.documents.$inferSelect,
  type: { name: string; blocksDispatchWhenExpired: boolean },
  settings: { today: string; warningDays: number },
): DocumentRow {
  const subject = d.subjectKind;
  const row: DocumentRow = {
    id: d.id,
    subject,
    subjectId: (d.vehicleId ?? d.trailerId ?? d.driverId)!,
    documentTypeId: d.documentTypeId,
    typeName: type.name,
    blocksDispatchWhenExpired: type.blocksDispatchWhenExpired,
    issuedOn: d.issuedOn,
    expiresOn: d.expiresOn,
    status: expiryStatus(d.expiresOn, settings.today, settings.warningDays),
    supersededAt: d.supersededAt,
    archivedAt: d.archivedAt,
    createdAt: d.createdAt,
  };
  if (canSeeDetail(ctx, subject)) {
    row.number = d.number;
    row.notes = d.notes;
    row.hasFile = d.fileKey !== null;
    row.fileName = d.fileName;
  }
  return row;
}

async function assertSubjectExists(
  tx: Tx,
  orgId: string,
  subject: DocumentSubject,
  id: string,
  active: boolean,
) {
  const t = subject === 'vehicle' ? s.vehicles : subject === 'trailer' ? s.trailers : s.drivers;
  const [row] = await tx
    .select({ archivedAt: t.archivedAt })
    .from(t)
    .where(and(eq(t.organisationId, orgId), eq(t.id, id)));
  if (!row) throw new NotFoundError(subject);
  if (active && row.archivedAt) throw new ConflictError(`This ${subject} is archived.`);
}

/** Current documents first, then replaced and archived ones (history). */
export async function listDocumentsFor(
  ctx: TenantContext,
  subject: DocumentSubject,
  subjectId: string,
): Promise<DocumentRow[]> {
  assertCanView(ctx, subject);
  const id = idOrNotFound(subjectId, subject);
  return withTenant(ctx, async (tx) => {
    await assertSubjectExists(tx, ctx.orgId, subject, id, false);
    const settings = await expirySettings(tx, ctx.orgId);
    const rows = await tx
      .select({
        d: s.documents,
        name: s.documentTypes.name,
        blocks: s.documentTypes.blocksDispatchWhenExpired,
      })
      .from(s.documents)
      .innerJoin(
        s.documentTypes,
        and(
          eq(s.documentTypes.organisationId, s.documents.organisationId),
          eq(s.documentTypes.id, s.documents.documentTypeId),
        ),
      )
      .where(eq(subjectColumn(subject), id))
      .orderBy(
        sql`(${s.documents.supersededAt} is not null or ${s.documents.archivedAt} is not null)`,
        asc(s.documents.expiresOn),
        desc(s.documents.createdAt),
      );
    return rows.map((r) =>
      toDocumentRow(ctx, r.d, { name: r.name, blocksDispatchWhenExpired: r.blocks }, settings),
    );
  });
}

async function documentType(tx: Tx, orgId: string, id: string, subject: DocumentSubject) {
  const [t] = await tx
    .select()
    .from(s.documentTypes)
    .where(and(eq(s.documentTypes.organisationId, orgId), eq(s.documentTypes.id, id)));
  if (!t || t.archivedAt || t.appliesTo !== subject)
    throw new ValidationError('Choose a document type for this record.', {
      documentTypeId: 'Choose a document type for this record.',
    });
  return t;
}

function documentValues(v: DocumentInput, hasNumber: boolean) {
  return {
    documentTypeId: v.documentTypeId,
    number: hasNumber ? v.number : null,
    issuedOn: v.issuedOn,
    expiresOn: v.expiresOn,
    notes: v.notes,
  };
}

/** Driver document numbers are personal: audited by field name only. */
const personalFor = (subject: DocumentSubject) => (subject === 'driver' ? ['number', 'notes'] : []);

export async function addDocument(
  ctx: TenantContext,
  subject: DocumentSubject,
  subjectId: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  assertCanManage(ctx, subject);
  const id = idOrNotFound(subjectId, subject);
  const { value } = valid(checkDocument(raw));
  return withTenant(ctx, async (tx) => {
    await assertSubjectExists(tx, ctx.orgId, subject, id, true);
    const type = await documentType(tx, ctx.orgId, value.documentTypeId, subject);
    const docId = await insertDocument(tx, ctx, subject, id, value, type.hasNumber);
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'document.added',
      targetType: subject,
      targetId: id,
      details: { documentId: docId, type: type.name, expiresOn: value.expiresOn },
      ip: meta.ip,
    });
    return { id: docId };
  });
}

async function insertDocument(
  tx: Tx,
  ctx: TenantContext,
  subject: DocumentSubject,
  subjectId: string,
  value: DocumentInput,
  hasNumber: boolean,
): Promise<string> {
  const now = clock.now();
  const [row] = await tx
    .insert(s.documents)
    .values({
      organisationId: ctx.orgId,
      subjectKind: subject,
      vehicleId: subject === 'vehicle' ? subjectId : null,
      trailerId: subject === 'trailer' ? subjectId : null,
      driverId: subject === 'driver' ? subjectId : null,
      ...documentValues(value, hasNumber),
      createdBy: ctx.userId ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: s.documents.id });
  return row!.id;
}

async function lockDocument(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select()
    .from(s.documents)
    .where(and(eq(s.documents.organisationId, orgId), eq(s.documents.id, id)))
    .for('update');
  if (!row) throw new NotFoundError('document');
  return row;
}

/** Find a document's subject without revealing it to someone who can't see that kind. */
async function documentForManage(tx: Tx, ctx: TenantContext, id: string) {
  const doc = await lockDocument(tx, ctx.orgId, id);
  if (!canView(ctx, doc.subjectKind)) throw new NotFoundError('document');
  assertCanManage(ctx, doc.subjectKind);
  return doc;
}

/** Fix what was typed wrong. A renewal is `renewDocument`, not an edit. */
export async function updateDocument(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<void> {
  const docId = idOrNotFound(id, 'document');
  const { value } = valid(checkDocument(raw));
  await withTenant(ctx, async (tx) => {
    const before = await documentForManage(tx, ctx, docId);
    if (before.supersededAt || before.archivedAt)
      throw new ConflictError('This document has been replaced or archived and can no longer be edited.');
    if (value.documentTypeId !== before.documentTypeId)
      throw new ValidationError('To change the type, archive this document and add a new one.', {
        documentTypeId: 'The type can’t be changed.',
      });
    const type = await documentType(tx, ctx.orgId, before.documentTypeId, before.subjectKind);
    const after = documentValues(value, type.hasNumber);
    const diff = changes(before, after, personalFor(before.subjectKind));
    if (!diff.changed.length) return;
    await tx
      .update(s.documents)
      .set({ ...after, updatedAt: clock.now() })
      .where(and(eq(s.documents.organisationId, ctx.orgId), eq(s.documents.id, docId)));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'document.updated',
      targetType: before.subjectKind,
      targetId: (before.vehicleId ?? before.trailerId ?? before.driverId)!,
      details: { documentId: docId, ...diff },
      ip: meta.ip,
    });
  });
}

/** Record the renewed document; the old one is kept as history, pointing at the new one. */
export async function renewDocument(
  ctx: TenantContext,
  id: string,
  raw: Raw,
  meta: RequestMeta = {},
): Promise<{ id: string }> {
  const docId = idOrNotFound(id, 'document');
  return withTenant(ctx, async (tx) => {
    const old = await documentForManage(tx, ctx, docId);
    if (old.supersededAt) throw new ConflictError('This document has already been renewed.');
    if (old.archivedAt) throw new ConflictError('This document is archived.');
    const { value } = valid(checkDocument({ ...raw, documentTypeId: old.documentTypeId }));
    const subjectId = (old.vehicleId ?? old.trailerId ?? old.driverId)!;
    await assertSubjectExists(tx, ctx.orgId, old.subjectKind, subjectId, true);
    const type = await documentType(tx, ctx.orgId, old.documentTypeId, old.subjectKind);
    const newId = await insertDocument(tx, ctx, old.subjectKind, subjectId, value, type.hasNumber);
    const now = clock.now();
    await tx
      .update(s.documents)
      .set({ supersededById: newId, supersededAt: now, updatedAt: now })
      .where(and(eq(s.documents.organisationId, ctx.orgId), eq(s.documents.id, docId)));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'document.renewed',
      targetType: old.subjectKind,
      targetId: subjectId,
      details: { documentId: newId, replaces: docId, type: type.name, expiresOn: value.expiresOn },
      ip: meta.ip,
    });
    return { id: newId };
  });
}

/** For a document recorded in error. Kept, and shown in the history. */
export async function setDocumentArchived(
  ctx: TenantContext,
  id: string,
  archived: boolean,
  reason?: string,
  meta: RequestMeta = {},
): Promise<void> {
  const docId = idOrNotFound(id, 'document');
  const why = reasonText(reason, false);
  await withTenant(ctx, async (tx) => {
    const doc = await documentForManage(tx, ctx, docId);
    if (Boolean(doc.archivedAt) === archived) return;
    const now = clock.now();
    await tx
      .update(s.documents)
      .set(
        archived
          ? { archivedAt: now, archivedBy: ctx.userId ?? null, archiveReason: why, updatedAt: now }
          : { archivedAt: null, archivedBy: null, archiveReason: null, updatedAt: now },
      )
      .where(and(eq(s.documents.organisationId, ctx.orgId), eq(s.documents.id, docId)));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: archived ? 'document.archived' : 'document.restored',
      targetType: doc.subjectKind,
      targetId: (doc.vehicleId ?? doc.trailerId ?? doc.driverId)!,
      details: { documentId: docId, reason: why },
      ip: meta.ip,
    });
  });
}

// ---- Scans ------------------------------------------------------------------------------------

/**
 * Attach a scan or photo to a current document. Same rights as changing the document. The type is
 * read from the bytes and image metadata is removed first. A replaced scan stays in storage.
 */
export async function attachDocumentFile(
  ctx: TenantContext,
  id: string,
  file: { name: string; bytes: Uint8Array },
  meta: RequestMeta = {},
): Promise<void> {
  const docId = idOrNotFound(id, 'document');
  const store = fileStore();
  if (!store)
    throw new ConflictError(
      'File uploads are switched off on this server until private file storage is set up.',
    );
  const prepared = prepareUpload(file.name, file.bytes);
  if (!prepared.ok) throw new ValidationError(prepared.error, { file: prepared.error });
  await withTenant(ctx, async (tx) => {
    const doc = await documentForManage(tx, ctx, docId);
    if (doc.supersededAt || doc.archivedAt)
      throw new ConflictError(
        'This document has been replaced or archived. Attach the scan to the current one.',
      );
    // The organisation in the key comes from the session, never the request.
    const key = `${ctx.orgId}/documents/${crypto.randomUUID()}`;
    await store.put(key, prepared.bytes);
    await tx
      .update(s.documents)
      .set({
        fileKey: key,
        fileName: prepared.fileName,
        fileContentType: prepared.contentType,
        fileSizeBytes: prepared.bytes.length,
        updatedAt: clock.now(),
      })
      .where(and(eq(s.documents.organisationId, ctx.orgId), eq(s.documents.id, docId)));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: doc.fileKey ? 'document.file_replaced' : 'document.file_attached',
      targetType: doc.subjectKind,
      targetId: (doc.vehicleId ?? doc.trailerId ?? doc.driverId)!,
      // The file name can hold personal details, so it isn't recorded.
      details: { documentId: docId, contentType: prepared.contentType, sizeBytes: prepared.bytes.length },
      ip: meta.ip,
    });
  });
}

/**
 * A document's scan for download. Vehicle and trailer scans need fleet.view; driver scans need
 * drivers.pii.view, and each opening is recorded in the audit log. Anything else is "not found".
 */
export async function getDocumentFile(
  ctx: TenantContext,
  id: string,
  meta: RequestMeta = {},
): Promise<{ bytes: Uint8Array; fileName: string; contentType: string }> {
  const docId = idOrNotFound(id, 'document');
  const store = fileStore();
  return withTenant(ctx, async (tx) => {
    const [doc] = await tx
      .select()
      .from(s.documents)
      .where(and(eq(s.documents.organisationId, ctx.orgId), eq(s.documents.id, docId)));
    if (!doc || !doc.fileKey || !canSeeDetail(ctx, doc.subjectKind) || !store)
      throw new NotFoundError('document');
    const bytes = await store.get(doc.fileKey);
    if (!bytes) throw new NotFoundError('document');
    if (doc.subjectKind === 'driver')
      await recordAudit(tx, ctx.orgId, {
        actorUserId: ctx.userId ?? null,
        action: 'document.file_viewed',
        targetType: 'driver',
        targetId: doc.driverId!,
        details: { documentId: docId },
        ip: meta.ip,
      });
    return { bytes, fileName: doc.fileName!, contentType: doc.fileContentType! };
  });
}

// ---- Expiring documents -----------------------------------------------------------------------

export interface ExpiringDocument extends DocumentRow {
  /** Registration and fleet number, or the driver's name and code. */
  subjectLabel: string;
  subjectDetail: string | null;
  /** The document or the record it belongs to is sample data (rule 2): never counted as real. */
  isSample: boolean;
}

/**
 * Current documents (not replaced, not archived) on active records that are expired or expire
 * within the warning window (criterion 9). Each kind is included only if this user may see it.
 */
export async function listExpiringDocuments(ctx: TenantContext): Promise<{
  rows: ExpiringDocument[];
  today: string;
  warningDays: number;
  included: DocumentSubject[];
}> {
  const included = (['vehicle', 'trailer', 'driver'] as const).filter((k) => canView(ctx, k));
  if (!included.length) assertCan(ctx, 'fleet.view');
  return withTenant(ctx, async (tx) => {
    const settings = await expirySettings(tx, ctx.orgId);
    const d = s.documents;
    const until = addDays(settings.today, settings.warningDays);
    const rows = await tx
      .select({
        d,
        name: s.documentTypes.name,
        blocks: s.documentTypes.blocksDispatchWhenExpired,
        vReg: s.vehicles.registration,
        vFleet: s.vehicles.fleetNumber,
        tReg: s.trailers.registration,
        tFleet: s.trailers.fleetNumber,
        driverName: s.drivers.fullName,
        driverCode: s.drivers.driverCode,
        vSample: s.vehicles.isSample,
        tSample: s.trailers.isSample,
        dSample: s.drivers.isSample,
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
      .leftJoin(s.drivers, and(eq(s.drivers.organisationId, d.organisationId), eq(s.drivers.id, d.driverId)))
      .where(
        and(
          inArray(d.subjectKind, included),
          isNull(d.supersededAt),
          isNull(d.archivedAt),
          lte(d.expiresOn, until),
          or(
            and(eq(d.subjectKind, 'vehicle'), isNull(s.vehicles.archivedAt)),
            and(eq(d.subjectKind, 'trailer'), isNull(s.trailers.archivedAt)),
            and(eq(d.subjectKind, 'driver'), isNull(s.drivers.archivedAt)),
          ),
        ),
      )
      .orderBy(asc(d.expiresOn), asc(s.documentTypes.name))
      .limit(1000);
    return {
      rows: rows.map((r) => ({
        ...toDocumentRow(ctx, r.d, { name: r.name, blocksDispatchWhenExpired: r.blocks }, settings),
        subjectLabel: (r.vReg ?? r.tReg ?? r.driverName)!,
        subjectDetail: r.vFleet ?? r.tFleet ?? r.driverCode ?? null,
        isSample: r.d.isSample || !!(r.vSample ?? r.tSample ?? r.dSample),
      })),
      today: settings.today,
      warningDays: settings.warningDays,
      included,
    };
  });
}

// ---- Worst expiry per record (the lists' Documents column, blueprint §8.2) -------------------

export interface WorstExpiry {
  /** The current document that expires first (expired before due before valid before none). */
  status: ExpiryStatus;
  typeName: string;
  blocksDispatchWhenExpired: boolean;
  /** How many current documents on the record are expired or due, this one included. */
  needingAction: number;
}

/**
 * For each of `subjectIds`, its current document (not replaced, not archived) that expires first.
 * A record with no current documents is absent from the map. Only type, status and expiry are
 * returned, never numbers or files, so `drivers.contact.view` is enough for drivers (the same
 * rule as their documents panel); vehicles and trailers need `fleet.view`.
 */
export async function worstDocumentExpiry(
  ctx: TenantContext,
  subject: DocumentSubject,
  subjectIds: string[],
): Promise<Map<string, WorstExpiry>> {
  assertCanView(ctx, subject);
  const out = new Map<string, WorstExpiry>();
  if (!subjectIds.length) return out;
  return withTenant(ctx, async (tx) => {
    const settings = await expirySettings(tx, ctx.orgId);
    const d = s.documents;
    const col = subjectColumn(subject);
    const rows = await tx
      .select({
        subjectId: col,
        expiresOn: d.expiresOn,
        name: s.documentTypes.name,
        blocks: s.documentTypes.blocksDispatchWhenExpired,
      })
      .from(d)
      .innerJoin(
        s.documentTypes,
        and(eq(s.documentTypes.organisationId, d.organisationId), eq(s.documentTypes.id, d.documentTypeId)),
      )
      .where(
        and(
          eq(d.subjectKind, subject),
          inArray(col, subjectIds),
          isNull(d.supersededAt),
          isNull(d.archivedAt),
        ),
      )
      // Earliest expiry first, so the first row per record is its worst; no expiry date last.
      .orderBy(sql`${d.expiresOn} asc nulls last`, asc(s.documentTypes.name));
    for (const r of rows) {
      const id = r.subjectId!;
      const status = expiryStatus(r.expiresOn, settings.today, settings.warningDays);
      const acting = status.state === 'expired' || status.state === 'due' ? 1 : 0;
      const seen = out.get(id);
      if (seen) seen.needingAction += acting;
      else
        out.set(id, {
          status,
          typeName: r.name,
          blocksDispatchWhenExpired: r.blocks,
          needingAction: acting,
        });
    }
    return out;
  });
}

export async function updateExpiryWarningDays(
  ctx: TenantContext,
  raw: string,
  meta: RequestMeta = {},
): Promise<void> {
  assertCan(ctx, 'org.settings.update');
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > 180)
    throw new ValidationError('Enter a number of days from 1 to 180.', {
      expiryWarningDays: 'From 1 to 180 days.',
    });
  await withTenant(ctx, async (tx) => {
    const [before] = await tx
      .select({ days: s.organisations.expiryWarningDays })
      .from(s.organisations)
      .where(eq(s.organisations.id, ctx.orgId));
    if (!before) throw new NotFoundError('organisation');
    if (before.days === days) return;
    await tx
      .update(s.organisations)
      .set({ expiryWarningDays: days })
      .where(eq(s.organisations.id, ctx.orgId));
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: 'organisation.expiry_warning_days_changed',
      targetType: 'organisation',
      targetId: ctx.orgId,
      details: { before: before.days, after: days },
      ip: meta.ip,
    });
  });
}
