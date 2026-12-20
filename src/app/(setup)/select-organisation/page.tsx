import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { listMyOrganisations } from '@/server/data';
import { requireSignedIn } from '@/server/auth/session';
import { signOutAction, switchOrganisationAction } from '../../_actions/auth';
import { AuthFrame } from '../../_components/frame';
import { Icon } from '../../_components/icons';
import { focusRing } from '../../_components/styles';
import { quietButton } from '../../_auth/styles';

export const metadata: Metadata = { title: 'Choose a company · SmartFleet' };

export default async function SelectOrganisationPage() {
  const { token, state } = await requireSignedIn('/select-organisation');
  if (state.org) redirect('/dashboard');
  const orgs = await listMyOrganisations(token);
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
        // Full-width rows, name then role, at least 48 px tall, with rules between them (§12).
        <ul aria-label="Your companies" className="border-rule divide-rule divide-y border-y">
          {orgs.map((o) => (
            <li key={o.id}>
              <form action={switchOrganisationAction}>
                <input type="hidden" name="orgId" value={o.id} />
                <button
                  type="submit"
                  className={`hover:bg-hover flex min-h-12 w-full cursor-pointer items-center gap-3 px-2 py-2.5 text-left transition-[background-color] ${focusRing}`}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-ink break-words">{o.name}</span>
                    <span className="text-small text-muted">{o.roleName}</span>
                  </span>
                  <Icon name="chevron-right" className="text-muted size-4 shrink-0" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : null}
      <form action={signOutAction}>
        <button type="submit" className={quietButton}>
          Sign out
        </button>
      </form>
    </AuthFrame>
  );
}
