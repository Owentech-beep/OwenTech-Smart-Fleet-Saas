import type { Metadata } from 'next';
import { listLocations } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { listReturnPath } from '@/server/auth/safe-next';
import {
  LOCATION_KINDS,
  LOCATION_KIND_LABELS,
  PROVINCE_NAMES,
  type LocationKind,
  type Province,
} from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../_components/frame';
import {
  ARCHIVE_FILTER_CHOICES,
  ButtonLink,
  DataTable,
  EmptyState,
  FilterBar,
  FilterField,
  FilterSelect,
  NoResults,
  RecordStatus,
  SampleBanner,
  SampleMark,
  TextLink,
  archiveFilter,
} from '../../_components/records';
import { StarterTerminalsButton } from '../_master/forms';
import { param, type SearchParams } from '../_master/parts';

export const metadata: Metadata = { title: 'Locations · SmartFleet' };

/** listLocations returns at most this many rows; a count at the cap isn't a true total. */
const LIST_LIMIT = 500;
const dash = <span className="text-muted">—</span>;

export default async function LocationsPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/locations');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('locations.view')) return <Forbidden permission="locations.view" what="locations" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const kindParam = param(sp, 'kind');
  const kind = (LOCATION_KINDS as readonly string[]).includes(kindParam ?? '')
    ? (kindParam as LocationKind)
    : undefined;
  const positionParam = param(sp, 'position');
  // With or without a typed-in map position (the dashboard's map opens "without").
  const position = positionParam === 'with' || positionParam === 'without' ? positionParam : undefined;
  const archived = archiveFilter(param(sp, 'archived'));
  const narrowed = Boolean(q || kind || position);
  const filtered = narrowed || archived !== 'active';
  const [rows, all] = await Promise.all([
    listLocations(ctx, { q, archived, position, kinds: kind ? [kind] : undefined }),
    // For "Showing 3 of 14 places": the same records without search or type, read only while narrowed.
    narrowed ? listLocations(ctx, { archived }) : null,
  ]);
  const total = (all ?? rows).length;
  const canManage = has('locations.manage');
  // Whether the company has terminals at all, so the starter offer doesn't come back once used.
  const hasTerminals = (all ?? rows).some((r) => r.kind === 'terminal');
  const from = listReturnPath('/locations', {
    q,
    kind,
    position,
    archived: archived === 'active' ? undefined : archived,
  });
  return (
    <>
      <PageHeader
        title="Locations"
        intro="Depots, container terminals, empty container depots and customer sites: the places your trucks go."
      >
        {canManage ? <ButtonLink href="/locations/new">Add place</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      {canManage && !hasTerminals && !filtered ? (
        <Panel
          title="Start with the main container terminals"
          intro="Durban (Pier 1 and Pier 2), Cape Town, Ngqura, Port Elizabeth, Richards Bay and City Deep in Johannesburg, with their city and province. No map positions are filled in; add them yourself if you want them."
        >
          <StarterTerminalsButton />
        </Panel>
      ) : null}
      {rows.length === 0 && !filtered ? (
        <EmptyState
          action={canManage ? <ButtonLink href="/locations/new">Add a depot</ButtonLink> : undefined}
        >
          No places yet. Add your depot first.
        </EmptyState>
      ) : (
        <>
          <FilterBar
            action="/locations"
            search={<FilterField label="Search" name="q" defaultValue={q} placeholder="Name, code or town" />}
            active={[kind, position, archived !== 'active'].filter(Boolean).length}
            filtered={filtered}
            result={
              total < LIST_LIMIT
                ? { shown: rows.length, total, noun: archived === 'archived' ? 'archived places' : 'places' }
                : undefined
            }
            clearHref="/locations"
          >
            <FilterSelect
              label="Type"
              name="kind"
              defaultValue={kind}
              choices={[
                { value: '', label: 'Any' },
                ...LOCATION_KINDS.map((k) => ({ value: k, label: LOCATION_KIND_LABELS[k] })),
              ]}
            />
            <FilterSelect
              label="Map position"
              name="position"
              defaultValue={position}
              choices={[
                { value: '', label: 'Any' },
                { value: 'with', label: 'With a position' },
                { value: 'without', label: 'Without a position' },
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
            <NoResults clearHref="/locations">No places match these filters.</NoResults>
          ) : (
            <DataTable
              caption="Locations"
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: 'Name',
                  cell: (r) => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <TextLink href={`/locations/${r.id}?from=${encodeURIComponent(from)}`}>
                        {r.name}
                      </TextLink>
                      {r.isSample ? <SampleMark /> : null}
                    </span>
                  ),
                },
                { header: 'Status', status: true, cell: (r) => <RecordStatus archived={!!r.archivedAt} /> },
                { header: 'Type', cell: (r) => LOCATION_KIND_LABELS[r.kind] },
                {
                  header: 'Where',
                  cell: (r) =>
                    [
                      r.city,
                      r.province
                        ? PROVINCE_NAMES[r.province as Province]
                        : r.country !== 'ZA'
                          ? r.country
                          : null,
                    ]
                      .filter(Boolean)
                      .join(', ') || dash,
                },
                { header: 'Customer', cell: (r) => r.customerName ?? dash },
              ]}
            />
          )}
        </>
      )}
    </>
  );
}
