'use client';
// Form building blocks shared by every page (blueprint §9.1, §9.2, §9.8): labelled fields, a submit
// button that shows progress, messages that screen readers announce, and the inline
// authenticator-code prompt for step-up. Class helpers live in ./styles (server-safe).
import { useFormStatus } from 'react-dom';
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Icon } from './icons';
import {
  buttonClass,
  controlHeight,
  hintClass,
  inputClass,
  labelClass,
  toneToVariant,
  type ButtonVariant,
  type LegacyTone,
} from './styles';

export function Field({
  label,
  hint,
  name,
  id,
  ...input
}: { label: string; hint?: ReactNode; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const inputId = id ?? auto;
  const hintId = hint ? `${inputId}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={labelClass}>
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        aria-describedby={hintId}
        className={`${inputClass} ${controlHeight}`}
        {...input}
      />
      {hint ? (
        <span id={hintId} className={hintClass}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** A native select with field metrics and a square chevron (§9.3). */
export function SelectControl({ className = '', ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative flex">
      <select className={`${inputClass} ${controlHeight} appearance-none pr-9 ${className}`} {...rest} />
      <span className="text-muted pointer-events-none absolute inset-y-0 right-3 flex items-center">
        <Icon name="chevron-down" />
      </span>
    </span>
  );
}

export function Select({
  label,
  name,
  children,
  id,
  ...rest
}: { label: string; name: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className={labelClass}>
        {label}
      </label>
      <SelectControl id={selectId} name={name} {...rest}>
        {children}
      </SelectControl>
    </div>
  );
}

/**
 * Submits its form. While the action runs, the label becomes the pending text ("Saving…"),
 * the width stays (both labels share one grid cell), and a second submit is blocked.
 * `variant` takes the §9.1 names; `tone` is the older name ("quiet" there means secondary).
 */
export function SubmitButton({
  children,
  pending,
  tone,
  variant,
  className = '',
}: {
  children: ReactNode;
  pending: string;
  tone?: LegacyTone;
  variant?: ButtonVariant;
  className?: string;
}) {
  const status = useFormStatus();
  return (
    <button
      type="submit"
      // Not `disabled`: disabling the focused button throws focus to the page body, so keyboard and
      // screen-reader users lose their place and miss the result. A click while pending (Enter in a
      // field clicks the default button too) is cancelled instead, which still blocks a double submit.
      aria-disabled={status.pending || undefined}
      aria-busy={status.pending || undefined}
      onClick={(e) => {
        if (status.pending) e.preventDefault();
      }}
      className={`${buttonClass(variant ?? toneToVariant(tone))} ${className}`}
    >
      <span className="grid">
        <span className={`col-start-1 row-start-1 ${status.pending ? 'invisible' : ''}`}>{children}</span>
        <span className={`col-start-1 row-start-1 ${status.pending ? '' : 'invisible'}`}>{pending}</span>
      </span>
    </button>
  );
}

/** Inline form result (§9.8): an error is an alert, a notice a status. Never a toast for errors. */
export function Message({
  error,
  notice,
  announce = true,
}: {
  error?: string;
  notice?: string;
  /** False when focus moves to the problem instead, so the error isn't announced twice. */
  announce?: boolean;
}) {
  if (error) {
    return (
      <p
        role={announce ? 'alert' : undefined}
        className="bg-critical-subtle text-critical-text font-text text-small flex items-start gap-2 rounded-xs px-3 py-2"
      >
        <Icon name="octagon-x" className="mt-0.5 size-4 shrink-0" />
        <span>{error}</span>
      </p>
    );
  }
  if (notice) {
    return (
      <p
        role="status"
        className="bg-success-subtle text-success font-text text-small flex items-start gap-2 rounded-xs px-3 py-2"
      >
        <Icon name="check" className="mt-0.5 size-4 shrink-0" />
        <span>{notice}</span>
      </p>
    );
  }
  return null;
}

/** Shown when an action answered "confirm it's you": the next submit carries the code. */
export function StepUpField({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <div className="bg-primary-subtle flex flex-col gap-2 rounded-xs p-3">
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
