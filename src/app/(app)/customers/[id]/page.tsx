import type { Metadata } from 'next';
import { getCustomer } from '@/server/data';
import { archiveCustomerAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { PROVINCE_NAMES, type Province } from '@/domain/master-data';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  Badge,
  ButtonLink,
  DataTable,
  Details,
  EmptyState,
  SampleBanner,
  TextLink,
} from '../../../_components/records';
import { ArchiveForm, CustomerForm } from '../../_master/forms';
import { found } from '../../_master/parts';

export const metadata: Metadata = { title: 'Customer · SmartFleet' };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/customers/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('customers.view')) return <Forbidden permission="customers.view" what="this customer" />;
  const c = await found(getCustomer(ctx, id));
  const archived = Boolean(c.archivedAt);
  const canManage = has('customers.manage');
  return (
    <>
      <PageHeader title={c.name} intro={c.accountCode ? `Account ${c.accountCode}` : undefined}>
        <TextLink href="/customers">All customers</TextLink>
      </PageHeader>
      <div className="flex flex-wrap gap-2">
        {archived ? <Badge tone="muted">Archived</Badge> : <Badge tone="ok">Active</Badge>}
      </div>
      <SampleBanner show={c.isSample} />
      {archived ? (
        <ArchivedNotice
          what="customer"
          at={formatDate(c.archivedAt!, state.org!.timezone)}
          reason={c.archiveReason}
        />
      ) : null}
      <Panel title="Details">
        <Details
          items={[
            ['Contact person', c.contactName],
            ['Phone', c.phone ? formatPhone(c.phone) : null],
            ['Email', c.email],
            ['VAT number', c.vatNumber],
            [
              'Billing address',
              c.billingAddress ? (
                <span className="font-normal whitespace-pre-line">{c.billingAddress}</span>
              ) : null,
            ],
            ['Notes', c.notes ? <span className="font-normal whitespace-pre-line">{c.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <details className="border-line rounded-xl border p-3">
            <summary className="cursor-pointer font-semibold">Edit details</summary>
            <div className="mt-3">
              <CustomerForm
                values={{ ...c, sites: undefined, phone: c.phone ? formatPhone(c.phone) : null }}
              />
            </div>
          </details>
        ) : null}
      </Panel>
      <Panel title="Sites" intro="Where you collect from and deliver to for this customer.">
        {c.sites.length === 0 ? (
          <EmptyState
            action={
              canManage && !archived ? (
                <ButtonLink href={`/locations/new?customer=${c.id}`}>Add a site</ButtonLink>
              ) : undefined
            }
          >
            No sites yet.
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption="Customer sites"
              rows={c.sites}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: 'Site',
                  cell: (r) =>
                    has('locations.view') ? (
                      <TextLink href={`/locations/${r.id}`}>{r.name}</TextLink>
                    ) : (
                      r.name
                    ),
                },
                {
                  header: 'Where',
                  cell: (r) =>
                    [r.city, r.province ? PROVINCE_NAMES[r.province as Province] : null]
                      .filter(Boolean)
                      .join(', ') || '—',
                },
              ]}
            />
            {canManage && !archived ? (
              <ButtonLink href={`/locations/new?customer=${c.id}`} tone="quiet">
                Add a site
              </ButtonLink>
            ) : null}
          </>
        )}
      </Panel>
      {canManage ? (
        <Panel title={archived ? 'Restore' : 'Archive'}>
          <ArchiveForm action={archiveCustomerAction} id={c.id} isArchived={archived} what="customer" />
        </Panel>
      ) : null}
    </>
  );
}
