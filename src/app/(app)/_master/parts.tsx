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
import { formatDateTime } from '../../_components/format';
import { DataTable, EmptyState, ExpiryBadge, formatCalendarDate } from '../../_components/records';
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
      intro={
        subject === 'driver'
          ? 'Licences, PrDPs and other credentials your company tracks. You decide which ones apply.'
          : 'Licence disc, roadworthy, insurance and anything else your company tracks. You decide which ones apply.'
      }
    >
      {current.length === 0 ? (
        <EmptyState>No documents recorded yet.</EmptyState>
      ) : (
        <DataTable
          caption="Current documents"
          rows={current}
          rowKey={(d) => d.id}
          columns={[
            { header: 'Document', cell: (d) => <span className="font-semibold">{d.typeName}</span> },
            ...(showNumbers
              ? [{ header: 'Number', cell: (d: (typeof current)[number]) => d.number ?? '—' }]
              : []),
            { header: 'Expires', cell: (d) => formatCalendarDate(d.expiresOn) },
            ...(current.some((d) => d.hasFile !== undefined)
              ? [
                  {
                    header: 'Scan',
                    cell: (d: (typeof current)[number]) =>
                      d.hasFile ? (
                        <a
                          href={`/api/documents/${d.id}/file`}
                          className="text-accent-ink font-semibold underline underline-offset-4"
                        >
                          Download
                        </a>
                      ) : (
                        <span className="text-muted">None</span>
                      ),
                    wide: true,
                  },
                ]
              : []),
            { header: 'Status', cell: (d) => <ExpiryBadge status={d.status} /> },
            ...(canManage
              ? [
                  {
                    header: 'Change',
                    cell: (d: (typeof current)[number]) => (
                      <DocumentActions
                        subject={subject}
                        subjectId={subjectId}
                        uploads={uploadsEnabled()}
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
        <details className="border-line rounded-xl border p-3">
          <summary className="cursor-pointer font-semibold">Add a document</summary>
          <div className="mt-3">
            <AddDocumentForm
              subject={subject}
              subjectId={subjectId}
              types={types.map((t) => ({ id: t.id, name: t.name, hasNumber: t.hasNumber }))}
            />
          </div>
        </details>
      ) : null}
      {history.length ? (
        <details>
          <summary className="text-muted cursor-pointer text-sm font-semibold">
            Earlier and archived documents ({history.length})
          </summary>
          <ul className="divide-line mt-2 flex flex-col divide-y text-sm">
            {history.map((d) => (
              <li key={d.id} className="py-2">
                <span className="font-semibold">{d.typeName}</span>
                {d.number ? ` ${d.number}` : ''}, valid to {formatCalendarDate(d.expiresOn)}.{' '}
                <span className="text-muted">
                  {d.supersededAt ? 'Replaced by a renewal.' : 'Archived (recorded in error).'}
                </span>
              </li>
            ))}
          </ul>
        </details>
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
        <ul className="divide-line flex flex-col divide-y">
          {events.map((e) => (
            <li key={e.id} className="flex flex-col gap-0.5 py-2.5">
              <span className="font-semibold">{describeEvent(e)}</span>
              <span className="text-muted text-sm">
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
