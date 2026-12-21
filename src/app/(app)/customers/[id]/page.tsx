import type { Metadata } from 'next';
import { getCustomer } from '@/server/data';
import { archiveCustomerAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { PROVINCE_NAMES, type Province } from '@/domain/master-data';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  ButtonLink,
  DataTable,
  Details,
  Disclosure,
  RecordStatus,
  SampleBanner,
  SampleMark,
  TextLink,
} from '../../../_components/records';
import { ArchiveForm, CustomerForm } from '../../_master/forms';
import { found, type SearchParams } from '../../_master/parts';

export const metadata: Metadata = { title: 'Customer · SmartFleet' };

export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/customers/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('customers.view')) return <Forbidden permission="customers.view" what="this customer" />;
  const c = await found(getCustomer(ctx, id));
  const archived = Boolean(c.archivedAt);
  const canManage = has('customers.manage');
  // The list's own path and filters, or the plain list: never anywhere else (blueprint §7).
  const back = safeListReturn((await searchParams).from, '/customers');
  const addSite = `/locations/new?customer=${c.id}`;
  return (
    <div className="max-w-page flex w-full flex-col gap-5 min-[90rem]:gap-6">
      <PageHeader
        title={c.name}
        breadcrumb={[{ label: 'Directory' }, { label: 'Customers', href: back }, { label: c.name }]}
        status={<RecordStatus archived={archived} />}
        intro={c.accountCode ? `Account ${c.accountCode}` : undefined}
      >
        <TextLink href={back}>Back to customers</TextLink>
      </PageHeader>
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
              c.billingAddress ? <span className="whitespace-pre-line">{c.billingAddress}</span> : null,
            ],
            ['Notes', c.notes ? <span className="whitespace-pre-line">{c.notes}</span> : null],
          ]}
        />
        {canManage && !archived ? (
          <div>
            <Disclosure title="Edit details">
              <CustomerForm
                values={{ ...c, sites: undefined, phone: c.phone ? formatPhone(c.phone) : null }}
              />
            </Disclosure>
            <Disclosure title="Archive customer">
              <ArchiveForm action={archiveCustomerAction} id={c.id} isArchived={false} what="customer" />
            </Disclosure>
          </div>
        ) : null}
      </Panel>
      <Panel
        title="Sites"
        intro="Where you collect from and deliver to for this customer."
        actions={
          canManage && !archived && c.sites.length ? (
            <ButtonLink href={addSite} variant="secondary">
              Add a site
            </ButtonLink>
          ) : undefined
        }
      >
        {c.sites.length === 0 ? (
          // Inside a panel, so a plain line rather than EmptyState's own panel (§9.6: never nested).
          <div className="flex flex-col items-start gap-3">
            <p className="text-muted">No sites yet.</p>
            {canManage && !archived ? <ButtonLink href={addSite}>Add a site</ButtonLink> : null}
          </div>
        ) : (
          <DataTable
            caption="Customer sites"
            rows={c.sites}
            rowKey={(r) => r.id}
            columns={[
              {
                header: 'Site',
                cell: (r) => (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {has('locations.view') ? (
                      <TextLink href={`/locations/${r.id}`}>{r.name}</TextLink>
                    ) : (
                      r.name
                    )}
                    {r.isSample ? <SampleMark /> : null}
                  </span>
                ),
              },
              {
                header: 'Where',
                cell: (r) =>
                  [r.city, r.province ? PROVINCE_NAMES[r.province as Province] : null]
                    .filter(Boolean)
                    .join(', ') || <span className="text-muted">—</span>,
              },
            ]}
          />
        )}
      </Panel>
      {canManage && archived ? (
        <Panel title="Restore">
          <ArchiveForm action={archiveCustomerAction} id={c.id} isArchived what="customer" />
        </Panel>
      ) : null}
    </div>
  );
}
