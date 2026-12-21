'use client';
import { useActionState } from 'react';
import { updateOrganisationAction } from '../../../_actions/organisation';
import { Field, Message, Select, SubmitButton } from '../../../_components/form';
import { Icon } from '../../../_components/icons';

export function OrganisationForm({
  name,
  timezone,
  zones,
  canEdit,
}: {
  name: string;
  timezone: string;
  zones: string[];
  canEdit: boolean;
}) {
  const [state, action] = useActionState(updateOrganisationAction, {});
  return (
    <form action={action} className="flex max-w-form flex-col items-start gap-4">
      <fieldset disabled={!canEdit} className="flex w-full flex-col gap-4">
        <Field
          label="Company name"
          name="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={state.values?.name ?? name}
        />
        <Select label="Time zone" name="timezone" defaultValue={state.values?.timezone ?? timezone}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll('_', ' ')}
            </option>
          ))}
        </Select>
        <p className="text-muted text-small">
          Times in SmartFleet are shown in this zone. They&apos;re stored in UTC.
        </p>
      </fieldset>
      <Message error={state.error} notice={state.notice} />
      {canEdit ? (
        <SubmitButton pending="Saving…">Save</SubmitButton>
      ) : (
        <p className="text-muted text-small flex items-center gap-1.5">
          <Icon name="lock" className="size-4 shrink-0" />
          Only an Owner or Admin can change these.
        </p>
      )}
    </form>
  );
}
