import type { Metadata } from 'next';
import { listDrivers } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { EMPLOYMENT_LABELS } from '@/domain/master-data';
import { formatPhone } from '@/domain/identifiers';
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
import { param, type SearchParams } from '../_master/parts';

export const metadata: Metadata = { title: 'Drivers · SmartFleet' };

export default async function DriversPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/drivers');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('drivers.view')) return <Forbidden permission="drivers.view" what="the drivers list" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const archived = archiveFilter(param(sp, 'archived'));
  const rows = await listDrivers(ctx, { q, archived });
  const canManage = has('fleet.manage') && has('drivers.pii.view');
  const showPhone = has('drivers.contact.view');
  return (
    <>
      <PageHeader title="Drivers" intro="Everyone who drives for you, including subcontractors’ drivers.">
        {canManage ? <ButtonLink href="/drivers/new">Add driver</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      <Panel>
        <FilterBar action="/drivers">
          <FilterField label="Search" name="q" defaultValue={q} placeholder="Name or driver code" />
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
              !q && archived === 'active' && canManage ? (
                <div className="flex flex-wrap gap-3">
                  <ButtonLink href="/drivers/new">Add a driver</ButtonLink>
                  <ButtonLink href="/fleet/import?kind=drivers" tone="quiet">
                    Import from a spreadsheet
                  </ButtonLink>
                </div>
              ) : undefined
            }
          >
            {q || archived !== 'active' ? 'No drivers match.' : 'No drivers yet.'}
          </EmptyState>
        ) : (
          <DataTable
            caption="Drivers"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              { header: 'Name', cell: (r) => <TextLink href={`/drivers/${r.id}`}>{r.fullName}</TextLink> },
              { header: 'Code', cell: (r) => <span className="font-mono">{r.driverCode}</span> },
              ...(showPhone
                ? [
                    {
                      header: 'Mobile',
                      cell: (r: (typeof rows)[number]) => (r.phone ? formatPhone(r.phone) : '—'),
                    },
                  ]
                : []),
              {
                header: 'Employment',
                cell: (r) =>
                  r.employment === 'subcontractor'
                    ? `Subcontractor: ${r.subcontractorName ?? '—'}`
                    : EMPLOYMENT_LABELS[r.employment],
                wide: true,
              },
              { header: 'Depot', cell: (r) => r.homeDepotName ?? '—', wide: true },
              {
                header: 'Status',
                cell: (r) =>
                  r.archivedAt ? <Badge tone="muted">Inactive</Badge> : <Badge tone="ok">Active</Badge>,
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}
