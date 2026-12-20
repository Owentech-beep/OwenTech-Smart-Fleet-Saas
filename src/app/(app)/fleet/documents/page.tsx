import type { Metadata } from 'next';
import { listExpiringDocuments } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { DOCUMENT_SUBJECT_LABELS } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import {
  DataTable,
  EmptyState,
  ExpiryBadge,
  TextLink,
  formatCalendarDate,
} from '../../../_components/records';
import { FleetTabs } from '../../_master/asset-pages';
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
  const expired = rows.filter((r) => r.status.state === 'expired').length;
  return (
    <>
      <PageHeader
        title="Expiring documents"
        intro={`Expired, or expiring in the next ${warningDays} days (today is ${formatCalendarDate(today)}). Renewed documents drop off this list.`}
      />
      <FleetTabs current="documents" permissions={state.permissions} />
      <Panel
        title={
          rows.length ? `${rows.length} to act on${expired ? `, ${expired} already expired` : ''}` : undefined
        }
        intro={
          included.length < 3
            ? `Showing ${included.map((k) => DOCUMENT_SUBJECT_LABELS[k].toLowerCase()).join(' and ')} documents your role can see.`
            : undefined
        }
      >
        {rows.length === 0 ? (
          <EmptyState>Nothing expired or expiring in the next {warningDays} days.</EmptyState>
        ) : (
          <DataTable
            caption="Expired and expiring documents"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              { header: 'Status', cell: (r) => <ExpiryBadge status={r.status} /> },
              { header: 'Expires', cell: (r) => formatCalendarDate(r.expiresOn) },
              { header: 'Document', cell: (r) => r.typeName },
              {
                header: 'For',
                cell: (r) => (
                  <span className="flex flex-col">
                    <TextLink href={href(r.subject, r.subjectId)}>{r.subjectLabel}</TextLink>
                    <span className="text-muted text-sm">
                      {DOCUMENT_SUBJECT_LABELS[r.subject]}
                      {r.subjectDetail ? ` · ${r.subjectDetail}` : ''}
                    </span>
                  </span>
                ),
              },
              {
                header: 'If expired',
                cell: (r) =>
                  r.blocksDispatchWhenExpired
                    ? 'Will block dispatch (from the trips release)'
                    : 'Warning only',
                wide: true,
              },
            ]}
          />
        )}
      </Panel>
      {has('org.settings.update') ? (
        <Panel title="Warning window" intro="How early a document appears here.">
          <ExpiryWindowForm days={warningDays} />
        </Panel>
      ) : null}
      <p className="text-muted text-sm">
        SmartFleet lists the expiry dates you record. It doesn’t send reminders yet. Your company decides
        which documents it needs and checks the legal requirements itself.
      </p>
    </>
  );
}
