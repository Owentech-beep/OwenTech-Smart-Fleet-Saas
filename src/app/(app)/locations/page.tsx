import type { Metadata } from 'next';
import { listLocations } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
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
  Badge,
  ButtonLink,
  DataTable,
  EmptyState,
  FilterBar,
  FilterField,
  FilterSelect,
  SampleBanner,
  TextLink,
  archiveFilter,
} from '../../_components/records';
import { StarterTerminalsButton } from '../_master/forms';
import { param, type SearchParams } from '../_master/parts';

export const metadata: Metadata = { title: 'Locations · SmartFleet' };

export default async function LocationsPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/locations');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('locations.view')) return <Forbidden permission="locations.view" what="locations" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const kind = param(sp, 'kind');
  const archived = archiveFilter(param(sp, 'archived'));
  const rows = await listLocations(ctx, {
    q,
    archived,
    kinds: (LOCATION_KINDS as readonly string[]).includes(kind ?? '') ? [kind as LocationKind] : undefined,
  });
  const canManage = has('locations.manage');
  const hasTerminals = rows.some((r) => r.kind === 'terminal');
  const filtered = Boolean(q || kind || archived !== 'active');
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
          intro="Durban (Pier 1 and Pier 2), Cape Town, Ngqura, Port Elizabeth and Richards Bay, with their city and province. No map positions are filled in; add them yourself if you want them."
        >
          <StarterTerminalsButton />
        </Panel>
      ) : null}
      <Panel>
        <FilterBar action="/locations">
          <FilterField label="Search" name="q" defaultValue={q} placeholder="Name, code or town" />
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
            label="Show"
            name="archived"
            defaultValue={archived}
            choices={ARCHIVE_FILTER_CHOICES}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState
            action={
              !filtered && canManage ? <ButtonLink href="/locations/new">Add a depot</ButtonLink> : undefined
            }
          >
            {filtered ? 'No places match.' : 'No places yet. Add your depot first.'}
          </EmptyState>
        ) : (
          <DataTable
            caption="Locations"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              { header: 'Name', cell: (r) => <TextLink href={`/locations/${r.id}`}>{r.name}</TextLink> },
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
                    .join(', ') || '—',
              },
              { header: 'Customer', cell: (r) => r.customerName ?? '—', wide: true },
              {
                header: 'Status',
                cell: (r) =>
                  r.archivedAt ? <Badge tone="muted">Archived</Badge> : <Badge tone="ok">Active</Badge>,
                wide: true,
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}
