import type { Metadata } from 'next';
import { getSubcontractor } from '@/server/data';
import { archiveSubcontractorAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { formatInteger } from '@/domain/format';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  Details,
  Disclosure,
  RecordStatus,
  SampleBanner,
  TextLink,
} from '../../../_components/records';
import { ArchiveForm, SubcontractorForm } from '../../_master/forms';
import { found, type SearchParams } from '../../_master/parts';

export const metadata: Metadata = { title: 'Subcontractor · SmartFleet' };

export default async function SubcontractorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/subcontractors/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('subcontractors.view'))
    return <Forbidden permission="subcontractors.view" what="this subcontractor" />;
  const c = await found(getSubcontractor(ctx, id));
  const archived = Boolean(c.archivedAt);
  const canManage = has('subcontractors.manage');
  const linked = c.vehicleCount + c.trailerCount + c.driverCount;
  // The list's own path and filters, or the plain list: never anywhere else (blueprint §7).
  const back = safeListReturn((await searchParams).from, '/subcontractors');
  return (
    <div className="max-w-page flex w-full flex-col gap-5 min-[90rem]:gap-6">
      <PageHeader
        title={c.name}
        breadcrumb={[{ label: 'Directory' }, { label: 'Subcontractors', href: back }, { label: c.name }]}
        status={<RecordStatus archived={archived} />}
        intro={c.companyNumber ? `Company number ${c.companyNumber}` : undefined}
      >
        <TextLink href={back}>Back to subcontractors</TextLink>
      </PageHeader>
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
            ['Vehicles', formatInteger(c.vehicleCount)],
            ['Trailers', formatInteger(c.trailerCount)],
            ['Drivers', formatInteger(c.driverCount)],
            ['Notes', c.notes ? <span className="whitespace-pre-line">{c.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <div>
            <Disclosure title="Edit details">
              <SubcontractorForm values={{ ...c, phone: c.phone ? formatPhone(c.phone) : null }} />
            </Disclosure>
            <Disclosure title="Archive subcontractor">
              <ArchiveForm
                action={archiveSubcontractorAction}
                id={c.id}
                isArchived={false}
                what="subcontractor"
                warning={
                  linked
                    ? `Archive or reassign their ${linked} vehicles, trailers and drivers first. Archiving keeps all history.`
                    : undefined
                }
              />
            </Disclosure>
          </div>
        ) : null}
      </Panel>
      {canManage && archived ? (
        <Panel title="Restore">
          <ArchiveForm action={archiveSubcontractorAction} id={c.id} isArchived what="subcontractor" />
        </Panel>
      ) : null}
    </div>
  );
}
