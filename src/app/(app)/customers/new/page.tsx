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
    <>
      <PageHeader title="Add a customer">
        <TextLink href="/customers">Back to customers</TextLink>
      </PageHeader>
      <Panel>
        <CustomerForm />
      </Panel>
    </>
  );
}
