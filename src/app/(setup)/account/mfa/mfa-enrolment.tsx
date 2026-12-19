'use client';
import Link from 'next/link';
import { useActionState, useState, useTransition } from 'react';
import { beginMfaAction, confirmMfaAction, type EnrolmentState } from '../../../_actions/auth';
import { Field, Message, SubmitButton } from '../../../_components/form';

export function MfaEnrolment({ alreadyEnabled }: { alreadyEnabled: boolean }) {
  const [started, setStarted] = useState<EnrolmentState | null>(null);
  const [starting, startTransition] = useTransition();
  const [state, confirm] = useActionState(confirmMfaAction, {});

  if (state.recoveryCodes) return <RecoveryCodes codes={state.recoveryCodes} />;

  if (alreadyEnabled) {
    return (
      <>
        <Message notice="An authenticator app is already set up for your account." />
        <Link href="/dashboard" className="text-accent-ink font-semibold underline underline-offset-4">
          Go to the dashboard
        </Link>
      </>
    );
  }

  if (!started?.secret) {
    return (
      <div className="flex flex-col gap-4">
        <Message error={started?.error} />
        <ol className="text-muted list-decimal space-y-1.5 pl-5 leading-relaxed">
          <li>
            Install an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator
            or 1Password.
          </li>
          <li>Scan the code we show you next.</li>
          <li>Type in the 6-digit code the app shows.</li>
        </ol>
        <button
          type="button"
          disabled={starting}
          onClick={() => startTransition(async () => setStarted(await beginMfaAction()))}
          className="bg-accent hover:bg-accent-ink focus-visible:outline-accent rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-offset-2 focus-visible:outline-2 disabled:opacity-60"
        >
          {starting ? 'Preparing…' : 'Show the code to scan'}
        </button>
      </div>
    );
  }

  return (
    <form action={confirm} className="flex flex-col gap-4">
      <div
        className="mx-auto w-52 rounded-xl bg-white p-2"
        role="img"
        aria-label="QR code to scan with your authenticator app"
        dangerouslySetInnerHTML={{ __html: started.qrSvg ?? '' }}
      />
      <details className="text-sm">
        <summary className="text-muted cursor-pointer">Can&apos;t scan? Enter this key instead</summary>
        <code className="bg-canvas mt-2 block rounded-lg p-2.5 font-mono text-[13px] break-all select-all">
          {started.secret.match(/.{1,4}/g)?.join(' ')}
        </code>
      </details>
      <Message error={state.error} />
      <Field
        label="6-digit code from the app"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        required
        autoFocus
      />
      <SubmitButton pending="Checking…">Turn on</SubmitButton>
    </form>
  );
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Message notice="Your authenticator app is set up." />
      <p className="leading-relaxed">
        Save these recovery codes somewhere safe, away from your phone. Each one works once if you lose your
        phone. You won&apos;t see them again.
      </p>
      <ul
        className="bg-canvas grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl p-4 font-mono text-base"
        aria-label="Recovery codes"
      >
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(codes.join('\n'));
          setCopied(true);
        }}
        className="border-line bg-panel hover:border-ink rounded-xl border px-4 py-2.5 text-sm font-bold"
      >
        {copied ? 'Copied' : 'Copy codes'}
      </button>
      <Link
        href="/dashboard"
        className="bg-accent rounded-xl px-4 py-2.5 text-center text-sm font-bold text-white"
      >
        I&apos;ve saved them. Continue
      </Link>
    </div>
  );
}
