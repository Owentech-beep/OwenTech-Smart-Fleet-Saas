'use server';
// Master-data actions (M2). Permission checks and validation live in the data layer; these carry
// the session's context, turn errors into form messages, and refresh or move to the right page.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  addDocument,
  addOdometerReading,
  attachDocumentFile,
  addStarterTerminals,
  commitImport,
  createAsset,
  createCustomer,
  createDocumentType,
  createDriver,
  createLocation,
  createSubcontractor,
  previewImport,
  renewDocument,
  setAssetArchived,
  setAvailability,
  setCustomerArchived,
  setDocumentArchived,
  setDocumentTypeArchived,
  setDriverArchived,
  setLocationArchived,
  setSubcontractorArchived,
  updateAsset,
  updateCustomer,
  updateDocument,
  updateDocumentType,
  updateDriver,
  updateExpiryWarningDays,
  updateLocation,
  updateSubcontractor,
  type AssetKind,
  type ImportPreview,
  type ImportResult,
  type TenantContext,
} from '@/server/data';
import { IMPORT_KINDS, type DocumentSubject, type ImportKind } from '@/domain/master-data';
import { CSV_MAX_BYTES } from '@/domain/csv';
import { requestMeta, tenantForAction } from '@/server/auth/session';
import { SESSION_ENDED, failure, field, formValues, type ActionState } from './state';

/** Run with the signed-in context; errors become form messages with the typed values kept. */
async function run(
  fd: FormData,
  fn: (ctx: TenantContext, values: Record<string, string>) => Promise<ActionState>,
): Promise<ActionState> {
  const t = await tenantForAction();
  if (!t) return { error: SESSION_ENDED };
  const values = formValues(fd);
  try {
    return await fn(t.ctx, values);
  } catch (e) {
    return failure(e, values);
  }
}

const archived = (fd: FormData) => field(fd, 'archived') === 'true';

// ---- Locations, customers, subcontractors ------------------------------------------------------

export async function saveLocationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  let createdId = '';
  const result = await run(fd, async (ctx, v) => {
    if (id) await updateLocation(ctx, id, v, await requestMeta());
    else createdId = (await createLocation(ctx, v, await requestMeta())).id;
    return { notice: 'Saved.' };
  });
  if (result.error) return result;
  const back = field(fd, 'returnTo');
  // Only back to a customer page (a site added from it), never anywhere a form value says.
  const toCustomer = /^\/customers\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    back,
  );
  if (createdId) redirect(toCustomer ? back : `/locations/${createdId}`);
  revalidatePath(`/locations/${id}`);
  return result;
}

export async function archiveLocationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await setLocationArchived(ctx, id, archived(fd), field(fd, 'reason'), await requestMeta());
    return { notice: archived(fd) ? 'Archived.' : 'Restored.' };
  });
  revalidatePath(`/locations/${id}`);
  return r;
}

export async function addStarterTerminalsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const r = await run(fd, async (ctx) => {
    const { added } = await addStarterTerminals(ctx, await requestMeta());
    return {
      notice: added
        ? `Added ${added} terminals. Edit them to match how you use them.`
        : 'The starter terminals are already in your list.',
    };
  });
  revalidatePath('/locations');
  return r;
}

export async function saveCustomerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  let createdId = '';
  const result = await run(fd, async (ctx, v) => {
    if (id) await updateCustomer(ctx, id, v, await requestMeta());
    else createdId = (await createCustomer(ctx, v, await requestMeta())).id;
    return { notice: 'Saved.' };
  });
  if (result.error) return result;
  if (createdId) redirect(`/customers/${createdId}`);
  revalidatePath(`/customers/${id}`);
  return result;
}

export async function archiveCustomerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await setCustomerArchived(ctx, id, archived(fd), field(fd, 'reason'), await requestMeta());
    return { notice: archived(fd) ? 'Archived.' : 'Restored.' };
  });
  revalidatePath(`/customers/${id}`);
  return r;
}

export async function saveSubcontractorAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  let createdId = '';
  const result = await run(fd, async (ctx, v) => {
    if (id) await updateSubcontractor(ctx, id, v, await requestMeta());
    else createdId = (await createSubcontractor(ctx, v, await requestMeta())).id;
    return { notice: 'Saved.' };
  });
  if (result.error) return result;
  if (createdId) redirect(`/subcontractors/${createdId}`);
  revalidatePath(`/subcontractors/${id}`);
  return result;
}

