import type { Metadata } from 'next';
import { listSubcontractors } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { listReturnPath } from '@/server/auth/safe-next';
import { formatInteger } from '@/domain/format';
import { Forbidden, PageHeader } from '../../_components/frame';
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
import { param, type SearchParams } from '../_master/parts';

export const metadata: Metadata = { title: 'Subcontractors · SmartFleet' };

/** listSubcontractors returns at most this many rows; a count at the cap isn't a true total. */
const LIST_LIMIT = 500;

export default async function SubcontractorsPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/subcontractors');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('subcontractors.view'))
    return <Forbidden permission="subcontractors.view" what="subcontractors" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const archived = archiveFilter(param(sp, 'archived'));
  const filtered = Boolean(q || archived !== 'active');
  const [rows, all] = await Promise.all([
    listSubcontractors(ctx, { q, archived }),
    // For "Showing 2 of 9 subcontractors": the same records without the search, read only while searching.
    q ? listSubcontractors(ctx, { archived }) : null,
  ]);
  const total = (all ?? rows).length;
  const canManage = has('subcontractors.manage');
  const from = listReturnPath('/subcontractors', {
    q,
    archived: archived === 'active' ? undefined : archived,
  });
  return (
    <>
      <PageHeader title="Subcontractors" intro="Hauliers whose trucks and drivers do work for you.">
        {canManage ? <ButtonLink href="/subcontractors/new">Add subcontractor</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      {rows.length === 0 && !filtered ? (
        <EmptyState
          action={
            canManage ? <ButtonLink href="/subcontractors/new">Add a subcontractor</ButtonLink> : undefined
          }
        >
          No subcontractors yet. This list holds the hauliers whose trucks and drivers do work for you, so
          their vehicles and drivers can be linked to them.
        </EmptyState>
      ) : (
        <>
          <FilterBar
            action="/subcontractors"
            search={<FilterField label="Search" name="q" defaultValue={q} placeholder="Company name" />}
            active={archived !== 'active' ? 1 : 0}
            filtered={filtered}
            result={
              total < LIST_LIMIT
                ? {
                    shown: rows.length,
                    total,
                    noun: archived === 'archived' ? 'archived subcontractors' : 'subcontractors',
                  }
                : undefined
            }
            clearHref="/subcontractors"
          >
            <FilterSelect
              label="Show"
              name="archived"
              defaultValue={archived}
              choices={ARCHIVE_FILTER_CHOICES}
            />
          </FilterBar>
          {rows.length === 0 ? (
            <NoResults clearHref="/subcontractors">No subcontractors match these filters.</NoResults>
          ) : (
            <DataTable
              caption="Subcontractors"
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: 'Company',
                  cell: (r) => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <TextLink href={`/subcontractors/${r.id}?from=${encodeURIComponent(from)}`}>
                        {r.name}
                      </TextLink>
                      {r.isSample ? <SampleMark /> : null}
                    </span>
                  ),
                },
                { header: 'Status', status: true, cell: (r) => <RecordStatus archived={!!r.archivedAt} /> },
                { header: 'Contact', cell: (r) => r.contactName ?? <span className="text-muted">—</span> },
                // The data layer counts trailers with vehicles.
                {
                  header: 'Vehicles and trailers',
                  align: 'end',
                  cell: (r) => formatInteger(r.vehicleCount),
                },
                { header: 'Drivers', align: 'end', cell: (r) => formatInteger(r.driverCount) },
              ]}
            />
          )}
        </>
      )}
    </>
  );
}
