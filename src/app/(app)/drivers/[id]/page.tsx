import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getDriver, listDriverStatusEvents, locationOptions, subcontractorOptions } from '@/server/data';
import { archiveDriverAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { EMPLOYMENT_LABELS } from '@/domain/master-data';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  Details,
  Disclosure,
  Ident,
  RecordStatus,
  SampleBanner,
  TextLink,
} from '../../../_components/records';
import { ArchiveForm, DriverForm } from '../../_master/forms';
import { DocumentsPanel, StatusHistory, found, newKey, type SearchParams } from '../../_master/parts';

export const metadata: Metadata = { title: 'Driver · SmartFleet' };

const INACTIVE_WARNING =
  'An inactive driver is hidden from lists and can’t be given work. Their history and documents are kept, and you can restore them.';

export default async function DriverPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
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
  // The list's own path and filters, or the plain list: never anywhere else (blueprint §7).
  const back = safeListReturn((await searchParams).from, '/drivers');
  return (
    <div className="max-w-page flex w-full flex-col gap-5 min-[90rem]:gap-6">
      <PageHeader
        title={d.fullName}
        breadcrumb={[{ label: 'Directory' }, { label: 'Drivers', href: back }, { label: d.fullName }]}
        status={<RecordStatus archived={archived} archivedLabel="Inactive" />}
        intro={
          <>
            Driver code <Ident value={d.driverCode} kind="reference" />
          </>
        }
      >
        <TextLink href={back}>Back to drivers</TextLink>
      </PageHeader>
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
            ['Driver code', <Ident key="c" value={d.driverCode} kind="reference" />],
            [
              'Employment',
              d.employment === 'subcontractor'
                ? `Subcontractor: ${d.subcontractorName ?? '—'}`
                : EMPLOYMENT_LABELS[d.employment],
            ],
            ['Home depot', d.homeDepotName],
            ...(d.access !== 'basic'
              ? ([['Mobile', d.phone ? formatPhone(d.phone) : null]] as [string, ReactNode][])
              : []),
            ...(d.access === 'full'
              ? ([
                  ['Email', d.email],
                  ['Notes', d.notes ? <span className="whitespace-pre-line">{d.notes}</span> : null],
                ] as [string, ReactNode][])
              : []),
          ]}
        />
        {!archived && (canEdit || canArchive) ? (
          <div>
            {canEdit ? (
              <Disclosure title="Edit details">
                <DriverForm
                  values={{ ...d, phone: d.phone ? formatPhone(d.phone) : null }}
                  depots={depots}
                  subcontractors={subcontractors}
                />
              </Disclosure>
            ) : null}
            {canArchive ? (
              <Disclosure title="Mark inactive">
                <ArchiveForm
                  action={archiveDriverAction}
                  id={d.id}
                  isArchived={false}
                  what="driver"
                  idempotencyKey={newKey()}
                  warning={INACTIVE_WARNING}
                />
              </Disclosure>
            ) : null}
          </div>
        ) : null}
      </Panel>
      {d.access !== 'basic' ? (
        <DocumentsPanel ctx={ctx} subject="driver" subjectId={d.id} canManage={canEdit} archived={archived} />
      ) : null}
      <StatusHistory events={events} timeZone={tz} />
      {canArchive && archived ? (
        <Panel title="Restore">
          <ArchiveForm
            action={archiveDriverAction}
            id={d.id}
            isArchived
            what="driver"
            idempotencyKey={newKey()}
            warning={INACTIVE_WARNING}
          />
        </Panel>
      ) : null}
    </div>
  );
}
