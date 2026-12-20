import type { Metadata } from 'next';
import { getOrganisation } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import { OrganisationForm } from './organisation-form';

export const metadata: Metadata = { title: 'Company settings · SmartFleet' };

export default async function OrganisationPage() {
  const { ctx, state } = await requireTenant('/settings/organisation');
  if (!state.permissions.includes('org.settings.view')) {
    return <Forbidden permission="org.settings.view" what="company settings" />;
  }
  const org = await getOrganisation(ctx);
  const zones = Intl.supportedValuesOf('timeZone');
  return (
    <>
      <PageHeader title="Company settings" />
      <Panel
        title="Company"
        intro={`Created ${formatDate(org.createdAt, org.timezone)}.${org.status === 'trial' ? ` Free trial until ${formatDate(org.trialEndsAt, org.timezone)}.` : ''}`}
      >
        <OrganisationForm
          name={org.name}
          timezone={org.timezone}
          zones={zones}
          canEdit={state.permissions.includes('org.settings.update')}
        />
      </Panel>
    </>
  );
}
