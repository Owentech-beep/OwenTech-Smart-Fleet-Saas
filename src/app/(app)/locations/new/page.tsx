import type { Metadata } from 'next';
import { customerOptions } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel, type Crumb } from '../../../_components/frame';
import { TextLink } from '../../../_components/records';
import { LocationForm } from '../../_master/forms';
import { param, type SearchParams } from '../../_master/parts';

export const metadata: Metadata = { title: 'Add a place · SmartFleet' };

export default async function NewLocationPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/locations/new');
  const has = (p: string) => state.permissions.includes(p);
  const customerId = param(await searchParams, 'customer');
  // A customer site is added from the customer's page and needs customers.manage.
  if (customerId) {
    if (!has('customers.manage'))
      return <Forbidden permission="customers.manage" what="adding customer sites" />;
  } else if (!has('locations.manage'))
    return <Forbidden permission="locations.manage" what="adding places" />;
  const customers = has('customers.view') ? await customerOptions(ctx) : [];
  const title = customerId ? 'Add a customer site' : 'Add a place';
  const customerHref = customerId ? `/customers/${encodeURIComponent(customerId)}` : null;
  const breadcrumb: Crumb[] = customerHref
    ? [{ label: 'Directory' }, { label: 'Customers', href: '/customers' }, { label: title }]
    : [{ label: 'Directory' }, { label: 'Locations', href: '/locations' }, { label: title }];
  return (
    <div className="max-w-form flex w-full flex-col gap-5">
      <PageHeader title={title} breadcrumb={breadcrumb}>
        <TextLink href={customerHref ?? '/locations'}>
          {customerHref ? 'Back to the customer' : 'Back to locations'}
        </TextLink>
      </PageHeader>
      <Panel>
        <LocationForm
          customers={customers}
          values={customerId ? { kind: 'customer_site', customerId } : {}}
          fixedKind={customerId || !has('locations.manage') ? 'customer_site' : undefined}
          returnTo={customerHref ?? undefined}
        />
      </Panel>
    </div>
  );
}
