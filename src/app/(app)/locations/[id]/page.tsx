import type { Metadata } from 'next';
import { customerOptions, getLocation } from '@/server/data';
import { archiveLocationAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { LOCATION_KIND_LABELS, PROVINCE_NAMES, type Province } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import { ArchivedNotice, Badge, Details, SampleBanner, TextLink } from '../../../_components/records';
import { ArchiveForm, LocationForm } from '../../_master/forms';
import { found } from '../../_master/parts';

export const metadata: Metadata = { title: 'Location · SmartFleet' };

export default async function LocationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/locations/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('locations.view')) return <Forbidden permission="locations.view" what="this place" />;
  const l = await found(getLocation(ctx, id));
  const archived = Boolean(l.archivedAt);
  const canManage = l.kind === 'customer_site' ? has('customers.manage') : has('locations.manage');
  const customers = canManage && has('customers.view') ? await customerOptions(ctx) : [];
  const hasPosition = l.latitude !== null && l.longitude !== null;
  return (
    <>
      <PageHeader title={l.name} intro={LOCATION_KIND_LABELS[l.kind]}>
        <TextLink href="/locations">All locations</TextLink>
      </PageHeader>
      <div className="flex flex-wrap gap-2">
        {archived ? <Badge tone="muted">Archived</Badge> : <Badge tone="ok">In use</Badge>}
        <Badge tone="muted">{hasPosition ? 'Map position: Manual' : 'Map position: No data'}</Badge>
      </div>
      <SampleBanner show={l.isSample} />
      {archived ? (
        <ArchivedNotice
          what="place"
          at={formatDate(l.archivedAt!, state.org!.timezone)}
          reason={l.archiveReason}
        />
      ) : null}
      <Panel title="Details">
        <Details
          items={[
            ['Type', LOCATION_KIND_LABELS[l.kind]],
            ['Code', l.code],
            ...(l.customerId
              ? ([
                  [
                    'Customer',
                    <TextLink key="c" href={`/customers/${l.customerId}`}>
                      {l.customerName}
                    </TextLink>,
                  ],
                ] as [string, React.ReactNode][])
              : []),
            [
              'Address',
              [
                l.addressLine1,
                l.addressLine2,
                l.suburb,
                l.city,
                l.province ? PROVINCE_NAMES[l.province as Province] : null,
                l.postalCode,
              ]
                .filter(Boolean)
                .join(', '),
            ],
            ['Country', l.country],
            [
              'Map position',
              hasPosition ? `${l.latitude}, ${l.longitude} (entered by hand)` : 'Not recorded',
            ],
            ['Notes', l.notes ? <span className="font-normal whitespace-pre-line">{l.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <details className="border-line rounded-xl border p-3">
            <summary className="cursor-pointer font-semibold">Edit details</summary>
            <div className="mt-3">
              <LocationForm
                values={{ ...l }}
                customers={customers}
                fixedKind={
                  l.kind === 'customer_site' && !has('locations.manage') ? 'customer_site' : undefined
                }
              />
            </div>
          </details>
        ) : null}
      </Panel>
      {canManage ? (
        <Panel title={archived ? 'Restore' : 'Archive'}>
          <ArchiveForm action={archiveLocationAction} id={l.id} isArchived={archived} what="place" />
        </Panel>
      ) : null}
    </>
  );
}
