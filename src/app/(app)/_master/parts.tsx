// Server-side parts shared by the master-data pages (M2).
import crypto from 'node:crypto';
import { notFound } from 'next/navigation';
import { listDocumentTypes, listDocumentsFor, type StatusEvent, type TenantContext } from '@/server/data';
import { NotFoundError } from '@/server/errors';
import { uploadsEnabled } from '@/server/storage';
import {
  AVAILABILITY_LABELS,
  SOURCE_TYPE_LABELS,
  type Availability,
  type DocumentSubject,
} from '@/domain/master-data';
import { Panel } from '../../_components/frame';
import { ADD_DOCUMENT_ID, DOCUMENTS_HEADING_ID } from './ids';
import { formatDateTime } from '../../_components/format';
import {
  DataTable,
  Disclosure,
  DispatchBlockNote,
  ExpiryBadge,
  StatusMark,
  formatCalendarDate,
} from '../../_components/records';
import type { HistoryItem } from '../../_components/detail';
import { focusRing } from '../../_components/styles';
import { AddDocumentForm, DocumentActions } from './forms';

/** Another company's record, or a malformed ID, is a plain 404 page. */
export async function found<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}

/** A fresh idempotency key per page render: a double-clicked form saves once. */
export function newKey(): string {
  return crypto.randomUUID();
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function param(sp: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const v = sp[name];
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, 100) : undefined;
}

type Documents = Awaited<ReturnType<typeof listDocumentsFor>>;
type DocumentTypes = Awaited<ReturnType<typeof listDocumentTypes>>;

/** A record's documents and the types it can have. The caller has checked the viewer may see them. */
export async function documentsOf(
  ctx: TenantContext,
  subject: DocumentSubject,
  subjectId: string,
): Promise<{ docs: Documents; types: DocumentTypes }> {
  const [docs, types] = await Promise.all([
    listDocumentsFor(ctx, subject, subjectId),
    listDocumentTypes(ctx, { appliesTo: subject }),
  ]);
  return { docs, types };
}

export const currentDocuments = (docs: Documents) => docs.filter((d) => !d.supersededAt && !d.archivedAt);

/** The current document of a system type (by key), the one valid longest if there are several. */
export function documentOfType(docs: Documents, types: DocumentTypes, key: string) {
  const type = types.find((t) => t.key === key);
  if (!type) return { type: undefined, doc: undefined };
  const doc = currentDocuments(docs)
    .filter((d) => d.documentTypeId === type.id)
    .sort((a, b) => (b.expiresOn ?? '9999').localeCompare(a.expiresOn ?? '9999'))[0];
  return { type, doc };
}

/** A document's state in one word, for a tile too narrow for "Expires in 14 days" (the date is above). */
export function ExpiryState({ state }: { state: Documents[number]['status']['state'] }) {
  if (state === 'expired')
    return (
      <StatusMark kind="attention-critical" icon="octagon-x">
        Expired
      </StatusMark>
    );
  if (state === 'due')
    return (
      <StatusMark kind="attention-signal" icon="triangle-alert">
        Due
      </StatusMark>
    );
  return (
    <StatusMark kind="plain" icon="check">
      {state === 'valid' ? 'Valid' : 'No expiry date'}
    </StatusMark>
  );
}

/** "2 expired", "1 due", or "All valid": the short line under a count of documents. */
export function DocumentStates({ docs }: { docs: Documents }) {
  const expired = docs.filter((d) => d.status.state === 'expired').length;
  const due = docs.filter((d) => d.status.state === 'due').length;
  if (!expired && !due)
    return (
      <StatusMark kind="plain" icon="check">
        None due
      </StatusMark>
    );
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {expired ? (
        <StatusMark kind="attention-critical" icon="octagon-x">
          {expired} expired
        </StatusMark>
      ) : null}
      {due ? (
        <StatusMark kind="attention-signal" icon="triangle-alert">
          {due} due
        </StatusMark>
      ) : null}
    </span>
  );
}

