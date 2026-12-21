'use client';
// A form bound to a server action, whose fields show their own error and keep what was typed
// after a failed submit (blueprint §9.2). Errors are checked on submit, not while typing.
import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  type ChangeEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import type { ActionState } from '../_actions/state';
import { Message, SelectControl, SubmitButton } from './form';
import { Icon } from './icons';
import {
  checkClass,
  controlHeight,
  errorTextClass,
  focusRing,
  hintClass,
  inputClass,
  labelClass,
  toneToVariant,
  type ButtonVariant,
  type LegacyTone,
} from './styles';

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** The action's last answer, and a prefix that makes field ids unique to this form. */
const FormState = createContext<ActionState & { formId?: string; serial?: number }>({});

/** A field's id: stable per form and name, so the error summary can link to it. */
function fieldId(formId: string | undefined, name: string, fallback: string): string {
  return formId ? `${formId}f-${name}` : fallback;
}

export function ActionForm({
  action,
  submit,
  pending,
  tone,
  variant,
  errorSummary = false,
  className = 'flex flex-col gap-4',
  children,
  footer,
}: {
  action: Action;
  submit: string;
  pending: string;
  /** Older name for the button variant ("quiet" there means secondary). */
  tone?: LegacyTone;
  variant?: ButtonVariant;
  /** Set on forms with more than four fields (§9.2): a linked list of problems at the top. */
  errorSummary?: boolean;
  className?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  // `serial` counts the action's answers, so fields can remount after each one (see SelectField).
  const [state, formAction] = useActionState<ActionState & { serial?: number }, FormData>(
    async (prev, fd) => ({
      ...(await action(prev, fd)),
      serial: (prev.serial ?? 0) + 1,
    }),
    {},
  );
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const fieldErrors = Object.entries(state.fieldErrors ?? {});
  const showSummary = errorSummary && fieldErrors.length > 0;

  // After a failed submit, take the user to the problem: the summary on long forms, otherwise the
  // first invalid field. Focus moves instantly (§11).
  useEffect(() => {
    if (!state.fieldErrors || Object.keys(state.fieldErrors).length === 0) return;
    if (summaryRef.current) summaryRef.current.focus();
    else formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  const goTo = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    // A field inside a closed disclosure (e.g. "Map position") can't take focus: open it first.
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    el.focus();
  };

  return (
    <FormState.Provider value={{ ...state, formId }}>
      <form ref={formRef} action={formAction} className={className} noValidate>
        {showSummary ? (
          <div
            ref={summaryRef}
            tabIndex={-1}
            aria-labelledby={`${formId}summary`}
            className="bg-critical-subtle text-critical-text font-text rounded-tile flex flex-col gap-1.5 px-4 py-3 outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <p id={`${formId}summary`} className="text-ui flex items-center gap-2">
              <Icon name="octagon-x" />
              {fieldErrors.length === 1
                ? 'There is 1 problem to fix'
                : `There are ${fieldErrors.length} problems to fix`}
            </p>
            <ul className="text-small flex flex-col gap-1 pl-6">
              {fieldErrors.map(([name, message]) => {
                const id = fieldId(formId, name, name);
                return (
                  <li key={name}>
                    <a
                      href={`#${id}`}
                      onClick={(e) => goTo(e, id)}
                      className={`rounded-xs underline underline-offset-4 ${focusRing}`}
                    >
                      {message}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        {children}
        {/* The result lands beside the button that asked for it, never above the form: a message
            that arrives a second after the click must not push the fields or the button the pointer
            is on. Beside the button where it fits, so the row keeps its height; below it otherwise. */}
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending} variant={variant ?? toneToVariant(tone)}>
            {submit}
          </SubmitButton>
          {footer}
          <div className="min-w-0 flex-1 basis-60 empty:hidden">
            {/* With field errors, focus goes to the summary or the first invalid field, which reads
                its own error; the form-level message then stays silent so nothing is announced twice. */}
            <Message
              error={showSummary ? undefined : state.error}
              notice={state.notice}
              announce={fieldErrors.length === 0}
            />
          </div>
        </div>
        {state.warnings?.length ? (
          <ul
            role="status"
            className="bg-warning-subtle text-warning-ink font-text text-small rounded-tile flex flex-col gap-1 px-3 py-2"
          >
            {state.warnings.map((w) => (
              <li key={w} className="flex items-start gap-2">
                <Icon name="triangle-alert" className="mt-0.5 size-4 shrink-0" />
                <span>Check: {w}</span>
              </li>
            ))}
          </ul>
        ) : null}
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
    formId: state.formId,
  };
}

function Described({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
  return (
    <>
      {hint ? (
        <span id={`${id}-hint`} className={hintClass}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className={errorTextClass}>
          <Icon name="octagon-x" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </span>
      ) : null}
    </>
  );
}

function describedBy(id: string, hint?: ReactNode, error?: string) {
  return [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
}

/**
 * The label text. "(optional)" when `optional` is set (§9.2: no asterisks). Until every page marks its
 * optional fields (slice 2), required fields keep their "(required)" suffix.
 */
function LabelText({ label, required, optional }: { label: string; required?: boolean; optional?: boolean }) {
  return (
    <span className={labelClass}>
      {label}
      {optional ? <span className="text-muted font-normal"> (optional)</span> : null}
      {required && !optional ? <span className="text-muted font-normal"> (required)</span> : null}
    </span>
  );
}

export function TextField({
  name,
  label,
  hint,
  defaultValue,
  required,
  optional,
  ident,
  ...input
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  defaultValue?: string | number | null;
  /** Says "(optional)" in the label. */
  optional?: boolean;
  /** Registration, fleet number or container number: typed in the identifier style (§9.2, §9.9). */
  ident?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'defaultValue' | 'name'>) {
  const auto = useId();
  const { value, error, formId } = useField(name, defaultValue);
  const id = fieldId(formId, name, auto);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id}>
        <LabelText label={label} required={required} optional={optional} />
      </label>
      <input
        id={id}
        name={name}
        defaultValue={value}
        key={value}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={`${inputClass} ${controlHeight} ${ident ? 'font-ident text-ident' : ''}`}
        {...input}
      />
      <Described id={id} hint={hint} error={error} />
    </div>
  );
}

export function TextArea({
  name,
  label,
  hint,
  defaultValue,
  rows = 3,
  optional,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  defaultValue?: string | null;
  rows?: number;
  optional?: boolean;
}) {
  const auto = useId();
  const { value, error, formId } = useField(name, defaultValue);
  const id = fieldId(formId, name, auto);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id}>
        <LabelText label={label} optional={optional} />
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={value}
        key={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={`${inputClass} py-1.5`}
      />
      <Described id={id} hint={hint} error={error} />
    </div>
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
  optional,
  value: controlled,
  onValueChange,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  choices: readonly Choice[];
  defaultValue?: string | null;
  /** Label of an empty first option (e.g. "None"); omit for no empty option. */
  blank?: string;
  required?: boolean;
  optional?: boolean;
  /**
   * For a select that shows or hides other fields: the parent holds the value. It keeps what was
   * chosen after a failed submit, because the parent's state outlives the action's answer.
   */
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  const auto = useId();
  const { value, error, formId } = useField(name, defaultValue);
  const { serial } = useContext(FormState);
  const id = fieldId(formId, name, auto);
  // Never a controlled select: React resets the form after each action, which would leave a
  // controlled select showing one choice and submitting another. With a parent value, the select
  // reports changes and remounts after every answer showing the parent's value (kept on a failed
  // submit); otherwise it remounts when the action echoes a different value back.
  const binding =
    controlled !== undefined
      ? {
          defaultValue: controlled,
          onChange: (e: ChangeEvent<HTMLSelectElement>) => onValueChange?.(e.target.value),
        }
      : { defaultValue: value };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id}>
        <LabelText label={label} required={required} optional={optional} />
      </label>
      <SelectControl
        id={id}
        name={name}
        key={controlled !== undefined ? `answer-${serial ?? 0}` : value}
        {...binding}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
      >
        {blank !== undefined ? <option value="">{blank}</option> : null}
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </SelectControl>
      <Described id={id} hint={hint} error={error} />
    </div>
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
  const error = state.fieldErrors?.[name];
  const echoed =
    state.error && state.values ? (state.values[name] ?? '').split(',').includes(value) : undefined;
  const checked = echoed ?? defaultChecked ?? false;
  return (
    // The label is the hit area, at least 36 px tall (§9.2).
    <label className="flex min-h-10 items-start gap-2.5 py-2" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        key={String(checked)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={`${checkClass} mt-px`}
      />
      <span className="flex flex-col gap-0.5">
        <span className={labelClass}>{label}</span>
        <Described id={id} hint={hint} error={error} />
      </span>
    </label>
  );
}

/** A form-level error that belongs to no visible field (e.g. the uploaded file). */
export function FieldError({ name }: { name: string }) {
  const error = useContext(FormState).fieldErrors?.[name];
  return error ? (
    <span className={errorTextClass}>
      <Icon name="octagon-x" className="mt-0.5 size-4 shrink-0" />
      <span>{error}</span>
    </span>
  ) : null;
}

/** Two columns from 640 px (§6: 20 px between fields in two-column forms). */
export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">{children}</div>;
}
