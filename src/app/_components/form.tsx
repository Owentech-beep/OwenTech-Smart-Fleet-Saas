'use client';
// Form building blocks shared by every page: labelled fields, a submit button that shows progress,
// messages that screen readers announce, and the inline authenticator-code prompt for step-up.
import { useFormStatus } from 'react-dom';
import type { InputHTMLAttributes, ReactNode } from 'react';

export function Field({
  label,
  hint,
  name,
  ...input
}: { label: string; hint?: ReactNode; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <input
        name={name}
        aria-describedby={hintId}
        className="border-line bg-panel focus-visible:outline-accent rounded-xl border px-3.5 py-2.5 text-base outline-offset-2 focus-visible:outline-2"
        {...input}
      />
      {hint ? (
        <span id={hintId} className="text-muted text-sm">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export function Select({
  label,
  name,
  children,
  ...rest
}: { label: string; name: string; children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <select
        name={name}
        className="border-line bg-panel focus-visible:outline-accent rounded-xl border px-3 py-2.5 text-base outline-offset-2 focus-visible:outline-2"
        {...rest}
      >
        {children}
      </select>
    </label>
  );
}

export function SubmitButton({
  children,
  pending,
  tone = 'primary',
}: {
  children: ReactNode;
  pending: string;
  tone?: 'primary' | 'quiet' | 'danger';
}) {
  const status = useFormStatus();
  const styles = {
    primary: 'bg-accent text-white hover:bg-accent-ink',
    quiet: 'border border-line bg-panel hover:border-ink',
    danger: 'border border-red-700/40 text-red-700 hover:bg-red-700 hover:text-white dark:text-red-300',
  }[tone];
  return (
    <button
      type="submit"
      disabled={status.pending}
      className={`${styles} focus-visible:outline-accent rounded-xl px-4 py-2.5 text-sm font-bold outline-offset-2 transition-colors focus-visible:outline-2 disabled:cursor-progress disabled:opacity-60`}
    >
      {status.pending ? pending : children}
    </button>
  );
}

export function Message({ error, notice }: { error?: string; notice?: string }) {
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-red-700/30 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200"
      >
        {error}
      </p>
    );
  }
  if (notice) {
    return (
      <p
        role="status"
        className="rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
      >
        {notice}
      </p>
    );
  }
  return null;
}

/** Shown when an action answered "confirm it's you": the next submit carries the code. */
export function StepUpField({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <div className="border-accent/40 bg-accent/5 flex flex-col gap-2 rounded-xl border p-3">
      <Field
        label="Authenticator code"
        name="stepUpCode"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}|[A-Za-z2-7]{4}-?[A-Za-z2-7]{4}"
        required
        autoFocus
        hint="Changing who can access your company needs a code from the last 15 minutes."
      />
    </div>
  );
}
