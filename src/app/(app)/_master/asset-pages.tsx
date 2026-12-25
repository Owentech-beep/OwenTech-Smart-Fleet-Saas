// Vehicle and trailer pages (M2, restyled in D1): one implementation for both kinds.
// Lists follow the ledger (blueprint §9.4, §9.5, §9.10); detail pages the anatomy in §9.6.
import type { ReactNode } from 'react';
import {
  getAsset,
  latestOdometer,
  listAssetStatusEvents,
  listAssets,
  listOdometerReadings,
  locationOptions,
  subcontractorOptions,
  worstDocumentExpiry,
  type AssetKind,
  type AvailabilityFilter,
  type WorstExpiry,
} from '@/server/data';
import { archiveAssetAction } from '../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { listReturnPath, safeListReturn } from '@/server/auth/safe-next';
import {
  AVAILABILITIES,
  AVAILABILITY_LABELS,
  OWNERSHIP_LABELS,
  ROLLBACK_REASON_LABELS,
  SOURCE_TYPE_LABELS,
  TRAILER_TYPE_LABELS,
  VEHICLE_KIND_LABELS,
  CONTAINER_FIT_LABELS,
  type ContainerFit,
  type Ownership,
} from '@/domain/master-data';
import { formatQuantity } from '@/domain/format';
import { Forbidden, PageHeader, Panel, type Crumb } from '../../_components/frame';
import { formatDate, formatDateTime } from '../../_components/format';
import { Icon } from '../../_components/icons';
import {
  ARCHIVE_FILTER_CHOICES,
  ArchivedNotice,
  AvailabilityBadge,
  ButtonLink,
  DataTable,
  Details,
  Disclosure,
  DocumentsCell,
  EmptyState,
  FilterBar,
  FilterField,
  FilterSelect,
  Ident,
  NoResults,
  RecordStatus,
  SampleBanner,
  SampleMark,
  StatusMark,
  TextLink,
  archiveFilter,
  type Column,
} from '../../_components/records';
import { ArchiveForm, AssetForm, AvailabilityForm, OdometerForm } from './forms';
import { DocumentsPanel, StatusHistory, found, newKey, param, type SearchParams } from './parts';

const PLURAL: Record<AssetKind, string> = { vehicle: 'vehicles', trailer: 'trailers' };
const TITLE: Record<AssetKind, string> = { vehicle: 'Vehicles', trailer: 'Trailers' };
/** listAssets returns at most this many rows; a count at the cap isn't a true total. */
const LIST_LIMIT = 1000;
const typeLabel = (kind: AssetKind, type: string) =>
  kind === 'vehicle'
    ? (VEHICLE_KIND_LABELS[type as keyof typeof VEHICLE_KIND_LABELS] ?? type)
    : (TRAILER_TYPE_LABELS[type as keyof typeof TRAILER_TYPE_LABELS] ?? type);
const base = (kind: AssetKind) => `/fleet/${PLURAL[kind]}`;
const dash = <span className="text-muted">—</span>;
const ownershipText = (a: { ownership: Ownership; subcontractorName: string | null }) =>
  a.ownership === 'subcontracted'
    ? `Subcontracted: ${a.subcontractorName ?? '—'}`
    : OWNERSHIP_LABELS[a.ownership];

