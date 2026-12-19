import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireSignedIn } from '@/server/auth/session';
import { signOutAction, switchOrganisationAction } from '../../_actions/auth';
import { AuthFrame } from '../../_components/frame';

export const metadata: Metadata = { title: 'Choose a company · SmartFleet' };

export default async function SelectOrganisationPage() {
  const { state } = await requireSignedIn('/select-organisation');
  if (state.org) redirect('/dashboard');
  const orgs = state.organisations;
  return (
    <AuthFrame
      title={orgs.length ? 'Choose a company' : 'You’re not in a company'}
      intro={
        orgs.length
          ? 'You have access to more than one company. Pick one to work in. You can switch later.'
          : 'Your access to your company has ended. If that’s a mistake, ask its Owner or an Admin to invite you again.'
      }
    >
      {orgs.length ? (
        <ul className="flex flex-col gap-2">
          {orgs.map((o) => (
            <li key={o.id}>
              <form action={switchOrganisationAction}>
                <input type="hidden" name="orgId" value={o.id} />
                <button
                  type="submit"
                  className="border-line hover:border-ink w-full rounded-xl border px-4 py-3 text-left font-semibold"
                >
                  {o.name}
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : null}
      <form action={signOutAction}>
        <button type="submit" className="text-muted text-sm underline underline-offset-4">
          Sign out
        </button>
      </form>
    </AuthFrame>
  );
}
