import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireSession, safeNext } from '@/server/auth/session';
import { AuthFrame } from '../../../_components/frame';
import { VerifyForm } from './verify-form';

export const metadata: Metadata = { title: 'Enter your code' };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const auth = await requireSession('/sign-in/verify');
  if (auth.state.stage !== 'mfa_code') redirect(next);
  return (
    <AuthFrame
      title="Confirm it’s you"
      intro={`Signed in as ${auth.state.email}. One more step to keep your company’s data safe.`}
    >
      <VerifyForm next={next} />
    </AuthFrame>
  );
}