export async function archiveSubcontractorAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await setSubcontractorArchived(ctx, id, archived(fd), field(fd, 'reason'), await requestMeta());
    return { notice: archived(fd) ? 'Archived.' : 'Restored.' };
  });
  revalidatePath(`/subcontractors/${id}`);
  return r;
}

// ---- Vehicles and trailers ---------------------------------------------------------------------

const assetKind = (fd: FormData): AssetKind =>
  field(fd, 'kindOfAsset') === 'trailer' ? 'trailer' : 'vehicle';
const assetPath = (kind: AssetKind, id: string) =>
  `/fleet/${kind === 'vehicle' ? 'vehicles' : 'trailers'}/${id}`;

export async function saveAssetAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const kind = assetKind(fd);
  const id = field(fd, 'id');
  let createdId = '';
  let warnings: string[] = [];
  const result = await run(fd, async (ctx, v) => {
    if (id) warnings = (await updateAsset(ctx, kind, id, v, await requestMeta())).warnings;
    else {
      const r = await createAsset(ctx, kind, v, await requestMeta());
      createdId = r.id;
      warnings = r.warnings;
    }
    return { notice: 'Saved.', warnings: warnings.length ? warnings : undefined };
  });
  if (result.error) return result;
  if (createdId) redirect(`${assetPath(kind, createdId)}${warnings.length ? '?saved=check' : ''}`);
  revalidatePath(assetPath(kind, id));
  return result;
}

export async function setAvailabilityAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const kind = assetKind(fd);
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await setAvailability(ctx, kind, id, {
      availability: field(fd, 'availability'),
      reason: field(fd, 'reason'),
      idempotencyKey: field(fd, 'idempotencyKey'),
    });
    return { notice: 'Availability changed.' };
  });
  revalidatePath(assetPath(kind, id));
  return r;
}

export async function archiveAssetAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const kind = assetKind(fd);
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await setAssetArchived(
      ctx,
      kind,
      id,
      { archived: archived(fd), reason: field(fd, 'reason'), idempotencyKey: field(fd, 'idempotencyKey') },
      await requestMeta(),
    );
    return { notice: archived(fd) ? 'Archived.' : 'Restored.' };
  });
  revalidatePath(assetPath(kind, id));
  return r;
}

export async function addOdometerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await addOdometerReading(
      ctx,
      id,
      {
        readingKm: field(fd, 'readingKm'),
        readAt: field(fd, 'readAt'),
        rollbackReason: field(fd, 'rollbackReason'),
        correctsId: field(fd, 'correctsId') || undefined,
        note: field(fd, 'note'),
        idempotencyKey: field(fd, 'idempotencyKey'),
      },
      await requestMeta(),
    );
    return { notice: 'Reading saved.' };
  });
  revalidatePath(assetPath('vehicle', id));
  return r;
}

// ---- Drivers -----------------------------------------------------------------------------------

export async function saveDriverAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  let createdId = '';
  const result = await run(fd, async (ctx, v) => {
    if (id) await updateDriver(ctx, id, v, await requestMeta());
    else createdId = (await createDriver(ctx, v, await requestMeta())).id;
    return { notice: 'Saved.' };
  });
  if (result.error) return result;
  if (createdId) redirect(`/drivers/${createdId}`);
  revalidatePath(`/drivers/${id}`);
  return result;
}

export async function archiveDriverAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx) => {
    await setDriverArchived(
      ctx,
      id,
      { archived: archived(fd), reason: field(fd, 'reason'), idempotencyKey: field(fd, 'idempotencyKey') },
      await requestMeta(),
    );
    return { notice: archived(fd) ? 'Marked inactive and archived.' : 'Restored.' };
  });
  revalidatePath(`/drivers/${id}`);
  return r;
}

// ---- Documents ---------------------------------------------------------------------------------

const subjectPath = (subject: DocumentSubject, id: string) =>
  subject === 'driver' ? `/drivers/${id}` : assetPath(subject, id);

function subjectOf(fd: FormData): DocumentSubject {
  const s = field(fd, 'subject');
  return s === 'driver' || s === 'trailer' ? s : 'vehicle';
}

export async function addDocumentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const subject = subjectOf(fd);
  const subjectId = field(fd, 'subjectId');
  const r = await run(fd, async (ctx, v) => {
    await addDocument(ctx, subject, subjectId, v, await requestMeta());
    return { notice: 'Document added.' };
  });
  revalidatePath(subjectPath(subject, subjectId));
  return r;
}

