'use client';
// A form bound to a server action, whose fields show their own error and keep what was typed
// after a failed submit. Used by the master-data pages (M2).
import { createContext, useActionState, useContext, useId, type ReactNode } from 'react';
import type { ActionState } from '../_actions/state';
import { Message, SubmitButton } from './form';

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const FormState = createContext<ActionState>({});

export function ActionForm({
  action,
  submit,
  pending,
  tone = 'primary',
  className = 'flex flex-col gap-4',
  children,
  footer,
}: {
  action: Action;
  submit: string;
  pending: string;
  tone?: 'primary' | 'quiet' | 'danger';
  className?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <FormState.Provider value={state}>
      <form action={formAction} className={className} noValidate>
        <Message error={state.error} notice={state.notice} />
        {state.warnings?.length ? (
          <ul
            role="status"
            className="rounded-xl border border-amber-600/40 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
          >
            {state.warnings.map((w) => (
              <li key={w}>Check: {w}</li>
            ))}
          </ul>
        ) : null}
        {children}
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending} tone={tone}>
            {submit}
          </SubmitButton>
          {footer}
        </div>
      </form>
    </FormState.Provider>
  );
}

/** The value to show: what was typed before a failed submit, else the saved value. */
function useField(name: string, defaultValue?: string | number | null) {
  const state = useContext(FormState);
  const echoed = state.error ? state.values?.[name] : undefined;
  return {
    value: echoed ?? (defaultValue === null || defaultValue === undefined ? '' : String(defaultValue)),
    error: state.fieldErrors?.[name],
  };
}

const inputClass =
  'border-line bg-panel focus-visible:outline-accent rounded-xl border px-3.5 py-2.5 text-base outline-offset-2 focus-visible:outline-2 aria-[invalid=true]:border-red-700';

function Described({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
  return (
    <>
      {hint ? (
        <span id={`${id}-hint`} className="text-muted text-sm">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className="text-sm font-semibold text-red-700 dark:text-red-300">
          {error}
        </span>
      ) : null}
    </>
  );
}

function describedBy(id: string, hint?: ReactNode, error?: string) {
  return [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
}

export function TextField({
  name,
  label,
  hint,
  defaultValue,
  required,
  ...input
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  defaultValue?: string | number | null;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'defaultValue' | 'name'>) {
  const id = useId();
  const { value, error } = useField(name, defaultValue);
  return (
    <label className="flex flex-col gap-1.5" htmlFor={id}>
      <span className="text-sm font-semibold">
        {label}
        {required ? <span className="text-muted font-normal"> (required)</span> : null}
      </span>
      <input
        id={id}
        name={name}
        defaultValue={value}
        key={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={inputClass}
        {...input}
      />
      <Described id={id} hint={hint} error={error} />
    </label>
  );
}

export function TextArea({
  name,
  label,
  hint,
  defaultValue,
  rows = 3,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  defaultValue?: string | null;
  rows?: number;
}) {
  const id = useId();
  const { value, error } = useField(name, defaultValue);
  return (
    <label className="flex flex-col gap-1.5" htmlFor={id}>
      <span className="text-sm font-semibold">{label}</span>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={value}
        key={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={inputClass}
      />
      <Described id={id} hint={hint} error={error} />
    </label>
  );
}

export interface Choice {
  value: string;
  label: string;
}

export function SelectField({
  name,
  label,
  hint,
  choices,
  defaultValue,
  blank,
  required,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  choices: readonly Choice[];
  defaultValue?: string | null;
  /** Label of an empty first option (e.g. "None"); omit for no empty option. */
  blank?: string;
  required?: boolean;
}) {
  const id = useId();
  const { value, error } = useField(name, defaultValue);
  return (
    <label className="flex flex-col gap-1.5" htmlFor={id}>
      <span className="text-sm font-semibold">
        {label}
        {required ? <span className="text-muted font-normal"> (required)</span> : null}
      </span>
      <select
        id={id}
        name={name}
        defaultValue={value}
        key={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={`${inputClass} px-3`}
      >
        {blank !== undefined ? <option value="">{blank}</option> : null}
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      <Described id={id} hint={hint} error={error} />
    </label>
  );
}

export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked,
  value = 'on',
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  defaultChecked?: boolean;
  value?: string;
}) {
  const id = useId();
  const state = useContext(FormState);
  const echoed =
    state.error && state.values ? (state.values[name] ?? '').split(',').includes(value) : undefined;
  const checked = echoed ?? defaultChecked ?? false;
  return (
    <label className="flex items-start gap-2.5" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        key={String(checked)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="accent-accent mt-1 size-4"
      />
      <span className="flex flex-col">
        <span className="font-semibold">{label}</span>
        {hint ? (
          <span id={`${id}-hint`} className="text-muted text-sm">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/** A form-level error that belongs to no visible field (e.g. the uploaded file). */
export function FieldError({ name }: { name: string }) {
  const error = useContext(FormState).fieldErrors?.[name];
  return error ? <span className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</span> : null;
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}
