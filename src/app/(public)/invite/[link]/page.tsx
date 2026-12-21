import type { Metadata } from 'next';
import Link from 'next/link';
import { readInvitation } from '@/server/data';
import { getAuth, requireSignedIn } from '@/server/auth/session';
import { signOutAction } from '../../../_actions/auth';
import { AuthFrame } from '../../../_components/frame';
import { buttonClass } from '../../../_components/styles';
import { quietButton, standaloneLink } from '../../../_auth/styles';
import { AcceptAsUserForm, AcceptNewAccountForm } from './accept-forms';

export const metadata: Metadata = { title: 'Accept your invitation · SmartFleet' };
// Invitation links carry a secret: never cache or prerender this page.
export const dynamic = 'force-dynamic';

/** What is on offer, before anything is asked (§12): a matte summary of company, role and email. */
function Offer({ organisation, role, email }: { organisation: string; role: string; email: string }) {
  return (
    <section aria-label="Invitation" className="border-rule border-y py-3">
      {/* minmax(0, 1fr), so an unbroken name wraps instead of widening the column. */}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
        <dt className="text-small text-muted">Company</dt>
        <dd className="font-medium [overflow-wrap:anywhere]">{organisation}</dd>
        <dt className="text-small text-muted">Role offered</dt>
        <dd className="font-medium">{role}</dd>
        <dt className="text-small text-muted">Sign-in email</dt>
        <dd className="[overflow-wrap:anywhere]">{email}</dd>
      </dl>
    </section>
  );
}

export default async function InvitePage({ params }: { params: Promise<{ link: string }> }) {
  const link = decodeURIComponent((await params).link);
  const invitation = await readInvitation(link);
  if (!invitation) {
    return (
      <AuthFrame
        title="This link doesn’t work"
        intro="Check you copied the whole link. If it still doesn’t work, ask whoever invited you to send a new one."
      >
        <Link href="/sign-in" className={standaloneLink}>
          Go to sign-in
        </Link>
      </AuthFrame>
    );
  }
  if (invitation.status !== 'valid') {
    // A short title: the company's name may be long, and the user can't join.
    const ended: Record<typeof invitation.status, [title: string, reason: string]> = {
      expired: ['This invitation has expired', 'Invitations last 7 days.'],
      used: ['This invitation has been used', 'Each invitation link works once.'],
      revoked: ['This invitation was withdrawn', 'The company withdrew it.'],
    };
    const [title, reason] = ended[invitation.status];
    return (
      <AuthFrame
        title={title}
        intro={`${reason} Ask whoever invited you to ${invitation.organisationName} for a new link.`}
      >
        <Link href="/sign-in" className={standaloneLink}>
          Go to sign-in
        </Link>
      </AuthFrame>
    );
  }

  const here = `/invite/${encodeURIComponent(link)}`;
  const auth = await getAuth();
  // Signed in but still owing the authenticator code (or its setup): finish that first, then
  // come back here. Otherwise the page would offer "Sign in to accept" again.
  if (auth && auth.state.stage !== 'ok') await requireSignedIn(here);
  // The company's name is in the summary; the title stays short.
  const title = 'Accept your invitation';
  const offer = (
    <Offer organisation={invitation.organisationName} role={invitation.roleName} email={invitation.email} />
  );
  const intro = 'You’ve been invited to join this company on SmartFleet.';

  if (auth && auth.state.stage === 'ok') {
    const sameEmail = auth.state.email === invitation.email;
    return (
      <AuthFrame title={title} intro={intro}>
        {offer}
        {sameEmail ? (
          <AcceptAsUserForm link={link} />
        ) : (
          <>
            <p className="text-muted [overflow-wrap:anywhere]">
              You’re signed in as {auth.state.email}. This invitation is for {invitation.email}. Sign out to
              accept it.
            </p>
            {/* Signs out and comes back to this link. */}
            <form action={signOutAction}>
              <input type="hidden" name="next" value={here} />
              <button type="submit" className={quietButton}>
                Sign out and return to this invitation
              </button>
            </form>
          </>
        )}
      </AuthFrame>
    );
  }

  if (invitation.hasAccount) {
    return (
      <AuthFrame title={title} intro={intro}>
        {offer}
        <p className="text-muted">You already have a SmartFleet account. Sign in to accept.</p>
        <Link
          href={`/sign-in?next=${encodeURIComponent(here)}`}
          className={`${buttonClass('primary')} w-full!`}
        >
          Sign in to accept
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={title} intro={intro}>
      {offer}
      <AcceptNewAccountForm link={link} email={invitation.email} />
    </AuthFrame>
  );
}
