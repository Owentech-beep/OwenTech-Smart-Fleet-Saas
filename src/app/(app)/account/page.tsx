import type { Metadata } from 'next';
import { listMySessions } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { PageHeader, Panel } from '../../_components/frame';
import { deviceLabel, formatDateTime } from '../../_components/format';
import { StatusMark, TextLink } from '../../_components/records';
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
        <ul className="border-rule divide-rule flex flex-col divide-y border-y">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-col gap-0.5 py-2.5">
              <span className="font-semibold">
                {deviceLabel(s.userAgent)}
                {s.current ? <span className="text-muted font-normal"> (this device)</span> : null}
              </span>
              <span className="text-muted text-small">
                Signed in {formatDateTime(s.createdAt, tz)}. Last active {formatDateTime(s.lastSeenAt, tz)}.
              </span>
            </li>
          ))}
        </ul>
        {sessions.length > 1 ? <SignOutOthersButton /> : null}
      </Panel>
      <Panel title="Authenticator app">
        {state.mfaEnabled ? (
          <div className="flex flex-col items-start gap-2">
            <StatusMark kind="plain" icon="circle-check">
              On
            </StatusMark>
            <p className="text-muted">You&apos;ll be asked for a code each time you sign in.</p>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <StatusMark kind="plain-muted" icon="circle-dash">
              Off
            </StatusMark>
            <p className="text-muted">
              <TextLink href="/account/mfa">Set it up</TextLink> so a stolen password alone can&apos;t get
              into your account.
            </p>
          </div>
        )}
      </Panel>
      <Panel title="Change password" intro="Your other devices are signed out when you change it.">
        <PasswordForm email={state.email} />
      </Panel>
    </>
  );
}
