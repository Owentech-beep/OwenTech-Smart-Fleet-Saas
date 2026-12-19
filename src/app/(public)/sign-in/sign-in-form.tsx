'use client';
import { useActionState } from 'react';
import { signInAction } from '../../_actions/auth';
import { Field, Message, SubmitButton } from '../../_components/form';

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Message error={state.error} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        required
        defaultValue={state.values?.email}
      />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton pending="Signing in…">Sign in</SubmitButton>
      <p className="text-muted text-xs leading-relaxed">
        Forgotten your password? Ask an Owner or Admin in your company. Password reset by email arrives when
        email sending is switched on.
      </p>
    </form>
  );
}
