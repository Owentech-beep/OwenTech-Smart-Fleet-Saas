// Vehicle and trailer pages (M2): one implementation for both kinds.
import Link from 'next/link';
import {
  getAsset,
  latestOdometer,
  listAssetStatusEvents,
  listAssets,
  listOdometerReadings,
  locationOptions,
  subcontractorOptions,
  type AssetKind,
} from '@/server/data';
import { archiveAssetAction } from '../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import {
  AVAILABILITIES,
  AVAILABILITY_LABELS,
  OWNERSHIP_LABELS,
  ROLLBACK_REASON_LABELS,
  SOURCE_TYPE_LABELS,
  TRAILER_TYPE_LABELS,
  VEHICLE_KIND_LABELS,
  CONTAINER_FIT_LABELS,
  type Availability,
  type ContainerFit,
  type Ownership,
} from '@/domain/master-data';
import { formatQuantity } from '@/domain/format';
import { Forbidden, PageHeader, Panel } from '../../_components/frame';
import { formatDate, formatDateTime } from '../../_components/format';
import {
  ARCHIVE_FILTER_CHOICES,
  ArchivedNotice,
  AvailabilityBadge,
  Badge,
  ButtonLink,
  DataTable,
  Details,
  EmptyState,
  FilterBar,
  FilterField,
  FilterSelect,
  SampleBanner,
  TextLink,
  archiveFilter,
} from '../../_components/records';
import { ArchiveForm, AssetForm, AvailabilityForm, OdometerForm } from './forms';
import { DocumentsPanel, StatusHistory, found, newKey, param, type SearchParams } from './parts';

const PLURAL: Record<AssetKind, string> = { vehicle: 'vehicles', trailer: 'trailers' };
const typeLabel = (kind: AssetKind, type: string) =>
  kind === 'vehicle'
    ? (VEHICLE_KIND_LABELS[type as keyof typeof VEHICLE_KIND_LABELS] ?? type)
    : (TRAILER_TYPE_LABELS[type as keyof typeof TRAILER_TYPE_LABELS] ?? type);
const base = (kind: AssetKind) => `/fleet/${PLURAL[kind]}`;

