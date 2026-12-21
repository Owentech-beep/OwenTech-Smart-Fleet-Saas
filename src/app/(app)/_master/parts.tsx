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
import { DOCUMENTS_HEADING_ID } from './ids';
import { formatDateTime } from '../../_components/format';
import {
  DataTable,
  Disclosure,
  DispatchBlockNote,
  EmptyState,
  ExpiryBadge,
  formatCalendarDate,
} from '../../_components/records';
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

export async function DocumentsPanel({
  ctx,
  subject,
  subjectId,
  canManage,
  archived,
}: {
  ctx: TenantContext;
  subject: DocumentSubject;
  subjectId: string;
  canManage: boolean;
  archived: boolean;
}) {
  const [docs, types] = await Promise.all([
    listDocumentsFor(ctx, subject, subjectId),
    listDocumentTypes(ctx, { appliesTo: subject }),
  ]);
  const current = docs.filter((d) => !d.supersededAt && !d.archivedAt);
  const history = docs.filter((d) => d.supersededAt || d.archivedAt);
  const typeById = new Map(types.map((t) => [t.id, t]));
  const showNumbers = docs.some((d) => 'number' in d) || (docs.length === 0 && canManage);
  return (
    <Panel
      title="Documents and expiry dates"
      headingId={DOCUMENTS_HEADING_ID}
      intro={
        subject === 'driver'
          ? 'Licences, PrDPs and other credentials your company tracks. You decide which ones apply.'
          : 'Licence disc, roadworthy, insurance and anything else your company tracks. You decide which ones apply.'
      }
    >
      {current.length === 0 ? (
        <EmptyState>No documents recorded yet.</EmptyState>
      ) : (
        // The document first, its status second (§9.5), so expired and due ones scan down one column.
        <DataTable
          caption="Current documents"
          rows={current}
          rowKey={(d) => d.id}
          columns={[
            { header: 'Document', cell: (d) => <span className="font-semibold">{d.typeName}</span> },
            {
              header: 'Status',
              status: true,
              cell: (d) => (
                <span className="flex flex-col items-start gap-1 max-sm:items-end">
                  <ExpiryBadge status={d.status} />
                  {/* Only under an expired plate (§8.2); valid documents carry no dispatch line. */}
                  {d.status.state === 'expired' && d.blocksDispatchWhenExpired ? <DispatchBlockNote /> : null}
                </span>
              ),
            },
            ...(showNumbers
              ? [
                  {
                    header: 'Number',
                    cell: (d: (typeof current)[number]) =>
                      d.number ? d.number : <span className="text-muted">—</span>,
                  },
                ]
              : []),
            {
              header: 'Expires',
              cell: (d) =>
                d.expiresOn ? formatCalendarDate(d.expiresOn) : <span className="text-muted">—</span>,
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
                          className={`text-primary rounded-xs underline underline-offset-4 ${focusRing}`}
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
        <Disclosure title="Add a document">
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
  return `${label(e.fromValue)} → ${label(e.toValue)}`;
}

export function StatusHistory({ events, timeZone }: { events: StatusEvent[]; timeZone: string }) {
  return (
    <Panel title="Status history" intro="Every change is kept. Nothing here can be edited or deleted.">
      {events.length === 0 ? (
        <p className="text-muted">No changes yet.</p>
      ) : (
        <ul className="border-rule divide-rule flex flex-col divide-y border-y">
          {events.map((e) => (
            <li key={e.id} className="flex flex-col gap-0.5 py-2.5">
              <span className="font-semibold">{describeEvent(e)}</span>
              <span className="text-muted text-small">
                {formatDateTime(e.eventTime, timeZone)} · {e.actorName ?? 'a former member'} ·{' '}
                {SOURCE_TYPE_LABELS[e.sourceType]}
                {e.reason ? ` · “${e.reason}”` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
