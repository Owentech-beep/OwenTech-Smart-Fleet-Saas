'use client';
// A password field with a "Show" toggle (blueprint §12). The toggle is a real button with
// aria-pressed, named "Show" only, so it never competes with the field's own label. Field metrics
// and the focus ring come from the shared styles.
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { buttonClass, controlHeight, hintClass, inputClass, labelClass } from '../_components/styles';

export function PasswordField({
  label,
  name,
  hint,
  id,
  ...input
}: { label: string; name: string; hint?: ReactNode } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'name'
>) {
  const auto = useId();
  const inputId = id ?? auto;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={labelClass}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          name={name}
          type={shown ? 'text' : 'password'}
          aria-describedby={hintId}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className={`${inputClass} ${controlHeight} min-w-0 flex-1`}
          {...input}
        />
        <button
          type="button"
          aria-pressed={shown}
          aria-controls={inputId}
          onClick={() => setShown((s) => !s)}
          // Pressed shows as the band ground with a strong edge, not by the label alone.
          className={`${buttonClass('secondary')} aria-pressed:bg-band aria-pressed:border-ink shrink-0`}
        >
          Show
        </button>
      </div>
      {hint ? (
        <span id={hintId} className={hintClass}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
