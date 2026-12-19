import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireSession } from '@/server/auth/session';
import { signOutAction } from '../../../_actions/auth';
import { AuthFrame } from '../../../_components/frame';
import { MfaEnrolment } from './mfa-enrolment';

export const metadata: Metadata = { title: 'Set up your authenticator app' };

export default async function MfaPage() {
  const auth = await requireSession('/account/mfa');
  if (auth.state.stage === 'mfa_code') redirect('/sign-in/verify?next=/account/mfa');
  const required = auth.state.stage === 'mfa_setup';
  return (
    <AuthFrame
      title="Set up your authenticator app"
      intro={
        required
          ? 'Your role can change who has access to your company, so it needs a second step at sign-in. This takes about a minute.'
          : 'Add a second step at sign-in, so a stolen password alone isn’t enough.'
      }
    >
      <MfaEnrolment alreadyEnabled={auth.state.mfaEnabled} />
      {required ? (
        <form action={signOutAction}>
          <button type="submit" className="text-muted text-sm underline underline-offset-4">
            Sign out and do this later
          </button>
        </form>
      ) : null}
    </AuthFrame>
  );
}
