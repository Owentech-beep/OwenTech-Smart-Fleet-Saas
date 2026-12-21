import type { Metadata } from 'next';
import { listCustomers } from '@/server/data';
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

export const metadata: Metadata = { title: 'Customers · SmartFleet' };

/** listCustomers returns at most this many rows; a count at the cap isn't a true total. */
const LIST_LIMIT = 500;
const dash = <span className="text-muted">—</span>;

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/customers');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('customers.view')) return <Forbidden permission="customers.view" what="customers" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const archived = archiveFilter(param(sp, 'archived'));
  const filtered = Boolean(q || archived !== 'active');
  const [rows, all] = await Promise.all([
    listCustomers(ctx, { q, archived }),
    // For "Showing 3 of 20 customers": the same records without the search, read only while searching.
    q ? listCustomers(ctx, { archived }) : null,
  ]);
  const total = (all ?? rows).length;
  const canManage = has('customers.manage');
  const from = listReturnPath('/customers', { q, archived: archived === 'active' ? undefined : archived });
  return (
    <>
      <PageHeader
        title="Customers"
        intro="Who you move freight for, and their collection and delivery sites."
      >
        {canManage ? <ButtonLink href="/customers/new">Add customer</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      {rows.length === 0 && !filtered ? (
        <EmptyState
          action={canManage ? <ButtonLink href="/customers/new">Add a customer</ButtonLink> : undefined}
        >
          No customers yet. This list holds the companies you move freight for, with their collection and
          delivery sites.
        </EmptyState>
      ) : (
        <>
          <FilterBar
            action="/customers"
            search={
              <FilterField label="Search" name="q" defaultValue={q} placeholder="Name or account code" />
            }
            active={archived !== 'active' ? 1 : 0}
            filtered={filtered}
            result={
              total < LIST_LIMIT
                ? {
                    shown: rows.length,
                    total,
                    noun: archived === 'archived' ? 'archived customers' : 'customers',
                  }
                : undefined
            }
            clearHref="/customers"
          >
            <FilterSelect
              label="Show"
              name="archived"
              defaultValue={archived}
              choices={ARCHIVE_FILTER_CHOICES}
            />
          </FilterBar>
          {rows.length === 0 ? (
            <NoResults clearHref="/customers">No customers match these filters.</NoResults>
          ) : (
            <DataTable
              caption="Customers"
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: 'Name',
                  cell: (r) => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <TextLink href={`/customers/${r.id}?from=${encodeURIComponent(from)}`}>
                        {r.name}
                      </TextLink>
                      {r.isSample ? <SampleMark /> : null}
                    </span>
                  ),
                },
                { header: 'Status', status: true, cell: (r) => <RecordStatus archived={!!r.archivedAt} /> },
                { header: 'Account', cell: (r) => r.accountCode ?? dash },
                { header: 'Contact', cell: (r) => r.contactName ?? dash },
                { header: 'Sites', align: 'end', cell: (r) => formatInteger(r.siteCount) },
              ]}
            />
          )}
        </>
      )}
    </>
  );
}
