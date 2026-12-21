'use client';
import { useActionState, useState } from 'react';
import { signOutAction, verifyMfaAction } from '../../../_actions/auth';
import { Field, Message, SubmitButton } from '../../../_components/form';
import { quietButton } from '../../../_auth/styles';

/**
 * One input for the code (§12): numeric keypad and one-time-code autofill. A recovery code has
 * letters, which a phone's numeric keypad can't type, so "Use a recovery code" switches the same
 * input to a text keyboard. The server accepts either in the one field.
 */
export function VerifyForm({ next }: { next: string }) {
  const [state, action] = useActionState(verifyMfaAction, {});
  const [recovery, setRecovery] = useState(false);
  return (
    <>
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <Field
          key={recovery ? 'recovery' : 'code'}
          label={recovery ? 'Recovery code' : 'Code'}
          name="code"
          inputMode={recovery ? 'text' : 'numeric'}
          autoComplete={recovery ? 'off' : 'one-time-code'}
          autoCapitalize={recovery ? 'characters' : undefined}
          required
          autoFocus
          hint={
            recovery
              ? 'One of the codes you saved when you set up the app, like K7QF-2MXD. Each works once.'
              : 'The 6-digit code your authenticator app shows for SmartFleet.'
          }
        />
        <SubmitButton pending="Checking…">Continue</SubmitButton>
        <Message error={state.error} />
      </form>
      {/* The two quiet actions sit together as a pair, under the form. */}
      <div className="-mt-2 flex flex-col">
        <button type="button" className={quietButton} onClick={() => setRecovery((r) => !r)}>
          {recovery ? 'Use the code from the app' : 'Lost your phone? Use a recovery code'}
        </button>
        <form action={signOutAction}>
          <button type="submit" className={quietButton}>
            Sign in as someone else
          </button>
        </form>
      </div>
    </>
  );
}
