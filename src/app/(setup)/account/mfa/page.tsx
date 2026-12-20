import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireSession } from '@/server/auth/session';
import { AuthFrame } from '../../../_components/frame';
import { MfaEnrolment } from './mfa-enrolment';

export const metadata: Metadata = { title: 'Set up your authenticator app' };

export default async function MfaPage() {
  const auth = await requireSession('/account/mfa');
  if (auth.state.stage === 'mfa_code') redirect('/sign-in/verify?next=/account/mfa');
  const required = auth.state.stage === 'mfa_setup';
  // The intro and "Sign out and do this later" are in MfaEnrolment: they go once the codes show.
  return (
    <AuthFrame title={auth.state.mfaEnabled ? 'Your authenticator app' : 'Set up your authenticator app'}>
      <MfaEnrolment alreadyEnabled={auth.state.mfaEnabled} required={required} />
    </AuthFrame>
  );
}