export async function AssetListPage({ kind, searchParams }: { kind: AssetKind; searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant(base(kind));
  const has = (p: string) => state.permissions.includes(p);
  if (!has('fleet.view') && !has('fleet.costs.view'))
    return <Forbidden permission="fleet.view" what={`the ${PLURAL[kind]} list`} />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const availabilityParam = param(sp, 'availability');
  const ownershipParam = param(sp, 'ownership');
  // One state, or "not_operational" (both not-operational states: the dashboard's figure opens it).
  const availability: AvailabilityFilter | undefined =
    availabilityParam === 'not_operational' ||
    (AVAILABILITIES as readonly string[]).includes(availabilityParam ?? '')
      ? (availabilityParam as AvailabilityFilter)
      : undefined;
  const ownership =
    ownershipParam && ownershipParam in OWNERSHIP_LABELS ? (ownershipParam as Ownership) : undefined;
  const archived = archiveFilter(param(sp, 'archived'));
  // Search and the selects narrow the list; "Show" sets which records it holds.
  const narrowed = Boolean(q || availability || ownership);
  const filtered = narrowed || archived !== 'active';
  const [rows, all] = await Promise.all([
    listAssets(ctx, kind, { q, archived, availability, ownership }),
    // For "Showing 12 of 48 vehicles": the same records without search or selects. Fleets are 5 to
    // 50 trucks, so a second read is cheap, and it only runs while something narrows the list.
    narrowed ? listAssets(ctx, kind, { archived }) : null,
  ]);
  const total = (all ?? rows).length;
  const canOpen = has('fleet.view');
  const canManage = has('fleet.manage');
  const ids = rows.map((r) => r.id);
  // Documents are for fleet.view only: Finance opens this list with fleet.costs.view and must not
  // see them (worstDocumentExpiry refuses without the permission).
  const [odo, worst] = await Promise.all([
    kind === 'vehicle' && canOpen ? latestOdometer(ctx, ids) : new Map<string, number>(),
    canOpen ? worstDocumentExpiry(ctx, kind, ids) : new Map<string, WorstExpiry>(),
  ]);
  const from = listReturnPath(base(kind), {
    q,
    availability,
    ownership,
    archived: archived === 'active' ? undefined : archived,
  });
  const title = TITLE[kind];
  type Row = (typeof rows)[number];

  const columns: Column<Row>[] = [
    {
      header: 'Registration',
      cell: (r) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          {canOpen ? (
            <TextLink ident href={`${base(kind)}/${r.id}?from=${encodeURIComponent(from)}`}>
              {r.registration}
            </TextLink>
          ) : (
            <Ident value={r.registration} kind="registration" />
          )}
          {r.isSample ? <SampleMark /> : null}
        </span>
      ),
    },
    canOpen
      ? {
          header: 'Documents',
          status: true,
          cell: (r) => <DocumentsCell worst={worst.get(r.id)} archived={!!r.archivedAt} />,
        }
      : { header: 'Status', status: true, cell: (r) => <RecordStatus archived={!!r.archivedAt} /> },
    ...(canOpen
      ? [
          {
            header: 'Availability',
            cell: (r: Row) => <AvailabilityBadge value={r.availability} archived={!!r.archivedAt} />,
          },
        ]
      : []),
    {
      header: 'Fleet no.',
      cell: (r) => (r.fleetNumber ? <Ident value={r.fleetNumber} kind="fleet" /> : dash),
    },
    { header: 'Type', cell: (r) => typeLabel(kind, r.type) },
    { header: 'Depot', cell: (r) => r.homeDepotName ?? dash },
    { header: 'Ownership', cell: (r) => ownershipText(r) },
    ...(kind === 'vehicle' && canOpen
      ? [
          {
            header: 'Odometer',
            align: 'end' as const,
            cell: (r: Row) => {
              const km = odo.get(r.id);
              return km === undefined ? (
                <StatusMark kind="plain-muted" icon="circle-empty">
                  No reading
                </StatusMark>
              ) : (
                formatQuantity(km, 'km')
              );
            },
          },
        ]
      : []),
  ];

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
      <SampleBanner show={rows.some((r) => r.isSample)} />
      {rows.length === 0 && !filtered ? (
        <EmptyState
          action={
            canManage ? (
              <div className="flex flex-wrap gap-3">
                <ButtonLink href={`${base(kind)}/new`}>Add a {kind}</ButtonLink>
                <ButtonLink href={`/fleet/import?kind=${PLURAL[kind]}`} variant="secondary">
                  Import from a spreadsheet
                </ButtonLink>
              </div>
            ) : undefined
          }
        >
          {kind === 'vehicle'
            ? 'No vehicles yet. This list holds your truck-tractors and rigids, with their licence discs, roadworthies and odometer readings in view.'
            : 'No trailers yet. This list holds your trailers, the containers each can carry and their licence discs in view.'}
        </EmptyState>
      ) : (
        <>
          <FilterBar
            action={base(kind)}
            search={
              <FilterField
                label="Search"
                name="q"
                defaultValue={q}
                placeholder="Registration, fleet number, make"
              />
            }
            active={[availability, ownership, archived !== 'active'].filter(Boolean).length}
            filtered={filtered}
            result={
              total < LIST_LIMIT ? { shown: rows.length, total, noun: resultNoun(kind, archived) } : undefined
            }
            clearHref={base(kind)}
          >
            <FilterSelect
              label="Availability"
              name="availability"
              defaultValue={availability}
              choices={[
                { value: '', label: 'Any' },
                ...AVAILABILITIES.map((a) => ({ value: a, label: AVAILABILITY_LABELS[a] })),
                { value: 'not_operational', label: 'Not operational (either)' },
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
            <NoResults clearHref={base(kind)}>No {PLURAL[kind]} match these filters.</NoResults>
          ) : (
            <DataTable caption={title} rows={rows} rowKey={(r) => r.id} columns={columns} />
          )}
          {rows.length >= LIST_LIMIT ? (
            <p className="text-muted text-small">Showing the first 1,000. Search to narrow the list.</p>
          ) : null}
        </>
      )}
    </>
  );
}

