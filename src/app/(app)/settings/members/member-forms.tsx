'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import {
  changeRoleAction,
  inviteAction,
  removeMemberAction,
  revokeInvitationAction,
} from '../../../_actions/organisation';
import { Field, Message, Select, StepUpField, SubmitButton } from '../../../_components/form';
import { Icon } from '../../../_components/icons';
import { useAnswerCount, useReturnFocusOnRemoval } from '../../../_components/hooks';
import { StatusMark } from '../../../_components/records';
import { buttonClass, focusRing } from '../../../_components/styles';

/** The People panel's h2: focus goes here when a removed member's row goes. */
export const PEOPLE_HEADING_ID = 'people-heading';

type RoleChoice = { id: string; name: string; unavailable: string | null };

export function InviteForm({ roles }: { roles: RoleChoice[] }) {
  const [state, action] = useActionState(inviteAction, {});
  const answers = useAnswerCount(state);
  const [copied, setCopied] = useState(false);
  // Controlled, because React resets a form after its action runs (and a step-up resubmits it).
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState(roles.find((r) => r.name === 'Dispatcher')?.id ?? '');
  // A new link was made: clear the address so the next invitation starts fresh (React's
  // "adjust state while rendering" pattern, not an effect).
  const [seenLink, setSeenLink] = useState<string | undefined>(undefined);
  if (state.link !== seenLink) {
    setSeenLink(state.link);
    if (state.link) {
      setEmail('');
      setCopied(false);
    }
  }
  const fullLink = state.link
    ? `${typeof window === 'undefined' ? '' : window.location.origin}${state.link}`
    : '';
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <Field
          label="Email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Select
          label="Role"
          name="roleId"
          // Uncontrolled, remounted after each answer: see useAnswerCount.
          key={answers}
          defaultValue={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          required
        >
          {roles.map((r) => (
            <option key={r.id} value={r.id} disabled={Boolean(r.unavailable)}>
              {r.name}
              {r.unavailable ? ' (not available yet)' : ''}
            </option>
          ))}
        </Select>
        <SubmitButton pending="Creating link…">Create invitation</SubmitButton>
        <div className="flex flex-col gap-3 sm:col-span-3">
          <StepUpField show={state.stepUp} />
          <Message error={state.error} />
        </div>
      </form>
      {/* The new link appears under the form, so it never pushes the button just pressed. */}
      {state.link ? (
        <div className="bg-band flex flex-col items-start gap-3 rounded-tile p-4" role="status">
          <p className="max-w-read">
            Send this link to <strong className="font-semibold break-all">{state.invitedEmail}</strong>.
            Anyone with it can join as that person, so send it only to them.
          </p>
          <code className="bg-surface text-ink text-body tabular-nums block w-full rounded-inner px-3 py-2 break-all select-all">
            {fullLink}
          </code>
          <button
            type="button"
            className={buttonClass('secondary')}
            onClick={async () => {
              await navigator.clipboard.writeText(fullLink);
              setCopied(true);
            }}
          >
            <Icon name={copied ? 'check' : 'copy'} />
            {/* Both labels share one cell, so the button keeps the wider one's width. */}
            <span className="grid">
              <span className={`col-start-1 row-start-1 ${copied ? 'invisible' : ''}`}>Copy link</span>
              <span className={`col-start-1 row-start-1 ${copied ? '' : 'invisible'}`}>Copied</span>
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function MemberRow({
  member,
  roles,
  canManage,
}: {
  member: {
    membershipId: string;
    name: string;
    email: string;
    roleId: string;
    roleName: string;
    isYou: boolean;
    joined: string;
  };
  roles: RoleChoice[];
  canManage: boolean;
}) {
  const [roleState, changeRole] = useActionState(changeRoleAction, {});
  const [removeState, remove] = useActionState(removeMemberAction, {});
  const roleAnswers = useAnswerCount(roleState);
  const [confirming, setConfirming] = useState(false);
  // "Keep" dismisses the step even when an error or a step-up request reopened it; a newer answer
  // from the server shows it again.
  const [dismissed, setDismissed] = useState<typeof removeState | null>(null);
  const shown = confirming || (Boolean(removeState.stepUp || removeState.error) && removeState !== dismissed);
  const keepFocus = useReturnFocusOnRemoval(PEOPLE_HEADING_ID);
  // Opening or closing the removal step moves focus with it, so keyboard users aren't left on a
  // button that just disappeared. Not on first render.
  const toggled = useRef(false);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  const entryRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!toggled.current) return;
    (shown ? confirmRef : entryRef).current?.focus();
  }, [shown]);
  const toggle = (next: boolean) => {
    toggled.current = true;
    setConfirming(next);
    if (!next) setDismissed(removeState);
  };
  return (
    <li className="flex flex-col gap-3 py-4" {...keepFocus}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="font-semibold">
            {member.name}
            {member.isYou ? <span className="text-muted font-normal"> (you)</span> : null}
          </span>
          <span className="text-muted text-small break-all">{member.email}</span>
          <span className="text-muted text-small">Joined {member.joined}</span>
        </div>
        {canManage ? (
          <form action={changeRole} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="membershipId" value={member.membershipId} />
            <Select
              label="Role"
              name="roleId"
              // Uncontrolled, remounted after each answer and when the role changes: see useAnswerCount.
              key={`${member.roleId}-${roleAnswers}`}
              defaultValue={member.roleId}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id} disabled={Boolean(r.unavailable) && r.id !== member.roleId}>
                  {r.name}
                </option>
              ))}
            </Select>
            <SubmitButton pending="Saving…" variant="secondary">
              Change
            </SubmitButton>
            {roleState.stepUp ? (
              <div className="w-56">
                <StepUpField show />
              </div>
            ) : null}
          </form>
        ) : (
          <StatusMark kind="plain" icon="user">
            {member.roleName}
          </StatusMark>
        )}
      </div>
      <Message error={roleState.error} notice={roleState.notice} />
      {canManage && !member.isYou ? (
        shown ? (
          <form
            action={remove}
            className="border-critical-edge flex max-w-form flex-col gap-3 rounded-tile border p-3"
          >
            <input type="hidden" name="membershipId" value={member.membershipId} />
            <p ref={confirmRef} tabIndex={-1} className={`text-small max-w-read rounded-xs ${focusRing}`}>
              Remove {member.name}? They lose access to this company immediately, on every device. Their past
              actions stay in the audit log.
            </p>
            <StepUpField show={removeState.stepUp} />
            <div className="flex flex-wrap items-center gap-2">
              <SubmitButton pending="Removing…" variant="danger">
                Remove {member.name.split(' ')[0]}
              </SubmitButton>
              <button type="button" className={buttonClass('quiet')} onClick={() => toggle(false)}>
                Keep
              </button>
            </div>
            <Message error={removeState.error} />
          </form>
        ) : (
          <button
            ref={entryRef}
            type="button"
            className={buttonClass('danger')}
            onClick={() => toggle(true)}
            aria-label={`Remove ${member.name} from company`}
          >
            Remove from company
          </button>
        )
      ) : null}
      <Message notice={removeState.notice} />
    </li>
  );
}

export function RevokeInvitationButton({
  invitationId,
  expired,
}: {
  invitationId: string;
  expired: boolean;
}) {
  const [state, action] = useActionState(revokeInvitationAction, {});
  return (
    <form action={action} className="flex flex-col items-end gap-2">
      <input type="hidden" name="invitationId" value={invitationId} />
      <SubmitButton pending="Withdrawing…" variant="secondary">
        {expired ? 'Clear' : 'Withdraw'}
      </SubmitButton>
      <Message error={state.error} />
    </form>
  );
}
