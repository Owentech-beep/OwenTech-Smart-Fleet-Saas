'use client';
import { useActionState } from 'react';
import { signInAction } from '../../_actions/auth';
import { Field, Message, SubmitButton } from '../../_components/form';
import { PasswordField } from '../../_auth/password-field';
import { finePrint } from '../../_auth/styles';

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        required
        defaultValue={state.values?.email}
      />
      <PasswordField label="Password" name="password" autoComplete="current-password" required />
      <SubmitButton pending="Signing in…">Sign in</SubmitButton>
      {/* One generic message for a wrong email or password, so it never says which accounts exist. */}
      <Message error={state.error} />
      <p className={finePrint}>
        Forgotten your password? Ask an Owner or Admin in your company. Password reset by email arrives when
        email sending is switched on.
      </p>
    </form>
  );
}