export async function updateDocumentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const subject = subjectOf(fd);
  const r = await run(fd, async (ctx, v) => {
    await updateDocument(ctx, field(fd, 'id'), v, await requestMeta());
    return { notice: 'Document corrected.' };
  });
  revalidatePath(subjectPath(subject, field(fd, 'subjectId')));
  return r;
}

export async function renewDocumentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const subject = subjectOf(fd);
  const r = await run(fd, async (ctx, v) => {
    await renewDocument(ctx, field(fd, 'id'), v, await requestMeta());
    return { notice: 'Renewal recorded. The old document is kept in the history.' };
  });
  revalidatePath(subjectPath(subject, field(fd, 'subjectId')));
  revalidatePath('/fleet/documents');
  return r;
}

export async function attachDocumentFileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const subject = subjectOf(fd);
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0)
    return { error: 'Choose a file.', fieldErrors: { file: 'Choose a file.' } };
  const r = await run(fd, async (ctx) => {
    await attachDocumentFile(
      ctx,
      field(fd, 'id'),
      { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) },
      await requestMeta(),
    );
    return { notice: 'Scan saved.' };
  });
  revalidatePath(subjectPath(subject, field(fd, 'subjectId')));
  return r;
}

export async function archiveDocumentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const subject = subjectOf(fd);
  const r = await run(fd, async (ctx) => {
    await setDocumentArchived(ctx, field(fd, 'id'), archived(fd), field(fd, 'reason'), await requestMeta());
    return { notice: archived(fd) ? 'Document archived.' : 'Document restored.' };
  });
  revalidatePath(subjectPath(subject, field(fd, 'subjectId')));
  return r;
}

export async function saveDocumentTypeAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = field(fd, 'id');
  const r = await run(fd, async (ctx, v) => {
    if (id) await updateDocumentType(ctx, id, v, await requestMeta());
    else await createDocumentType(ctx, v, await requestMeta());
    return { notice: id ? 'Saved.' : 'Document type added.' };
  });
  revalidatePath('/fleet/document-types');
  return r;
}

export async function archiveDocumentTypeAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const r = await run(fd, async (ctx) => {
    await setDocumentTypeArchived(ctx, field(fd, 'id'), archived(fd), await requestMeta());
    return { notice: archived(fd) ? 'Archived.' : 'Restored.' };
  });
  revalidatePath('/fleet/document-types');
  return r;
}

export async function expiryWarningDaysAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const r = await run(fd, async (ctx) => {
    await updateExpiryWarningDays(ctx, field(fd, 'expiryWarningDays'), await requestMeta());
    return { notice: 'Saved.' };
  });
  revalidatePath('/fleet/documents');
  revalidatePath('/fleet/document-types');
  return r;
}

// ---- Imports -----------------------------------------------------------------------------------

export interface ImportState extends ActionState {
  preview?: ImportPreview;
  result?: ImportResult;
  /** The file's text, kept between preview and import so the same rows are imported. */
  text?: string;
  /** Which preview an import result belongs to (its idempotency key). */
  key?: string;
}

function importKind(fd: FormData): ImportKind {
  const k = field(fd, 'importKind');
  return (IMPORT_KINDS as readonly string[]).includes(k) ? (k as ImportKind) : 'vehicles';
}

export async function previewImportAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0)
    return { error: 'Choose a CSV file.', fieldErrors: { file: 'Choose a CSV file.' } };
  if (file.size > CSV_MAX_BYTES)
    return {
      error: 'The file is larger than 1 MB. Split it into smaller files.',
      fieldErrors: { file: 'Too large.' },
    };
  const text = await file.text();
  const t = await tenantForAction();
  if (!t) return { error: SESSION_ENDED };
  try {
    const preview = await previewImport(t.ctx, importKind(fd), { fileName: file.name, text });
    return { preview, text };
  } catch (e) {
    return failure(e);
  }
}

export async function commitImportAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const key = field(fd, 'idempotencyKey');
  const t = await tenantForAction();
  if (!t) return { error: SESSION_ENDED, key };
  const kind = importKind(fd);
  try {
    const result = await commitImport(
      t.ctx,
      kind,
      { fileName: field(fd, 'fileName'), text: field(fd, 'text'), idempotencyKey: key },
      await requestMeta(),
    );
    revalidatePath(kind === 'drivers' ? '/drivers' : `/fleet/${kind}`);
    return { result, key };
  } catch (e) {
    return { ...failure(e), key };
  }
}
