import type { Metadata } from 'next';
import { locationOptions, subcontractorOptions } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { TextLink } from '../../../_components/records';
import { DriverForm } from '../../_master/forms';

export const metadata: Metadata = { title: 'Add a driver · SmartFleet' };

export default async function NewDriverPage() {
  const { ctx, state } = await requireTenant('/drivers/new');
  for (const p of ['fleet.manage', 'drivers.pii.view'])
    if (!state.permissions.includes(p)) return <Forbidden permission={p} what="adding drivers" />;
  const [depots, subcontractors] = await Promise.all([
    locationOptions(ctx, ['depot']),
    subcontractorOptions(ctx),
  ]);
  return (
    <div className="max-w-form flex w-full flex-col gap-5">
      <PageHeader
        title="Add a driver"
        intro="Only what you need to run the work. Drivers don’t need a login yet."
        breadcrumb={[
          { label: 'Directory' },
          { label: 'Drivers', href: '/drivers' },
          { label: 'Add a driver' },
        ]}
      >
        <TextLink href="/drivers">Back to drivers</TextLink>
      </PageHeader>
      <Panel>
        <DriverForm depots={depots} subcontractors={subcontractors} />
      </Panel>
    </div>
  );
}
