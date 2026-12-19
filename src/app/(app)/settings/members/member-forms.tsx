'use client';
import { useActionState, useState } from 'react';
import {
  changeRoleAction,
  inviteAction,
  removeMemberAction,
  revokeInvitationAction,
} from '../../../_actions/organisation';
import { Field, Message, Select, StepUpField, SubmitButton } from '../../../_components/form';

type RoleChoice = { id: string; name: string; unavailable: string | null };

export function InviteForm({ roles }: { roles: RoleChoice[] }) {
  const [state, action] = useActionState(inviteAction, {});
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
      {state.link ? (
        <div className="border-line flex flex-col gap-3 rounded-xl border p-4" role="status">
          <p className="leading-relaxed">
            Send this link to <strong>{state.invitedEmail}</strong>. Anyone with it can join as that person,
            so send it only to them.
          </p>
          <code className="bg-canvas block rounded-lg p-2.5 font-mono text-sm break-all select-all">
            {fullLink}
          </code>
          <button
            type="button"
            className="border-line bg-panel hover:border-ink w-fit rounded-xl border px-4 py-2 text-sm font-bold"
            onClick={async () => {
              await navigator.clipboard.writeText(fullLink);
              setCopied(true);
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      ) : null}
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
          value={roleId}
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
  const [confirming, setConfirming] = useState(false);
  const [roleId, setRoleId] = useState(member.roleId);
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="font-semibold">
            {member.name}
            {member.isYou ? <span className="text-muted font-normal"> (you)</span> : null}
          </span>
          <span className="text-muted text-sm break-all">{member.email}</span>
          <span className="text-muted text-sm">Joined {member.joined}</span>
        </div>
        {canManage ? (
          <form action={changeRole} className="flex items-end gap-2">
            <input type="hidden" name="membershipId" value={member.membershipId} />
            <Select label="Role" name="roleId" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {roles.map((r) => (
                <option key={r.id} value={r.id} disabled={Boolean(r.unavailable) && r.id !== member.roleId}>
                  {r.name}
                </option>
              ))}
            </Select>
            <SubmitButton pending="Saving…" tone="quiet">
              Change
            </SubmitButton>
            {roleState.stepUp ? (
              <div className="w-56">
                <StepUpField show />
              </div>
            ) : null}
          </form>
        ) : (
          <span className="bg-canvas rounded-lg px-2.5 py-1 text-sm font-semibold">{member.roleName}</span>
        )}
      </div>
      <Message error={roleState.error} notice={roleState.notice} />
      {canManage && !member.isYou ? (
        confirming || removeState.stepUp || removeState.error ? (
          <form action={remove} className="flex flex-col gap-3 rounded-xl border border-red-700/30 p-3">
            <input type="hidden" name="membershipId" value={member.membershipId} />
            <p className="text-sm leading-relaxed">
              Remove {member.name}? They lose access to this company immediately, on every device. Their past
              actions stay in the audit log.
            </p>
            <StepUpField show={removeState.stepUp} />
            <Message error={removeState.error} />
            <div className="flex gap-2">
              <SubmitButton pending="Removing…" tone="danger">
                Remove {member.name.split(' ')[0]}
              </SubmitButton>
              <button
                type="button"
                className="text-sm underline underline-offset-4"
                onClick={() => setConfirming(false)}
              >
                Keep
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="w-fit text-sm text-red-700 underline underline-offset-4 dark:text-red-300"
            onClick={() => setConfirming(true)}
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
      <SubmitButton pending="Withdrawing…" tone="quiet">
        {expired ? 'Clear' : 'Withdraw'}
      </SubmitButton>
      <Message error={state.error} />
    </form>
  );
}
