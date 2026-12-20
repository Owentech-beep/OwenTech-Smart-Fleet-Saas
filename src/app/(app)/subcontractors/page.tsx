import type { Metadata } from 'next';
import { listSubcontractors } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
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

export const metadata: Metadata = { title: 'Subcontractors · SmartFleet' };

export default async function SubcontractorsPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/subcontractors');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('subcontractors.view'))
    return <Forbidden permission="subcontractors.view" what="subcontractors" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const archived = archiveFilter(param(sp, 'archived'));
  const rows = await listSubcontractors(ctx, { q, archived });
  const canManage = has('subcontractors.manage');
  const filtered = Boolean(q || archived !== 'active');
  return (
    <>
      <PageHeader title="Subcontractors" intro="Hauliers whose trucks and drivers do work for you.">
        {canManage ? <ButtonLink href="/subcontractors/new">Add subcontractor</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      <Panel>
        <FilterBar action="/subcontractors">
          <FilterField label="Search" name="q" defaultValue={q} placeholder="Company name" />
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
                <ButtonLink href="/subcontractors/new">Add a subcontractor</ButtonLink>
              ) : undefined
            }
          >
            {filtered ? 'No subcontractors match.' : 'No subcontractors yet.'}
          </EmptyState>
        ) : (
          <DataTable
            caption="Subcontractors"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              {
                header: 'Company',
                cell: (r) => <TextLink href={`/subcontractors/${r.id}`}>{r.name}</TextLink>,
              },
              { header: 'Contact', cell: (r) => r.contactName ?? '—', wide: true },
              { header: 'Vehicles', cell: (r) => r.vehicleCount },
              { header: 'Drivers', cell: (r) => r.driverCount },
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
