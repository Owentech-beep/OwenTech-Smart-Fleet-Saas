import type { Metadata } from 'next';
import { getDriver, listDriverStatusEvents, locationOptions, subcontractorOptions } from '@/server/data';
import { archiveDriverAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { EMPLOYMENT_LABELS } from '@/domain/master-data';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import { ArchivedNotice, Badge, Details, SampleBanner, TextLink } from '../../../_components/records';
import { ArchiveForm, DriverForm } from '../../_master/forms';
import { DocumentsPanel, StatusHistory, found, newKey } from '../../_master/parts';

export const metadata: Metadata = { title: 'Driver · SmartFleet' };

export default async function DriverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/drivers/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('drivers.view')) return <Forbidden permission="drivers.view" what="this driver" />;
  const tz = state.org!.timezone;
  const d = await found(getDriver(ctx, id));
  const archived = Boolean(d.archivedAt);
  const canEdit = has('fleet.manage') && has('drivers.pii.view');
  const canArchive = has('fleet.manage');
  const [events, depots, subcontractors] = await Promise.all([
    listDriverStatusEvents(ctx, id),
    canEdit ? locationOptions(ctx, ['depot']) : Promise.resolve([]),
    canEdit ? subcontractorOptions(ctx) : Promise.resolve([]),
  ]);
  return (
    <>
      <PageHeader title={d.fullName} intro={`Driver code ${d.driverCode}`}>
        <TextLink href="/drivers">All drivers</TextLink>
      </PageHeader>
      <div className="flex flex-wrap gap-2">
        {archived ? <Badge tone="muted">Inactive</Badge> : <Badge tone="ok">Active</Badge>}
      </div>
      <SampleBanner show={d.isSample} />
      {archived ? (
        <ArchivedNotice what="driver" at={formatDate(d.archivedAt!, tz)} reason={d.archiveReason} />
      ) : null}
      <Panel
        title="Details"
        intro={
          d.access === 'basic'
            ? 'Contact details and credentials are hidden: your role doesn’t include drivers’ personal details.'
            : d.access === 'contact'
              ? 'You see the driver’s name, mobile number and whether their credentials are valid. Other personal details are hidden for your role.'
              : undefined
        }
      >
        <Details
          items={[
            ['Full name', d.fullName],
            ['Driver code', d.driverCode],
            [
              'Employment',
              d.employment === 'subcontractor'
                ? `Subcontractor: ${d.subcontractorName ?? '—'}`
                : EMPLOYMENT_LABELS[d.employment],
            ],
            ['Home depot', d.homeDepotName],
            ...(d.access !== 'basic'
              ? ([['Mobile', d.phone ? formatPhone(d.phone) : null]] as [string, React.ReactNode][])
              : []),
            ...(d.access === 'full'
              ? ([
                  ['Email', d.email],
                  [
                    'Notes',
                    d.notes ? <span className="font-normal whitespace-pre-line">{d.notes}</span> : null,
                  ],
                ] as [string, React.ReactNode][])
              : []),
          ]}
        />
        {canEdit && !archived ? (
          <details className="border-line rounded-xl border p-3">
            <summary className="cursor-pointer font-semibold">Edit details</summary>
            <div className="mt-3">
              <DriverForm
                values={{ ...d, phone: d.phone ? formatPhone(d.phone) : null }}
                depots={depots}
                subcontractors={subcontractors}
              />
            </div>
          </details>
        ) : null}
      </Panel>
      {d.access !== 'basic' ? (
        <DocumentsPanel ctx={ctx} subject="driver" subjectId={d.id} canManage={canEdit} archived={archived} />
      ) : null}
      <StatusHistory events={events} timeZone={tz} />
      {canArchive ? (
        <Panel title={archived ? 'Restore' : 'Mark inactive'}>
          <ArchiveForm
            action={archiveDriverAction}
            id={d.id}
            isArchived={archived}
            what="driver"
            idempotencyKey={newKey()}
            warning="An inactive driver is hidden from lists and can’t be given work. Their history and documents are kept, and you can restore them."
          />
        </Panel>
      ) : null}
    </>
  );
}
