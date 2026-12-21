import type { Metadata } from 'next';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { TextLink } from '../../../_components/records';
import { CustomerForm } from '../../_master/forms';

export const metadata: Metadata = { title: 'Add a customer · SmartFleet' };

export default async function NewCustomerPage() {
  const { state } = await requireTenant('/customers/new');
  if (!state.permissions.includes('customers.manage'))
    return <Forbidden permission="customers.manage" what="adding customers" />;
  return (
    <div className="max-w-form flex w-full flex-col gap-5">
      <PageHeader
        title="Add a customer"
        breadcrumb={[
          { label: 'Directory' },
          { label: 'Customers', href: '/customers' },
          { label: 'Add a customer' },
        ]}
      >
        <TextLink href="/customers">Back to customers</TextLink>
      </PageHeader>
      <Panel>
        <CustomerForm />
      </Panel>
    </div>
  );
}
