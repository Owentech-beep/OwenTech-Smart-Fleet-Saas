import type { Metadata } from 'next';
import { customerOptions, getLocation } from '@/server/data';
import { archiveLocationAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { COUNTRY_NAMES, LOCATION_KIND_LABELS, PROVINCE_NAMES, type Province } from '@/domain/master-data';
import { TwoZones, Zone } from '../../../_components/bento';
import { DetailRows, JumpLink, MoreMenu } from '../../../_components/detail';
import { SchematicMap } from '../../../_components/map/schematic-map';
import { Card, FigureTile, Forbidden, PageHeader } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  Disclosure,
  ProvenanceMark,
  RecordStatus,
  SampleBanner,
  StatusMark,
  TextLink,
} from '../../../_components/records';
import { ArchiveForm, LocationForm } from '../../_master/forms';
import { ARCHIVE_ID, EDIT_DETAILS_ID } from '../../_master/ids';
import { found, type SearchParams } from '../../_master/parts';

export const metadata: Metadata = { title: 'Location · SmartFleet' };

export default async function LocationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/locations/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('locations.view')) return <Forbidden permission="locations.view" what="this place" />;
  const l = await found(getLocation(ctx, id));
  const archived = Boolean(l.archivedAt);
  const canManage = l.kind === 'customer_site' ? has('customers.manage') : has('locations.manage');
  const customers = canManage && has('customers.view') ? await customerOptions(ctx) : [];
  const hasPosition = l.latitude !== null && l.longitude !== null;
  const address = [
    l.addressLine1,
    l.addressLine2,
    l.suburb,
    l.city,
    l.province ? PROVINCE_NAMES[l.province as Province] : null,
    l.postalCode,
  ]
    .filter(Boolean)
    .join(', ');
  // The list's own path and filters, or the plain list: never anywhere else (blueprint §7).
  const back = safeListReturn((await searchParams).from, '/locations');
  return (
    <div className="max-w-page flex w-full flex-col gap-4 2xl:gap-5">
      <PageHeader
        title={l.name}
        breadcrumb={[{ label: 'Directory' }, { label: 'Locations', href: back }, { label: l.name }]}
        status={
          <>
            <RecordStatus archived={archived} />
            {/* Provenance (§8.4): a position is typed in by hand or not there at all. */}
            {hasPosition ? (
              <StatusMark kind="plain" icon="pencil">
                Map position: Manual
              </StatusMark>
            ) : (
              <StatusMark kind="plain-muted" icon="circle-empty">
                Map position: No data
              </StatusMark>
            )}
          </>
        }
        intro={LOCATION_KIND_LABELS[l.kind]}
      >
        {canManage && !archived ? (
          <div className="flex items-center gap-3 max-sm:[&>*:first-child]:flex-1">
            <JumpLink to={EDIT_DETAILS_ID} variant="secondary">
              Edit details
            </JumpLink>
            <MoreMenu items={[{ to: ARCHIVE_ID, label: 'Archive place', icon: 'archive' }]} />
          </div>
        ) : null}
      </PageHeader>
      <SampleBanner show={l.isSample} />
      {archived ? (
        <ArchivedNotice
          what="place"
          at={formatDate(l.archivedAt!, state.org!.timezone)}
          reason={l.archiveReason}
        />
      ) : null}
      <TwoZones>
        <Zone>
          <Card title="Details" icon="map-pin">
            <DetailRows
              items={[
                { label: 'Type', value: LOCATION_KIND_LABELS[l.kind] },
                { label: 'Code', value: l.code },
                ...(l.customerId
                  ? [
                      {
                        label: 'Customer',
                        value: has('customers.view') ? (
                          <TextLink href={`/customers/${l.customerId}`}>{l.customerName}</TextLink>
                        ) : (
                          l.customerName
                        ),
                      },
                    ]
                  : []),
                { label: 'Address', block: true, value: address },
                { label: 'Country', value: COUNTRY_NAMES[l.country] ?? l.country },
                {
                  label: 'Notes',
                  block: true,
                  value: l.notes ? <span className="whitespace-pre-line">{l.notes}</span> : null,
                },
              ]}
            />
          </Card>
        </Zone>
        <Zone>
          {canManage && archived ? (
            <Card title="Restore" icon="archive">
              <ArchiveForm action={archiveLocationAction} id={l.id} isArchived what="place" />
            </Card>
          ) : null}
          <Card title="Map position" icon="map-pin">
            {hasPosition ? (
              <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_12rem]">
                <SchematicMap
                  pins={[
                    {
                      id: l.id,
                      name: l.name,
                      kind: l.kind,
                      city: l.city,
                      latitude: Number(l.latitude),
                      longitude: Number(l.longitude),
                      isSample: l.isSample,
                    },
                  ]}
                />
                <div className="flex flex-col gap-3">
                  <FigureTile inCard compact label="Latitude" figure={Number(l.latitude)} />
                  <FigureTile inCard compact label="Longitude" figure={Number(l.longitude)} />
                  <ProvenanceMark kind="manual" detail="entered by hand" />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-muted text-pretty">
                  No position recorded, so this place isn’t on the dashboard’s map.
                </p>
                {canManage && !archived ? (
                  <JumpLink to={EDIT_DETAILS_ID} variant="secondary">
                    Add position
                  </JumpLink>
                ) : null}
              </div>
            )}
          </Card>
          {canManage && !archived ? (
            <Card title="Change this place" icon="settings">
              <div>
                <Disclosure id={EDIT_DETAILS_ID} title="Edit details">
                  <LocationForm
                    values={{ ...l }}
                    customers={customers}
                    fixedKind={
                      l.kind === 'customer_site' && !has('locations.manage') ? 'customer_site' : undefined
                    }
                  />
                </Disclosure>
                <Disclosure id={ARCHIVE_ID} title="Archive place">
                  <ArchiveForm action={archiveLocationAction} id={l.id} isArchived={false} what="place" />
                </Disclosure>
              </div>
            </Card>
          ) : null}
        </Zone>
      </TwoZones>
    </div>
  );
}
