// Vehicle and trailer pages (M2, restyled in D1): one implementation for both kinds.
// Lists follow the ledger (blueprint §9.4, §9.5, §9.10); detail pages the anatomy in §9.6.
import {
  latestOdometer,
  listAssets,
  locationOptions,
  subcontractorOptions,
  worstDocumentExpiry,
  type AssetKind,
  type AvailabilityFilter,
  type WorstExpiry,
} from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { listReturnPath } from '@/server/auth/safe-next';
import {
  AVAILABILITIES,
  AVAILABILITY_LABELS,
  OWNERSHIP_LABELS,
  TRAILER_TYPE_LABELS,
  VEHICLE_KIND_LABELS,
  type Ownership,
} from '@/domain/master-data';
import { formatQuantity } from '@/domain/format';
import { Forbidden, PageHeader, Panel } from '../../_components/frame';
import {
  ARCHIVE_FILTER_CHOICES,
  AvailabilityBadge,
  ButtonLink,
  DataTable,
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
import { AssetForm } from './forms';
import { param, type SearchParams } from './parts';

export const PLURAL: Record<AssetKind, string> = { vehicle: 'vehicles', trailer: 'trailers' };
export const TITLE: Record<AssetKind, string> = { vehicle: 'Vehicles', trailer: 'Trailers' };
/** listAssets returns at most this many rows; a count at the cap isn't a true total. */
const LIST_LIMIT = 1000;
export const typeLabel = (kind: AssetKind, type: string) =>
  kind === 'vehicle'
    ? (VEHICLE_KIND_LABELS[type as keyof typeof VEHICLE_KIND_LABELS] ?? type)
    : (TRAILER_TYPE_LABELS[type as keyof typeof TRAILER_TYPE_LABELS] ?? type);
export const base = (kind: AssetKind) => `/fleet/${PLURAL[kind]}`;
const dash = <span className="text-muted">—</span>;
export const ownershipText = (a: { ownership: Ownership; subcontractorName: string | null }) =>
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