/** Fleet sub-navigation. Shows only the tabs this person can open. */
function FleetTabs({
  current,
  permissions,
}: {
  current: 'vehicles' | 'trailers' | 'documents' | 'import';
  permissions: readonly string[];
}) {
  const has = (p: string) => permissions.includes(p);
  const tabs = [
    ['vehicles', 'Vehicles', '/fleet/vehicles', has('fleet.view') || has('fleet.costs.view')],
    ['trailers', 'Trailers', '/fleet/trailers', has('fleet.view') || has('fleet.costs.view')],
    ['documents', 'Expiring documents', '/fleet/documents', has('fleet.view') || has('drivers.contact.view')],
    ['import', 'Import', '/fleet/import', has('fleet.manage')],
  ] as const;
  const shown = tabs.filter((t) => t[3]);
  if (shown.length < 2) return null;
  return (
    <nav aria-label="Fleet" className="flex flex-wrap gap-1">
      {shown.map(([key, label, href]) => (
        <Link
          key={key}
          href={href}
          aria-current={current === key ? 'page' : undefined}
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${current === key ? 'bg-ink text-canvas' : 'text-muted hover:text-ink border-line border'}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
export { FleetTabs };

export async function AssetListPage({ kind, searchParams }: { kind: AssetKind; searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant(base(kind));
  const has = (p: string) => state.permissions.includes(p);
  if (!has('fleet.view') && !has('fleet.costs.view'))
    return <Forbidden permission="fleet.view" what={`the ${PLURAL[kind]} list`} />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const availability = param(sp, 'availability');
  const ownership = param(sp, 'ownership');
  const archived = archiveFilter(param(sp, 'archived'));
  const rows = await listAssets(ctx, kind, {
    q,
    archived,
    availability: (AVAILABILITIES as readonly string[]).includes(availability ?? '')
      ? (availability as Availability)
      : undefined,
    ownership: ownership && ownership in OWNERSHIP_LABELS ? (ownership as Ownership) : undefined,
  });
  const odo =
    kind === 'vehicle'
      ? await latestOdometer(
          ctx,
          rows.map((r) => r.id),
        )
      : new Map<string, number>();
  const canOpen = has('fleet.view');
  const canManage = has('fleet.manage');
  const filtered = Boolean(q || availability || ownership || archived !== 'active');
  const title = kind === 'vehicle' ? 'Vehicles' : 'Trailers';

  return (
    <>
      <PageHeader
        title={title}
        intro={
          kind === 'vehicle'
            ? 'Truck-tractors and rigid trucks: owned, leased and subcontracted.'
            : 'Every trailer, with the containers it can carry.'
        }
      >
        {canManage ? <ButtonLink href={`${base(kind)}/new`}>Add {kind}</ButtonLink> : null}
      </PageHeader>
      <FleetTabs current={PLURAL[kind] as 'vehicles' | 'trailers'} permissions={state.permissions} />
      <SampleBanner show={rows.some((r) => r.isSample)} />
      <Panel>
        <FilterBar action={base(kind)}>
          <FilterField
            label="Search"
            name="q"
            defaultValue={q}
            placeholder="Registration, fleet number, make"
          />
          <FilterSelect
            label="Availability"
            name="availability"
            defaultValue={availability}
            choices={[
              { value: '', label: 'Any' },
              ...AVAILABILITIES.map((a) => ({ value: a, label: AVAILABILITY_LABELS[a] })),
            ]}
          />
          <FilterSelect
            label="Ownership"
            name="ownership"
            defaultValue={ownership}
            choices={[
              { value: '', label: 'Any' },
              ...Object.entries(OWNERSHIP_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
          <FilterSelect
            label="Show"
            name="archived"
            defaultValue={archived}
            choices={ARCHIVE_FILTER_CHOICES}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState
            action={
              !filtered && canManage ? (
                <div className="flex flex-wrap gap-3">
                  <ButtonLink href={`${base(kind)}/new`}>Add a {kind}</ButtonLink>
                  <ButtonLink href={`/fleet/import?kind=${PLURAL[kind]}`} tone="quiet">
                    Import from a spreadsheet
                  </ButtonLink>
                </div>
              ) : undefined
            }
          >
            {filtered ? `No ${PLURAL[kind]} match these filters.` : `No ${PLURAL[kind]} yet.`}
          </EmptyState>
        ) : (
          <DataTable
            caption={title}
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              {
                header: 'Registration',
                cell: (r) =>
                  canOpen ? (
                    <TextLink href={`${base(kind)}/${r.id}`}>{r.registration}</TextLink>
                  ) : (
                    <span className="font-semibold">{r.registration}</span>
                  ),
              },
              { header: 'Fleet no.', cell: (r) => r.fleetNumber ?? '—' },
              { header: 'Type', cell: (r) => typeLabel(kind, r.type), wide: true },
              { header: 'Depot', cell: (r) => r.homeDepotName ?? '—', wide: true },
              {
                header: 'Ownership',
                cell: (r) =>
                  r.ownership === 'subcontracted'
                    ? `Subcontracted: ${r.subcontractorName ?? '—'}`
                    : OWNERSHIP_LABELS[r.ownership],
                wide: true,
              },
              ...(canOpen
                ? [
                    {
                      header: 'Availability',
                      cell: (r: (typeof rows)[number]) => (
                        <AvailabilityBadge value={r.availability} archived={!!r.archivedAt} />
                      ),
                    },
                  ]
                : []),
              ...(kind === 'vehicle' && canOpen
                ? [
                    {
                      header: 'Odometer',
                      cell: (r: (typeof rows)[number]) => {
                        const km = odo.get(r.id);
                        return km === undefined ? (
                          <span className="text-muted">No reading</span>
                        ) : (
                          formatQuantity(km, 'km')
                        );
                      },
                      wide: true,
                    },
                  ]
                : []),
            ]}
          />
        )}
        {rows.length >= 1000 ? (
          <p className="text-muted text-sm">Showing the first 1,000. Search to narrow the list.</p>
        ) : null}
      </Panel>
    </>
  );
}

export async function NewAssetPage({ kind }: { kind: AssetKind }) {
  const { ctx, state } = await requireTenant(`${base(kind)}/new`);
  if (!state.permissions.includes('fleet.manage'))
    return <Forbidden permission="fleet.manage" what={`adding ${PLURAL[kind]}`} />;
  const [depots, subcontractors] = await Promise.all([
    locationOptions(ctx, ['depot']),
    subcontractorOptions(ctx),
  ]);
  return (
    <>
      <PageHeader title={`Add a ${kind}`}>
        <TextLink href={base(kind)}>Back to {PLURAL[kind]}</TextLink>
      </PageHeader>
      <Panel>
        <AssetForm kind={kind} depots={depots} subcontractors={subcontractors} />
      </Panel>
    </>
  );
}

export async function AssetDetailPage({
  kind,
  params,
  searchParams,
}: {
  kind: AssetKind;
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`${base(kind)}/${id}`);
  if (!state.permissions.includes('fleet.view'))
    return <Forbidden permission="fleet.view" what={`this ${kind}`} />;
  const tz = state.org!.timezone;
  const a = await found(getAsset(ctx, kind, id));
  const canManage = state.permissions.includes('fleet.manage');
  const archived = Boolean(a.archivedAt);
  const [events, readings, depots, subcontractors] = await Promise.all([
    listAssetStatusEvents(ctx, kind, id),
    kind === 'vehicle' ? listOdometerReadings(ctx, id) : Promise.resolve([]),
    canManage ? locationOptions(ctx, ['depot']) : Promise.resolve([]),
    canManage ? subcontractorOptions(ctx) : Promise.resolve([]),
  ]);
  const sp = await searchParams;
  const latest = readings.find((r) => !r.corrected);

  return (
    <>
      <PageHeader
        title={a.registration}
        intro={[
          a.fleetNumber ? `Fleet number ${a.fleetNumber}` : null,
          typeLabel(kind, a.type),
          a.make && [a.make, a.model].filter(Boolean).join(' '),
        ]
          .filter(Boolean)
          .join(' · ')}
      >
        <TextLink href={base(kind)}>All {PLURAL[kind]}</TextLink>
      </PageHeader>
      <div className="flex flex-wrap items-center gap-2">
        <AvailabilityBadge value={a.availability} archived={archived} />
        {!archived ? <Badge tone="muted">Activity: No data (trips not yet connected)</Badge> : null}
      </div>
      <SampleBanner show={a.isSample} />
      {archived ? (
        <ArchivedNotice what={kind} at={formatDate(a.archivedAt!, tz)} reason={a.archiveReason} />
      ) : null}
      {param(sp, 'saved') === 'check' ? (
        <p
          role="status"
          className="rounded-xl border border-amber-600/40 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        >
          Saved. Check the VIN: it isn’t the usual 17 characters.
        </p>
      ) : null}

      <Panel title="Details">
        <Details
          items={[
            ['Registration', a.registration],
            ['Fleet number', a.fleetNumber],
            ['Type', typeLabel(kind, a.type)],
            ['Home depot', a.homeDepotName],
            [
              'Ownership',
              a.ownership === 'subcontracted'
                ? `Subcontracted: ${a.subcontractorName ?? '—'}`
                : OWNERSHIP_LABELS[a.ownership],
            ],
            ['Make and model', [a.make, a.model].filter(Boolean).join(' ')],
            ['Year', a.year],
            ['VIN', a.vin],
            ...(kind === 'vehicle'
              ? ([
                  ['Colour', a.colour],
                  ['GVM', a.gvmKg ? formatQuantity(a.gvmKg, 'kg') : null],
                  ['Payload', a.payloadKg ? formatQuantity(a.payloadKg, 'kg') : null],
                  ['Tracker reference', a.trackerReference],
                ] as [string, React.ReactNode][])
              : ([
                  ['Axles', a.axles],
                  ['Tare', a.tareKg ? formatQuantity(a.tareKg, 'kg') : null],
                  ['Payload', a.payloadKg ? formatQuantity(a.payloadKg, 'kg') : null],
                  [
                    'Containers',
                    a.containerFits?.length
                      ? a.containerFits.map((f) => CONTAINER_FIT_LABELS[f as ContainerFit]).join(', ')
                      : 'None recorded',
                  ],
                  ['Reefer power', a.reeferPower ? 'Yes' : 'No'],
                ] as [string, React.ReactNode][])),
            ['Notes', a.notes ? <span className="font-normal whitespace-pre-line">{a.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <details className="border-line rounded-xl border p-3">
            <summary className="cursor-pointer font-semibold">Edit details</summary>
            <div className="mt-3">
              <AssetForm kind={kind} values={{ ...a }} depots={depots} subcontractors={subcontractors} />
            </div>
          </details>
        ) : null}
      </Panel>

      {canManage && !archived ? (
        <Panel
          title="Availability"
          intro="Set by people. Whether it’s on a trip is worked out from trips, not set here."
        >
          <AvailabilityForm kind={kind} id={a.id} current={a.availability} idempotencyKey={newKey()} />
        </Panel>
      ) : null}

      {kind === 'vehicle' ? (
        <Panel
          title="Odometer"
          intro="Every reading is kept. A wrong one is corrected by adding the right one."
        >
          <p>
            Latest: <strong>{latest ? formatQuantity(latest.readingKm, 'km') : 'No reading yet'}</strong>
            {latest ? (
              <span className="text-muted">
                {' '}
                ({SOURCE_TYPE_LABELS[latest.sourceType]}, {latest.actorName ?? 'a former member'},{' '}
                {formatDateTime(latest.readAt, tz)})
              </span>
            ) : null}
          </p>
          {canManage && !archived ? (
            <OdometerForm
              vehicleId={a.id}
              idempotencyKey={newKey()}
              readings={readings
                .filter((r) => !r.corrected)
                .slice(0, 10)
                .map((r) => ({
                  id: r.id,
                  label: `${formatQuantity(r.readingKm, 'km')}, ${formatDateTime(r.readAt, tz)}`,
                }))}
            />
          ) : null}
          {readings.length ? (
            <DataTable
              caption="Odometer history"
              rows={readings}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: 'Reading',
                  cell: (r) => (
                    <span className={r.corrected ? 'text-muted line-through' : 'font-semibold'}>
                      {formatQuantity(r.readingKm, 'km')}
                    </span>
                  ),
                },
                { header: 'Read at', cell: (r) => formatDateTime(r.readAt, tz) },
                {
                  header: 'By',
                  cell: (r) => `${r.actorName ?? 'a former member'} (${SOURCE_TYPE_LABELS[r.sourceType]})`,
                  wide: true,
                },
                {
                  header: 'Note',
                  cell: (r) =>
                    [
                      r.corrected ? 'Corrected by a later entry' : null,
                      r.correctsId ? 'Correction' : null,
                      r.rollbackReason ? ROLLBACK_REASON_LABELS[r.rollbackReason] : null,
                      r.note,
                    ]
                      .filter(Boolean)
                      .join('. ') || '—',
                },
              ]}
            />
          ) : null}
        </Panel>
      ) : null}

      <DocumentsPanel ctx={ctx} subject={kind} subjectId={a.id} canManage={canManage} archived={archived} />
      <StatusHistory events={events} timeZone={tz} />

      {canManage ? (
        <Panel title={archived ? 'Restore' : 'Archive'}>
          <ArchiveForm
            action={archiveAssetAction}
            id={a.id}
            isArchived={archived}
            what={kind}
            extra={{ kindOfAsset: kind }}
            idempotencyKey={newKey()}
          />
        </Panel>
      ) : null}
    </>
  );
}
