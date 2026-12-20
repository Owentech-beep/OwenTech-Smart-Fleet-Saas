import type { Metadata } from 'next';
import { customerOptions } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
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
  return (
    <>
      <PageHeader title={customerId ? 'Add a customer site' : 'Add a place'}>
        <TextLink href={customerId ? `/customers/${customerId}` : '/locations'}>Back</TextLink>
      </PageHeader>
      <Panel>
        <LocationForm
          customers={customers}
          values={customerId ? { kind: 'customer_site', customerId } : {}}
          fixedKind={customerId || !has('locations.manage') ? 'customer_site' : undefined}
          returnTo={customerId ? `/customers/${customerId}` : undefined}
        />
      </Panel>
    </>
  );
}
