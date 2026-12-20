'use client';
import { useActionState } from 'react';
import { signUpAction } from '../../_actions/auth';
import { Field, Message, SubmitButton } from '../../_components/form';
import { PasswordField } from '../../_auth/password-field';
import { finePrint } from '../../_auth/styles';

export function SignUpForm() {
  const [state, action] = useActionState(signUpAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Message error={state.error} />
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        required
        maxLength={120}
        defaultValue={state.values?.name}
      />
      <Field
        label="Work email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
      />
      <Field
        label="Company name"
        name="organisationName"
        autoComplete="organization"
        required
        minLength={2}
        maxLength={120}
        defaultValue={state.values?.organisationName}
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="new-password"
        required
        minLength={12}
        maxLength={128}
        hint="At least 12 characters. A short sentence works well."
      />
      <SubmitButton pending="Creating your workspace…">Create workspace</SubmitButton>
      <p className={finePrint}>
        Next you’ll set up an authenticator app. Owners and Admins need one to protect the company’s
        data.
      </p>
    </form>
  );
}
