import type { Metadata } from 'next';
import { listCustomers } from '@/server/data';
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

export const metadata: Metadata = { title: 'Customers · SmartFleet' };

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/customers');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('customers.view')) return <Forbidden permission="customers.view" what="customers" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const archived = archiveFilter(param(sp, 'archived'));
  const rows = await listCustomers(ctx, { q, archived });
  const canManage = has('customers.manage');
  const filtered = Boolean(q || archived !== 'active');
  return (
    <>
      <PageHeader
        title="Customers"
        intro="Who you move freight for, and their collection and delivery sites."
      >
        {canManage ? <ButtonLink href="/customers/new">Add customer</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      <Panel>
        <FilterBar action="/customers">
          <FilterField label="Search" name="q" defaultValue={q} placeholder="Name or account code" />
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
                <ButtonLink href="/customers/new">Add a customer</ButtonLink>
              ) : undefined
            }
          >
            {filtered ? 'No customers match.' : 'No customers yet.'}
          </EmptyState>
        ) : (
          <DataTable
            caption="Customers"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              { header: 'Name', cell: (r) => <TextLink href={`/customers/${r.id}`}>{r.name}</TextLink> },
              { header: 'Account', cell: (r) => r.accountCode ?? '—' },
              { header: 'Contact', cell: (r) => r.contactName ?? '—', wide: true },
              { header: 'Sites', cell: (r) => r.siteCount },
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
