'use client';
import { useActionState } from 'react';
import { acceptAsSignedInUserAction, acceptWithNewAccountAction } from '../../../_actions/auth';
import { Field, Message, SubmitButton } from '../../../_components/form';
import { PasswordField } from '../../../_auth/password-field';

export function AcceptNewAccountForm({ link, email }: { link: string; email: string }) {
  const [state, action] = useActionState(acceptWithNewAccountAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="link" value={link} />
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        required
        maxLength={120}
        defaultValue={state.values?.name}
      />
      <PasswordField
        label="Choose a password"
        name="password"
        autoComplete="new-password"
        required
        minLength={12}
        maxLength={128}
        hint="At least 12 characters. A short sentence works well."
      />
      <SubmitButton pending="Joining…">Join company</SubmitButton>
      <Message error={state.error} />
    </form>
  );
}

export function AcceptAsUserForm({ link }: { link: string }) {
  const [state, action] = useActionState(acceptAsSignedInUserAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="link" value={link} />
      <SubmitButton pending="Joining…">Join company</SubmitButton>
      <Message error={state.error} />
    </form>
  );
}
