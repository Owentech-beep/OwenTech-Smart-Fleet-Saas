import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireSession, safeNext } from '@/server/auth/session';
import { signOutAction } from '../../../_actions/auth';
import { AuthFrame } from '../../../_components/frame';
import { VerifyForm } from './verify-form';

export const metadata: Metadata = { title: 'Enter your code' };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const auth = await requireSession('/sign-in/verify');
  if (auth.state.stage !== 'mfa_code') redirect(next);
  return (
    <AuthFrame
      title="Enter your authenticator code"
      intro={`Open your authenticator app and enter the 6-digit code for SmartFleet (${auth.state.email}).`}
    >
      <VerifyForm next={next} />
      <form action={signOutAction}>
        <button type="submit" className="text-muted text-sm underline underline-offset-4">
          Sign in as someone else
        </button>
      </form>
    </AuthFrame>
  );
}
