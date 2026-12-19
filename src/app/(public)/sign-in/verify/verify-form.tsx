'use client';
import { useActionState } from 'react';
import { verifyMfaAction } from '../../../_actions/auth';
import { Field, Message, SubmitButton } from '../../../_components/form';

export function VerifyForm({ next }: { next: string }) {
  const [state, action] = useActionState(verifyMfaAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Message error={state.error} />
      <Field
        label="Code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        autoFocus
        hint="Lost your phone? Enter one of your recovery codes instead, like K7QF-2MXD."
      />
      <SubmitButton pending="Checking…">Continue</SubmitButton>
    </form>
  );
}
