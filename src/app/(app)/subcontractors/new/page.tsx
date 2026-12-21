import type { Metadata } from 'next';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { TextLink } from '../../../_components/records';
import { SubcontractorForm } from '../../_master/forms';

export const metadata: Metadata = { title: 'Add a subcontractor · SmartFleet' };

export default async function NewSubcontractorPage() {
  const { state } = await requireTenant('/subcontractors/new');
  if (!state.permissions.includes('subcontractors.manage'))
    return <Forbidden permission="subcontractors.manage" what="adding subcontractors" />;
  return (
    <div className="max-w-form flex w-full flex-col gap-5">
      <PageHeader
        title="Add a subcontractor"
        breadcrumb={[
          { label: 'Directory' },
          { label: 'Subcontractors', href: '/subcontractors' },
          { label: 'Add a subcontractor' },
        ]}
      >
        <TextLink href="/subcontractors">Back to subcontractors</TextLink>
      </PageHeader>
      <Panel>
        <SubcontractorForm />
      </Panel>
    </div>
  );
}
