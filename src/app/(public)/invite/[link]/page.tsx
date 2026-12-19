import type { Metadata } from 'next';
import Link from 'next/link';
import { readInvitation } from '@/server/data';
import { getAuth } from '@/server/auth/session';
import { AuthFrame } from '../../../_components/frame';
import { AcceptAsUserForm, AcceptNewAccountForm } from './accept-forms';

export const metadata: Metadata = { title: 'Join your company on SmartFleet' };
// Invitation links carry a secret: never cache or prerender this page.
export const dynamic = 'force-dynamic';

export default async function InvitePage({ params }: { params: Promise<{ link: string }> }) {
  const link = decodeURIComponent((await params).link);
  const invitation = await readInvitation(link);
  if (!invitation) {
    return (
      <AuthFrame
        title="This link doesn't work"
        intro="Check you copied the whole link. If it still doesn't work, ask whoever invited you to send a new one."
      >
        <Link href="/sign-in" className="text-accent-ink font-semibold underline underline-offset-4">
          Go to sign-in
        </Link>
      </AuthFrame>
    );
  }
  if (invitation.status !== 'valid') {
    const reason = {
      expired: 'This invitation has expired. Invitations last 7 days.',
      used: 'This invitation has already been used.',
      revoked: 'This invitation was withdrawn.',
    }[invitation.status];
    return (
      <AuthFrame
        title={`Join ${invitation.organisationName}`}
        intro={`${reason} Ask whoever invited you for a new link.`}
      >
        <Link href="/sign-in" className="text-accent-ink font-semibold underline underline-offset-4">
          Go to sign-in
        </Link>
      </AuthFrame>
    );
  }

  const auth = await getAuth();
  const intro = (
    <>
      You&apos;ve been invited to join <strong className="text-ink">{invitation.organisationName}</strong> as{' '}
      <strong className="text-ink">{invitation.roleName}</strong>, using {invitation.email}.
    </>
  );

  if (auth && auth.state.stage === 'ok') {
    const sameEmail = auth.state.email === invitation.email;
    return (
      <AuthFrame title={`Join ${invitation.organisationName}`} intro={intro}>
        {sameEmail ? (
          <AcceptAsUserForm link={link} />
        ) : (
          <p className="text-muted leading-relaxed">
            You&apos;re signed in as {auth.state.email}. This invitation is for {invitation.email}. Sign out,
            then open the link again.
          </p>
        )}
      </AuthFrame>
    );
  }

  if (invitation.hasAccount) {
    const here = `/invite/${encodeURIComponent(link)}`;
    return (
      <AuthFrame title={`Join ${invitation.organisationName}`} intro={intro}>
        <p className="text-muted leading-relaxed">
          You already have a SmartFleet account. Sign in to accept.
        </p>
        <Link
          href={`/sign-in?next=${encodeURIComponent(here)}`}
          className="bg-accent rounded-xl px-4 py-2.5 text-center text-sm font-bold text-white"
        >
          Sign in to accept
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={`Join ${invitation.organisationName}`} intro={intro}>
      <AcceptNewAccountForm link={link} email={invitation.email} />
    </AuthFrame>
  );
}
