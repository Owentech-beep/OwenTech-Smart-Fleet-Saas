import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenant } from '@/server/auth/session';
import { PageHeader, Panel } from '../../_components/frame';
import { formatDate } from '../../_components/format';

export const metadata: Metadata = { title: 'Dashboard · SmartFleet' };

export default async function DashboardPage() {
  const { state } = await requireTenant('/dashboard');
  const org = state.org!;
  const canInvite = state.permissions.includes('users.invite');
  return (
    <>
      <PageHeader
        title={`Welcome, ${state.name.split(' ')[0]}`}
        intro={`Free trial until ${formatDate(org.trialEndsAt, org.timezone)}.`}
      />
      <Panel
        title="Your workspace is ready"
        intro="Trucks, trailers, drivers and trips arrive in the next releases. For now you can set up who works here."
      >
        <ul className="flex flex-col gap-3">
          {canInvite ? (
            <li>
              <Link
                href="/settings/members"
                className="text-accent-ink font-semibold underline underline-offset-4"
              >
                Invite your dispatchers, fleet manager and drivers
              </Link>
            </li>
          ) : null}
          <li>
            <Link href="/account" className="text-accent-ink font-semibold underline underline-offset-4">
              Check your account and signed-in devices
            </Link>
          </li>
        </ul>
      </Panel>
    </>
  );
}
