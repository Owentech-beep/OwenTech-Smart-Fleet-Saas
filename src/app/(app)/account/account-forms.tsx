'use client';
import { useActionState } from 'react';
import { changePasswordAction, signOutOthersAction } from '../../_actions/auth';
import { Field, Message, SubmitButton } from '../../_components/form';

export function PasswordForm({ email }: { email: string }) {
  const [state, action] = useActionState(changePasswordAction, {});
  return (
    <form action={action} className="flex max-w-form flex-col items-start gap-4 [&>div]:w-full">
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <Field
        label="Current password"
        name="current"
        type="password"
        autoComplete="current-password"
        required
      />
      <Field
        label="New password"
        name="next"
        type="password"
        autoComplete="new-password"
        required
        minLength={12}
        maxLength={128}
        hint="At least 12 characters."
      />
      <Field label="New password again" name="confirm" type="password" autoComplete="new-password" required />
      <SubmitButton pending="Changing…">Change password</SubmitButton>
      <Message error={state.error} notice={state.notice} />
    </form>
  );
}

export function SignOutOthersButton() {
  const [state, action] = useActionState(signOutOthersAction, {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <SubmitButton pending="Signing out…" variant="secondary">
        Sign out all other devices
      </SubmitButton>
      <Message error={state.error} notice={state.notice} />
    </form>
  );
}
