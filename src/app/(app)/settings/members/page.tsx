import type { Metadata } from 'next';
import { listAssignableRoles, listMembers, listPendingInvitations } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDateTime } from '../../../_components/format';
import { StatusMark } from '../../../_components/records';
import { InviteForm, MemberRow, RevokeInvitationButton } from './member-forms';

export const metadata: Metadata = { title: 'Members · SmartFleet' };

export default async function MembersPage() {
  const { ctx, state } = await requireTenant('/settings/members');
  if (!state.permissions.includes('users.view'))
    return <Forbidden permission="users.view" what="the members list" />;
  const tz = state.org!.timezone;
  const [members, invitations, roles] = await Promise.all([
    listMembers(ctx),
    listPendingInvitations(ctx),
    listAssignableRoles(ctx),
  ]);
  const canInvite = state.permissions.includes('users.invite');
  const canManage = state.permissions.includes('users.manage');

  return (
    <>
      <PageHeader
        title="Members"
        intro="Everyone who can sign in to your company, and what their role lets them do."
      />

      {canInvite ? (
        <Panel
          title="Invite someone"
          intro="You'll get a link to send them yourself, by WhatsApp or email. It works once, for that email address, for 7 days."
        >
          <InviteForm roles={roles.map((r) => ({ id: r.id, name: r.name, unavailable: r.unavailable }))} />
        </Panel>
      ) : null}

      <Panel title={`People (${members.length})`} headingId="people-heading">
        <ul className="divide-rule flex flex-col divide-y">
          {members.map((m) => (
            <MemberRow
              key={m.membershipId}
              member={{
                membershipId: m.membershipId,
                name: m.name,
                email: m.email,
                roleId: m.roleId,
                roleName: m.roleName,
                isYou: m.isYou,
                joined: formatDateTime(m.joinedAt, tz),
              }}
              roles={roles.map((r) => ({ id: r.id, name: r.name, unavailable: r.unavailable }))}
              canManage={canManage}
            />
          ))}
        </ul>
      </Panel>

      <Panel title="Waiting to join">
        {invitations.length === 0 ? (
          <p className="text-muted">No open invitations.</p>
        ) : (
          <ul className="divide-rule flex flex-col divide-y">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="font-semibold break-all">{i.email}</span>
                  <span className="text-muted text-small">
                    {i.roleName}. Invited by {i.invitedByName ?? 'a former member'}.
                    {i.expired ? null : <> Link works until {formatDateTime(i.expiresAt, tz)}.</>}
                  </span>
                  {i.expired ? (
                    <StatusMark kind="marked-critical" icon="octagon-x">
                      Expired
                    </StatusMark>
                  ) : null}
                </div>
                {canInvite ? <RevokeInvitationButton invitationId={i.id} expired={i.expired} /> : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