function resultNoun(kind: AssetKind, archived: 'active' | 'archived' | 'all'): string {
  return archived === 'archived' ? `archived ${PLURAL[kind]}` : PLURAL[kind];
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
    <div className="max-w-form flex w-full flex-col gap-5">
      <PageHeader
        title={`Add a ${kind}`}
        breadcrumb={[
          { label: 'Fleet' },
          { label: TITLE[kind], href: base(kind) },
          { label: `Add a ${kind}` },
        ]}
      >
        <TextLink href={base(kind)}>Back to {PLURAL[kind]}</TextLink>
      </PageHeader>
      <Panel>
        <AssetForm kind={kind} depots={depots} subcontractors={subcontractors} />
      </Panel>
    </div>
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
  // The list's own path and filters, or the plain list: never anywhere else (§7).
  const back = safeListReturn(sp.from, base(kind));
  const latest = readings.find((r) => !r.corrected);
  // §8.3: a marked availability says since when, why and who, from the recorded change. Events are
  // newest first; none is shown if the state was set without one (on creation or import).
  const since =
    !archived && a.availability !== 'available'
      ? events.find((e) => e.kind === 'availability_changed' && e.toValue === a.availability)
      : undefined;
  const breadcrumb: Crumb[] = [
    { label: 'Fleet' },
    { label: TITLE[kind], href: back },
    { label: a.registration },
  ];

  return (
    <div className="max-w-page flex w-full flex-col gap-4 2xl:gap-5">
      <PageHeader
        ident
        breadcrumb={breadcrumb}
        title={<Ident value={a.registration} kind="registration" framed size="large" />}
        status={
          <>
            <AvailabilityBadge value={a.availability} archived={archived} />
            {!archived ? (
              <StatusMark kind="plain-muted" icon="circle-empty">
                Activity: No data (trips not yet connected)
              </StatusMark>
            ) : null}
          </>
        }
        intro={
          <>
            {a.fleetNumber ? (
              <>
                Fleet no. <Ident value={a.fleetNumber} kind="fleet" /> ·{' '}
              </>
            ) : null}
            {[typeLabel(kind, a.type), [a.make, a.model].filter(Boolean).join(' ')]
              .filter(Boolean)
              .join(' · ')}
          </>
        }
      >
        <TextLink href={back}>Back to {PLURAL[kind]}</TextLink>
      </PageHeader>
      <SampleBanner show={a.isSample} />
      {archived ? (
        <ArchivedNotice what={kind} at={formatDate(a.archivedAt!, tz)} reason={a.archiveReason} />
      ) : null}
      {param(sp, 'saved') === 'check' ? (
        <p
          role="status"
          className="bg-warning-subtle text-warning-ink text-small flex items-start gap-2 rounded-tile px-3 py-2"
        >
          <Icon name="triangle-alert" className="mt-0.5 size-4 shrink-0" />
          Saved. Check the VIN: it isn’t the usual 17 characters.
        </p>
      ) : null}

      <Panel title="Details">
        {since ? (
          <p className="text-muted text-small">
            {AVAILABILITY_LABELS[a.availability]} since {formatDate(since.eventTime, tz)}
            {since.reason ? ` · ${since.reason}` : ''} · set by {since.actorName ?? 'a former member'}
          </p>
        ) : null}
        <Details
          items={[
            ['Registration', <Ident key="r" value={a.registration} kind="registration" />],
            ['Fleet number', a.fleetNumber ? <Ident key="f" value={a.fleetNumber} kind="fleet" /> : null],
            ['Type', typeLabel(kind, a.type)],
            ['Home depot', a.homeDepotName],
            ['Ownership', ownershipText(a)],
            ['Make and model', [a.make, a.model].filter(Boolean).join(' ')],
            ['Year', a.year],
            ['VIN', a.vin],
            ...(kind === 'vehicle'
              ? ([
                  ['Colour', a.colour],
                  ['GVM', a.gvmKg ? formatQuantity(a.gvmKg, 'kg') : null],
                  ['Payload', a.payloadKg ? formatQuantity(a.payloadKg, 'kg') : null],
                  ['Tracker reference', a.trackerReference],
                ] as [string, ReactNode][])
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
                ] as [string, ReactNode][])),
            ['Notes', a.notes ? <span className="whitespace-pre-line">{a.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <div>
            <Disclosure title="Edit details">
              <AssetForm kind={kind} values={{ ...a }} depots={depots} subcontractors={subcontractors} />
            </Disclosure>
            <Disclosure title="Change availability">
              <p className="text-muted text-small">
                Set by people. Whether it’s on a trip is worked out from trips, not set here.
              </p>
              <AvailabilityForm kind={kind} id={a.id} current={a.availability} idempotencyKey={newKey()} />
            </Disclosure>
            <Disclosure title={`Archive ${kind}`}>
              <ArchiveForm
                action={archiveAssetAction}
                id={a.id}
                isArchived={false}
                what={kind}
                extra={{ kindOfAsset: kind }}
                idempotencyKey={newKey()}
              />
            </Disclosure>
          </div>
        ) : null}
      </Panel>

      <DocumentsPanel ctx={ctx} subject={kind} subjectId={a.id} canManage={canManage} archived={archived} />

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
            // Open until the first reading exists: then it's the panel's whole job.
            <Disclosure title="Record a reading" open={readings.length === 0}>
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
            </Disclosure>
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
                      .join('. ') || dash,
                },
              ]}
            />
          ) : null}
        </Panel>
      ) : null}

      <StatusHistory events={events} timeZone={tz} />

      {canManage && archived ? (
        <Panel title="Restore">
          <ArchiveForm
            action={archiveAssetAction}
            id={a.id}
            isArchived
            what={kind}
            extra={{ kindOfAsset: kind }}
            idempotencyKey={newKey()}
          />
        </Panel>
      ) : null}
    </div>
  );
}
