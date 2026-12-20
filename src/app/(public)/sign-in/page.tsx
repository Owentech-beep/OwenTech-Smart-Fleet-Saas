import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuth, safeNext } from '@/server/auth/session';
import { AuthFrame } from '../../_components/frame';
import { authLink, finePrint } from '../../_auth/styles';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in to SmartFleet' };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const auth = await getAuth();
  if (auth?.state.stage === 'mfa_code') redirect(`/sign-in/verify?next=${encodeURIComponent(next)}`);
  if (auth) redirect(next);
  return (
    <AuthFrame title="Sign in" intro="Sign in to your company’s SmartFleet.">
      <SignInForm next={next} />
      <p className={finePrint}>
        New to SmartFleet?{' '}
        <Link href="/sign-up" className={authLink}>
          Start a trial
        </Link>
        . Joining a colleague’s company? Open the invitation link they sent you.
      </p>
    </AuthFrame>
  );
}