export function DocumentsPanel({
  docs,
  types,
  subject,
  subjectId,
  canManage,
  archived,
  className,
}: {
  docs: Documents;
  types: DocumentTypes;
  subject: DocumentSubject;
  subjectId: string;
  canManage: boolean;
  archived: boolean;
  className?: string;
}) {
  const current = currentDocuments(docs);
  const history = docs.filter((d) => d.supersededAt || d.archivedAt);
  const typeById = new Map(types.map((t) => [t.id, t]));
  return (
    <Panel
      title="Documents and expiry dates"
      icon="file-clock"
      className={className}
      headingId={DOCUMENTS_HEADING_ID}
      intro={
        subject === 'driver'
          ? 'Licences, PrDPs and other credentials your company tracks. You decide which ones apply.'
          : 'Licence disc, roadworthy, insurance and anything else your company tracks. You decide which ones apply.'
      }
    >
      {current.length === 0 ? (
        <p className="text-muted">No documents recorded yet.</p>
      ) : (
        // The document first, its status second (§9.5), so expired and due ones scan down one column.
        <DataTable
          caption="Current documents"
          rows={current}
          rowKey={(d) => d.id}
          columns={[
            {
              header: 'Document',
              cell: (d) => (
                <span className="flex flex-col">
                  <span className="font-semibold">{d.typeName}</span>
                  {/* Left out, not masked, for a viewer who may not see it. */}
                  {d.number ? <span className="text-muted text-small">No. {d.number}</span> : null}
                </span>
              ),
            },
            {
              header: 'Status',
              status: true,
              cell: (d) => (
                <span className="flex flex-col items-start gap-1 max-sm:items-end">
                  <ExpiryBadge status={d.status} />
                  {d.expiresOn ? (
                    <span className="text-muted text-small">{formatCalendarDate(d.expiresOn)}</span>
                  ) : null}
                  {/* Only under an expired plate (§8.2); valid documents carry no dispatch line. */}
                  {d.status.state === 'expired' && d.blocksDispatchWhenExpired ? <DispatchBlockNote /> : null}
                </span>
              ),
            },
            // Scans: only where this viewer may see them, and only if uploads are on or one exists.
            ...(current.some((d) => d.hasFile !== undefined) &&
            (uploadsEnabled() || current.some((d) => d.hasFile))
              ? [
                  {
                    header: 'Scan',
                    cell: (d: (typeof current)[number]) =>
                      d.hasFile ? (
                        <a
                          href={`/api/documents/${d.id}/file`}
                          className={`text-ink rounded-xs underline underline-offset-4 ${focusRing}`}
                        >
                          Download<span className="sr-only"> the {d.typeName} scan</span>
                        </a>
                      ) : (
                        <span className="text-muted">None</span>
                      ),
                  },
                ]
              : []),
            ...(canManage
              ? [
                  {
                    header: 'Change',
                    stackFull: true,
                    cell: (d: (typeof current)[number]) => (
                      <DocumentActions
                        subject={subject}
                        subjectId={subjectId}
                        uploads={uploadsEnabled()}
                        typeName={d.typeName}
                        doc={{ ...d, hasNumber: typeById.get(d.documentTypeId)?.hasNumber ?? true }}
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}
      {canManage && !archived && types.length ? (
        <Disclosure id={ADD_DOCUMENT_ID} title="Add a document">
          <AddDocumentForm
            subject={subject}
            subjectId={subjectId}
            types={types.map((t) => ({ id: t.id, name: t.name, hasNumber: t.hasNumber }))}
          />
        </Disclosure>
      ) : null}
      {history.length ? (
        <Disclosure muted title={`Earlier and archived documents (${history.length})`}>
          <ul className="divide-rule text-small flex flex-col divide-y">
            {history.map((d) => (
              <li key={d.id} className="py-2 first:pt-0">
                <span className="font-semibold">{d.typeName}</span>
                {d.number ? ` ${d.number}` : ''}, valid to {formatCalendarDate(d.expiresOn)}.{' '}
                <span className="text-muted">
                  {d.supersededAt ? 'Replaced by a renewal.' : 'Archived (recorded in error).'}
                </span>
              </li>
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </Panel>
  );
}

function describeEvent(e: StatusEvent): string {
  if (e.kind === 'archived') return 'Archived';
  if (e.kind === 'restored') return 'Restored';
  const label = (v: string | null) => (v ? (AVAILABILITY_LABELS[v as Availability] ?? v) : '—');
  // Non-breaking inside each state, so a narrow rail wraps at the arrow.
  return `${label(e.fromValue)} → ${label(e.toValue).replaceAll(' ', '\u00a0')}`;
}

const by = (at: Date, timeZone: string, ...rest: (string | null | undefined)[]) =>
  [formatDateTime(at, timeZone), ...rest].filter(Boolean).join(' · ');

/** Status changes as history items. `actors`: whether this viewer is shown who made them. */
export function statusItems(events: StatusEvent[], timeZone: string, actors: boolean): HistoryItem[] {
  return events.map((e) => ({
    id: e.id,
    at: e.eventTime,
    icon: e.kind === 'archived' ? 'archive' : e.kind === 'restored' ? 'circle-check' : 'wrench',
    title: describeEvent(e),
    meta: by(
      e.eventTime,
      timeZone,
      actors ? (e.actorName ?? 'a former member') : null,
      SOURCE_TYPE_LABELS[e.sourceType],
    ),
    note: e.reason,
  }));
}

/** Documents added and archived as history items (a renewal is the new document being added). */
export function documentItems(docs: Documents, timeZone: string): HistoryItem[] {
  return docs.flatMap((d): HistoryItem[] => [
    {
      id: `${d.id}-added`,
      at: d.createdAt,
      icon: 'file-clock',
      title: `${d.typeName} added`,
      meta: by(d.createdAt, timeZone, d.expiresOn ? `valid to ${formatCalendarDate(d.expiresOn)}` : null),
    },
    ...(d.archivedAt
      ? [
          {
            id: `${d.id}-archived`,
            at: d.archivedAt,
            icon: 'archive' as const,
            title: `${d.typeName} archived`,
            meta: by(d.archivedAt, timeZone, 'recorded in error'),
          },
        ]
      : []),
  ]);
}

/**
 * The last edit of the record's own details, from its update time. Status changes also set that
 * time, so an update that matches one of those (or the creation) isn't an edit.
 */
export function editedItem(
  r: { id: string; createdAt: Date; updatedAt: Date },
  events: StatusEvent[],
  timeZone: string,
): HistoryItem[] {
  const at = r.updatedAt.getTime();
  if (at <= r.createdAt.getTime()) return [];
  const known = [r.createdAt, ...events.map((e) => e.receivedTime)];
  if (known.some((d) => Math.abs(d.getTime() - at) < 5000)) return [];
  return [
    {
      id: `${r.id}-edited`,
      at: r.updatedAt,
      icon: 'pencil',
      title: 'Details last edited',
      meta: by(r.updatedAt, timeZone),
    },
  ];
}

/** The record's own beginning, so a history is never empty. */
export function createdItem(id: string, at: Date, timeZone: string): HistoryItem {
  return { id: `${id}-created`, at, icon: 'plus', title: 'Added to SmartFleet', meta: by(at, timeZone) };
}
