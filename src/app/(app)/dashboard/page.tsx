import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenant } from '@/server/auth/session';
import { PageHeader, Panel } from '../../_components/frame';
import { formatDate } from '../../_components/format';

export const metadata: Metadata = { title: 'Dashboard · SmartFleet' };

export default async function DashboardPage() {
  const { state } = await requireTenant('/dashboard');
  const org = state.org!;
  const has = (p: string) => state.permissions.includes(p);
  const steps = [
    { href: '/locations', label: 'Add your depots and the terminals you use', show: has('locations.manage') },
    {
      href: '/fleet/vehicles',
      label: 'Add your trucks and trailers, or import them from a spreadsheet',
      show: has('fleet.manage'),
    },
    { href: '/drivers', label: 'Add your drivers', show: has('fleet.manage') && has('drivers.pii.view') },
    {
      href: '/fleet/documents',
      label: 'See licence discs, roadworthies and PrDPs that expire soon',
      show: has('fleet.view') || has('drivers.contact.view'),
    },
    { href: '/customers', label: 'Add your customers and their sites', show: has('customers.manage') },
    {
      href: '/settings/members',
      label: 'Invite your dispatchers, fleet manager and drivers',
      show: has('users.invite'),
    },
    { href: '/account', label: 'Check your account and signed-in devices', show: true },
  ].filter((s) => s.show);
  return (
    <>
      <PageHeader
        title={`Welcome, ${state.name.split(' ')[0]}`}
        intro={
          org.status === 'trial'
            ? `Free trial until ${formatDate(org.trialEndsAt, org.timezone)}.`
            : undefined
        }
      />
      <Panel
        title="Set up your company"
        intro="Add the things your work runs on. Trips, shipments and the driver app arrive in the next releases."
      >
        <ul className="flex flex-col gap-3">
          {steps.map((s) => (
            <li key={s.href}>
              <Link href={s.href} className="text-accent-ink font-semibold underline underline-offset-4">
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
