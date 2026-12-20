import Link from 'next/link';
import { requireTenant } from '@/server/auth/session';
import { signOutAction, switchOrganisationAction } from '../_actions/auth';
import { Wordmark } from '../_components/frame';
import { daysLeft } from '../_components/format';
import { NavLink } from './nav-link';

// Every page under here needs a fully signed-in session with an active organisation.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { state } = await requireTenant();
  const org = state.org!;
  const has = (p: string) => state.permissions.includes(p);
  const nav = [
    { href: '/dashboard', label: 'Dashboard', show: true },
    {
      href: has('fleet.view') || has('fleet.costs.view') ? '/fleet/vehicles' : '/fleet/documents',
      match: '/fleet',
      label: 'Fleet',
      show: has('fleet.view') || has('fleet.costs.view') || has('drivers.contact.view'),
    },
    { href: '/drivers', label: 'Drivers', show: has('drivers.view') },
    { href: '/customers', label: 'Customers', show: has('customers.view') },
    { href: '/locations', label: 'Locations', show: has('locations.view') },
    { href: '/subcontractors', label: 'Subcontractors', show: has('subcontractors.view') },
    { href: '/settings/members', label: 'Members', show: has('users.view') },
    { href: '/settings/audit', label: 'Audit log', show: has('audit.view') },
    { href: '/settings/organisation', label: 'Company settings', show: has('org.settings.view') },
    { href: '/settings/document-types', label: 'Document types', show: has('fleet.manage') },
    { href: '/account', label: 'Your account', show: true },
  ].filter((n) => n.show);
  const others = state.organisations.filter((o) => o.id !== org.id);

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-line bg-panel flex flex-col gap-6 border-b p-5 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
        <Wordmark />
        <div className="flex flex-col gap-1">
          <span className="text-muted text-xs font-semibold">Company</span>
          <span className="font-bold leading-snug">{org.name}</span>
          <span className="text-muted text-sm">{state.role?.name}</span>
          {others.length > 0 ? (
            <form action={switchOrganisationAction} className="mt-2 flex gap-2">
              <label className="sr-only" htmlFor="org-switch">
                Switch company
              </label>
              <select
                id="org-switch"
                name="orgId"
                className="border-line bg-panel min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-sm"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="border-line hover:border-ink rounded-lg border px-2.5 text-sm font-semibold"
              >
                Switch
              </button>
            </form>
          ) : null}
        </div>
        <nav aria-label="Main" className="flex flex-row flex-wrap gap-1 lg:flex-col">
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} match={'match' in n ? n.match : undefined}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 text-sm">
          <span className="text-muted truncate" title={state.email}>
            {state.name}
          </span>
          <form action={signOutAction}>
            <button type="submit" className="font-semibold underline underline-offset-4">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {org.status === 'trial' ? (
          <p className="bg-accent/10 border-accent/30 border-b px-5 py-2 text-sm lg:px-10">
            Free trial: {daysLeft(org.trialEndsAt)} left.{' '}
            {has('billing.view') ? (
              <span className="text-muted">Choosing a plan arrives with billing.</span>
            ) : null}
          </p>
        ) : null}
        <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-5 lg:p-10">{children}</main>
        <footer className="text-muted mt-auto px-5 pb-6 text-xs lg:px-10">
          <Link href="/account" className="underline underline-offset-4">
            Account and sessions
          </Link>
        </footer>
      </div>
    </div>
  );
}
