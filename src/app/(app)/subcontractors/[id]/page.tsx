import type { Metadata } from 'next';
import { getSubcontractor } from '@/server/data';
import { archiveSubcontractorAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import { ArchivedNotice, Badge, Details, SampleBanner, TextLink } from '../../../_components/records';
import { ArchiveForm, SubcontractorForm } from '../../_master/forms';
import { found } from '../../_master/parts';

export const metadata: Metadata = { title: 'Subcontractor · SmartFleet' };

export default async function SubcontractorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/subcontractors/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('subcontractors.view'))
    return <Forbidden permission="subcontractors.view" what="this subcontractor" />;
  const c = await found(getSubcontractor(ctx, id));
  const archived = Boolean(c.archivedAt);
  const canManage = has('subcontractors.manage');
  const linked = c.vehicleCount + c.trailerCount + c.driverCount;
  return (
    <>
      <PageHeader title={c.name} intro={c.companyNumber ? `Company number ${c.companyNumber}` : undefined}>
        <TextLink href="/subcontractors">All subcontractors</TextLink>
      </PageHeader>
      <div className="flex flex-wrap gap-2">
        {archived ? <Badge tone="muted">Archived</Badge> : <Badge tone="ok">Active</Badge>}
      </div>
      <SampleBanner show={c.isSample} />
      {archived ? (
        <ArchivedNotice
          what="subcontractor"
          at={formatDate(c.archivedAt!, state.org!.timezone)}
          reason={c.archiveReason}
        />
      ) : null}
      <Panel title="Details">
        <Details
          items={[
            ['Contact person', c.contactName],
            ['Phone', c.phone ? formatPhone(c.phone) : null],
            ['Email', c.email],
            ['VAT number', c.vatNumber],
            ['Vehicles', c.vehicleCount],
            ['Trailers', c.trailerCount],
            ['Drivers', c.driverCount],
            ['Notes', c.notes ? <span className="font-normal whitespace-pre-line">{c.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <details className="border-line rounded-xl border p-3">
            <summary className="cursor-pointer font-semibold">Edit details</summary>
            <div className="mt-3">
              <SubcontractorForm values={{ ...c, phone: c.phone ? formatPhone(c.phone) : null }} />
            </div>
          </details>
        ) : null}
      </Panel>
      {canManage ? (
        <Panel title={archived ? 'Restore' : 'Archive'}>
          <ArchiveForm
            action={archiveSubcontractorAction}
            id={c.id}
            isArchived={archived}
            what="subcontractor"
            warning={
              linked
                ? `Archive or reassign their ${linked} vehicles, trailers and drivers first. Archiving keeps all history.`
                : undefined
            }
          />
        </Panel>
      ) : null}
    </>
  );
}
