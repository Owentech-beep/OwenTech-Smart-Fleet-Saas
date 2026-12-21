'use client';
// MFA enrolment (blueprint §12): the QR code on a white tile in both modes, the manual key in
// ident style with a copy button, then the one-time recovery codes. The intro and "Sign out and do
// this later" live here, not in the page, so they go once the codes show: signing out then would
// lose the only view of them.
import Link from 'next/link';
import { useActionState, useState, useTransition } from 'react';
import { beginMfaAction, confirmMfaAction, signOutAction, type EnrolmentState } from '../../../_actions/auth';
import { Field, Message, SubmitButton } from '../../../_components/form';
import { buttonClass } from '../../../_components/styles';
import { CopyButton } from '../../../_auth/copy-button';
import { quietButton, standaloneLink } from '../../../_auth/styles';

/** The key in groups of four, as authenticator apps show it. */
function grouped(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') ?? secret;
}

export function MfaEnrolment({ alreadyEnabled, required }: { alreadyEnabled: boolean; required: boolean }) {
  const [state, confirm] = useActionState(confirmMfaAction, {});
  if (state.recoveryCodes) return <RecoveryCodes codes={state.recoveryCodes} />;
  if (alreadyEnabled) return <AlreadyEnabled />;
  return (
    <>
      {/* -mt-3 pulls it to 8 px under the title, as AuthFrame's own intro sits (20 px gap less 12). */}
      <p className="text-muted -mt-3">
        {required
          ? 'Your role can change who has access to your company, so it needs a second step at sign-in. This takes about a minute.'
          : 'Add a second step at sign-in, so a stolen password alone isn’t enough.'}
      </p>
      <Steps confirm={confirm} error={state.error} />
      {required ? (
        <form action={signOutAction}>
          <button type="submit" className={quietButton}>
            Sign out and do this later
          </button>
        </form>
      ) : null}
    </>
  );
}

function AlreadyEnabled() {
  return (
    <>
      <Message notice="An authenticator app is already set up for your account." />
      <Link href="/dashboard" className={standaloneLink}>
        Go to the dashboard
      </Link>
    </>
  );
}

function Steps({ confirm, error }: { confirm: (fd: FormData) => void; error?: string }) {
  const [started, setStarted] = useState<EnrolmentState | null>(null);
  const [starting, startTransition] = useTransition();

  if (!started?.secret) {
    return (
      <div className="flex flex-col gap-4">
        <Message error={started?.error} />
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          <li>
            Install an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator
            or 1Password.
          </li>
          <li>Scan the code shown next.</li>
          <li>Type in the 6-digit code the app shows.</li>
        </ol>
        <button
          type="button"
          disabled={starting}
          aria-busy={starting || undefined}
          onClick={() => startTransition(async () => setStarted(await beginMfaAction()))}
          className={`${buttonClass('primary')} w-full!`}
        >
          {starting ? 'Preparing…' : 'Show the code to scan'}
        </button>
      </div>
    );
  }

  const key = grouped(started.secret);
  return (
    <form action={confirm} className="flex flex-col gap-4">
      {/* White in both modes: scanners need dark modules on a light ground. */}
      <div
        className="border-rule rounded-tile mx-auto size-52 border bg-white p-2 [&_svg]:size-full"
        role="img"
        aria-label="QR code to scan with your authenticator app"
        dangerouslySetInnerHTML={{ __html: started.qrSvg ?? '' }}
      />
      <section aria-labelledby="mfa-key" className="flex flex-col gap-2">
        <h2 id="mfa-key" className="text-ui text-ink">
          Can’t scan it? Enter this key in the app instead.
        </h2>
        <p className="bg-band rounded-tile px-3 py-2">
          {/* Breaks only between groups of four, never inside one. */}
          <code className="font-ident text-ident text-ink break-words select-all">{key}</code>
        </p>
        <CopyButton text={started.secret} label="Copy key" />
      </section>
      <Field
        label="6-digit code from the app"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        required
      />
      <SubmitButton pending="Checking…">Turn on</SubmitButton>
      <Message error={error} />
    </form>
  );
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="flex flex-col gap-4">
      <Message notice="Your authenticator app is set up." />
      <p>
        Save these recovery codes somewhere safe, away from your phone. Each one works once if you lose your
        phone. You won’t see them again.
      </p>
      <ul
        aria-label="Recovery codes"
        className="bg-band rounded-tile grid grid-cols-2 gap-x-6 gap-y-1.5 px-4 py-3"
      >
        {codes.map((c) => (
          <li key={c} className="font-ident text-ident text-ink select-all">
            {c}
          </li>
        ))}
      </ul>
      <CopyButton text={codes.join('\n')} label="Copy codes" />
      <Link href="/dashboard" className={`${buttonClass('primary')} w-full!`}>
        I’ve saved them. Continue
      </Link>
    </div>
  );
}
