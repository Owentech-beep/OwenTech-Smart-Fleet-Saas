import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuth } from '@/server/auth/session';
import { AuthFrame } from '../../_components/frame';
import { SignUpForm } from './sign-up-form';

export const metadata: Metadata = { title: 'Create your SmartFleet account' };

export default async function SignUpPage() {
  if (await getAuth()) redirect('/dashboard');
  return (
    <AuthFrame
      title="Start your 14-day trial"
      intro="Set up your company's workspace. You'll add your trucks, drivers and colleagues after this."
    >
      <SignUpForm />
      <p className="text-muted text-sm">
        Already have an account?{' '}
        <Link href="/sign-in" className="text-accent-ink font-semibold underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
