import type { Metadata } from 'next';
import Link from 'next/link';
import { listMySessions } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { PageHeader, Panel } from '../../_components/frame';
import { deviceLabel, formatDateTime } from '../../_components/format';
import { PasswordForm, SignOutOthersButton } from './account-forms';

export const metadata: Metadata = { title: 'Your account · SmartFleet' };

export default async function AccountPage() {
  const { token, state } = await requireTenant('/account');
  const sessions = await listMySessions(token);
  const tz = state.org!.timezone;
  return (
    <>
      <PageHeader title="Your account" intro={`${state.name}, ${state.email}`} />
      <Panel title="Signed-in devices" intro="Sign out anywhere you don't recognise.">
        <ul className="divide-line flex flex-col divide-y">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-col py-3">
              <span className="font-semibold">
                {deviceLabel(s.userAgent)}
                {s.current ? <span className="text-muted font-normal"> (this device)</span> : null}
              </span>
              <span className="text-muted text-sm">
                Signed in {formatDateTime(s.createdAt, tz)}. Last active {formatDateTime(s.lastSeenAt, tz)}.
              </span>
            </li>
          ))}
        </ul>
        {sessions.length > 1 ? <SignOutOthersButton /> : null}
      </Panel>
      <Panel title="Authenticator app">
        {state.mfaEnabled ? (
          <p className="text-muted">On. You&apos;ll be asked for a code each time you sign in.</p>
        ) : (
          <p className="text-muted">
            Off.{' '}
            <Link href="/account/mfa" className="text-accent-ink font-semibold underline underline-offset-4">
              Set it up
            </Link>{' '}
            so a stolen password alone can&apos;t get into your account.
          </p>
        )}
      </Panel>
      <Panel title="Change password" intro="Your other devices are signed out when you change it.">
        <PasswordForm email={state.email} />
      </Panel>
    </>
  );
}
