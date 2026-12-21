import type { Metadata } from 'next';
import { listExpiringDocuments, type ExpiringDocument } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { DOCUMENT_SUBJECT_LABELS } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import {
  DataTable,
  DispatchBlockNote,
  EmptyState,
  ExpiryBadge,
  Ident,
  SampleBanner,
  SampleMark,
  TextLink,
  formatCalendarDate,
} from '../../../_components/records';
import { ExpiryWindowForm } from '../../_master/forms';

export const metadata: Metadata = { title: 'Expiring documents · SmartFleet' };

const href = (subject: string, id: string) =>
  subject === 'driver' ? `/drivers/${id}` : `/fleet/${subject === 'vehicle' ? 'vehicles' : 'trailers'}/${id}`;

export default async function ExpiringDocumentsPage() {
  const { ctx, state } = await requireTenant('/fleet/documents');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('fleet.view') && !has('drivers.contact.view'))
    return <Forbidden permission="fleet.view" what="expiring documents" />;
  const { rows, today, warningDays, included } = await listExpiringDocuments(ctx);
  // Sample rows stay visible and marked, but are never counted as the company's own (rule 2).
  const real = rows.filter((r) => !r.isSample);
  const samples = rows.length - real.length;
  const expired = real.filter((r) => r.status.state === 'expired').length;
  // Link the record only where this viewer can open it: drivers' pages need drivers.view.
  const canOpen = (r: ExpiringDocument) => (r.subject === 'driver' ? has('drivers.view') : has('fleet.view'));

  const subjectCell = (r: ExpiringDocument) => {
    const asset = r.subject !== 'driver';
    return (
      <span className="flex flex-col items-start gap-0.5">
        {canOpen(r) ? (
          <TextLink href={href(r.subject, r.subjectId)} ident={asset}>
            {r.subjectLabel}
          </TextLink>
        ) : asset ? (
          <Ident value={r.subjectLabel} kind="registration" />
        ) : (
          <span>{r.subjectLabel}</span>
        )}
        <span className="text-muted text-small font-text">
          {DOCUMENT_SUBJECT_LABELS[r.subject]}
          {r.subjectDetail ? ` · ${asset ? 'Fleet no. ' : ''}${r.subjectDetail}` : ''}
        </span>
        {r.isSample ? <SampleMark /> : null}
      </span>
    );
  };

  return (
    <>
      <PageHeader
        title="Expiring documents"
        intro={`Expired, or expiring in the next ${warningDays} days (today is ${formatCalendarDate(today)}). Renewed documents drop off this list.`}
      />
      <SampleBanner show={samples > 0} />
      {rows.length === 0 ? (
        <EmptyState>Nothing expired or expiring in the next {warningDays} days.</EmptyState>
      ) : (
        <section aria-labelledby="expiring-count" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="expiring-count" className="text-heading">
              {real.length} to act on{expired ? `, ${expired} already expired` : ''}
              {samples ? <span className="text-muted font-normal"> (and {samples} sample)</span> : null}
            </h2>
            {included.length < 3 ? (
              <p className="text-muted text-small">
                Showing {included.map((k) => DOCUMENT_SUBJECT_LABELS[k].toLowerCase()).join(' and ')}{' '}
                documents your role can see.
              </p>
            ) : null}
          </div>
          {/* The record first as the identifier, its status second (§9.5). */}
          <DataTable
            caption="Expired and expiring documents"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              { header: 'For', cell: subjectCell },
              { header: 'Status', status: true, cell: (r) => <ExpiryBadge status={r.status} /> },
              { header: 'Expires', cell: (r) => formatCalendarDate(r.expiresOn) },
              { header: 'Document', cell: (r) => r.typeName },
              {
                header: 'If expired',
                cell: (r) =>
                  r.blocksDispatchWhenExpired ? (
                    <DispatchBlockNote />
                  ) : (
                    <span className="text-muted">Warning only</span>
                  ),
              },
            ]}
          />
        </section>
      )}
      {has('org.settings.update') ? (
        <Panel title="Warning window" intro="How early a document appears here.">
          <ExpiryWindowForm days={warningDays} />
        </Panel>
      ) : null}
      <p className="text-muted text-small max-w-read">
        SmartFleet lists the expiry dates you record. It doesn’t send reminders yet. Your company decides
        which documents it needs and checks the legal requirements itself.
      </p>
    </>
  );
}
