import type { Metadata } from 'next';
import { getSubcontractor } from '@/server/data';
import { archiveSubcontractorAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { formatInteger } from '@/domain/format';
import { formatPhone } from '@/domain/identifiers';
import { TwoZones, Zone } from '../../../_components/bento';
import { DetailRows, JumpLink, MoreMenu } from '../../../_components/detail';
import { Card, FigureTile, Forbidden, PageHeader } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import { ArchivedNotice, Disclosure, RecordStatus, SampleBanner } from '../../../_components/records';
import { ArchiveForm, SubcontractorForm } from '../../_master/forms';
import { ARCHIVE_ID, EDIT_DETAILS_ID } from '../../_master/ids';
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
    <div className="max-w-page flex w-full flex-col gap-4 2xl:gap-5">
      <PageHeader
        title={c.name}
        breadcrumb={[{ label: 'Directory' }, { label: 'Subcontractors', href: back }, { label: c.name }]}
        status={<RecordStatus archived={archived} />}
        intro={c.companyNumber ? `Company number ${c.companyNumber}` : undefined}
      >
        {canManage && !archived ? (
          <div className="flex items-center gap-3 max-sm:[&>*:first-child]:flex-1">
            <JumpLink to={EDIT_DETAILS_ID} variant="secondary">
              Edit details
            </JumpLink>
            <MoreMenu items={[{ to: ARCHIVE_ID, label: 'Archive subcontractor', icon: 'archive' }]} />
          </div>
        ) : null}
      </PageHeader>
      <SampleBanner show={c.isSample} />
      {archived ? (
        <ArchivedNotice
          what="subcontractor"
          at={formatDate(c.archivedAt!, state.org!.timezone)}
          reason={c.archiveReason}
        />
      ) : null}
      <TwoZones>
        <Zone>
          <Card title="Details" icon="handshake">
            <DetailRows
              items={[
                { label: 'Contact person', value: c.contactName },
                { label: 'Phone', value: c.phone ? formatPhone(c.phone) : null },
                { label: 'Email', value: c.email },
                { label: 'VAT number', value: c.vatNumber },
                {
                  label: 'Notes',
                  block: true,
                  value: c.notes ? <span className="whitespace-pre-line">{c.notes}</span> : null,
                },
              ]}
            />
          </Card>
        </Zone>
        <Zone>
          {canManage && archived ? (
            <Card title="Restore" icon="archive">
              <ArchiveForm action={archiveSubcontractorAction} id={c.id} isArchived what="subcontractor" />
            </Card>
          ) : null}
          <Card
            title="Working for you"
            icon="truck"
            intro="Active vehicles, trailers and drivers recorded under this subcontractor."
          >
            <ul className="grid gap-3 sm:grid-cols-3">
              <li className="flex min-w-0">
                <FigureTile inCard label="Vehicles" figure={formatInteger(c.vehicleCount)} />
              </li>
              <li className="flex min-w-0">
                <FigureTile inCard label="Trailers" figure={formatInteger(c.trailerCount)} />
              </li>
              <li className="flex min-w-0">
                <FigureTile inCard label="Drivers" figure={formatInteger(c.driverCount)} />
              </li>
            </ul>
          </Card>
          {canManage && !archived ? (
            <Card title="Change this subcontractor" icon="settings">
              <div>
                <Disclosure id={EDIT_DETAILS_ID} title="Edit details">
                  <SubcontractorForm values={{ ...c, phone: c.phone ? formatPhone(c.phone) : null }} />
                </Disclosure>
                <Disclosure id={ARCHIVE_ID} title="Archive subcontractor">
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
            </Card>
          ) : null}
        </Zone>
      </TwoZones>
    </div>
  );
}
