import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { customerOptions, getLocation } from '@/server/data';
import { archiveLocationAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { COUNTRY_NAMES, LOCATION_KIND_LABELS, PROVINCE_NAMES, type Province } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  Details,
  Disclosure,
  RecordStatus,
  SampleBanner,
  StatusMark,
  TextLink,
} from '../../../_components/records';
import { ArchiveForm, LocationForm } from '../../_master/forms';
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
  // The list's own path and filters, or the plain list: never anywhere else (blueprint §7).
  const back = safeListReturn((await searchParams).from, '/locations');
  return (
    <div className="max-w-page flex w-full flex-col gap-5 min-[90rem]:gap-6">
      <PageHeader
        title={l.name}
        breadcrumb={[{ label: 'Directory' }, { label: 'Locations', href: back }, { label: l.name }]}
        status={
          <>
            <RecordStatus archived={archived} />
            {/* Provenance (§8.4): a position is typed in by hand or not there at all. */}
            {hasPosition ? (
              <StatusMark kind="matte" icon="pencil">
                Map position: Manual
              </StatusMark>
            ) : (
              <StatusMark kind="matte-muted" icon="circle-empty">
                Map position: No data
              </StatusMark>
            )}
          </>
        }
        intro={LOCATION_KIND_LABELS[l.kind]}
      >
        <TextLink href={back}>Back to locations</TextLink>
      </PageHeader>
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
                    has('customers.view') ? (
                      <TextLink key="c" href={`/customers/${l.customerId}`}>
                        {l.customerName}
                      </TextLink>
                    ) : (
                      l.customerName
                    ),
                  ],
                ] as [string, ReactNode][])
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
            ['Country', COUNTRY_NAMES[l.country] ?? l.country],
            [
              'Map position',
              hasPosition ? (
                `${l.latitude}, ${l.longitude} (entered by hand)`
              ) : (
                <span className="text-muted">No data</span>
              ),
            ],
            ['Notes', l.notes ? <span className="whitespace-pre-line">{l.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <div>
            <Disclosure title="Edit details">
              <LocationForm
                values={{ ...l }}
                customers={customers}
                fixedKind={
                  l.kind === 'customer_site' && !has('locations.manage') ? 'customer_site' : undefined
                }
              />
            </Disclosure>
            <Disclosure title="Archive place">
              <ArchiveForm action={archiveLocationAction} id={l.id} isArchived={false} what="place" />
            </Disclosure>
          </div>
        ) : null}
      </Panel>
      {canManage && archived ? (
        <Panel title="Restore">
          <ArchiveForm action={archiveLocationAction} id={l.id} isArchived what="place" />
        </Panel>
      ) : null}
    </div>
  );
}
