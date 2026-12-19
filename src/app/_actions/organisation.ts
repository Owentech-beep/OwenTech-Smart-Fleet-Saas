'use server';
// Organisation settings, members and invitations. Permission checks happen in the data layer;
// these actions only carry the session's context and turn errors into form messages.
import { revalidatePath } from 'next/cache';
import {
  changeMemberRole,
  createInvitation,
  removeMember,
  revokeInvitation,
  updateOrganisation,
  verifyMfa,
  type TenantContext,
} from '@/server/data';
import { requestMeta, sessionToken, tenantForAction } from '@/server/auth/session';
import { SESSION_ENDED, failure, field, type ActionState } from './state';

/**
 * Run a sensitive action. If the form carried a step-up code, check it first; if the action then
 * still needs one, the form is told to ask for it.
 */
async function sensitive(
  fd: FormData,
  fn: (ctx: TenantContext) => Promise<ActionState>,
): Promise<ActionState> {
  const code = field(fd, 'stepUpCode').trim();
  if (code) {
    const token = await sessionToken();
    if (!token) return { error: SESSION_ENDED };
    const r = await verifyMfa(token, code, await requestMeta());
    if (!r.ok) return { error: r.message, stepUp: true };
  }
  const t = await tenantForAction();
  if (!t) return { error: SESSION_ENDED };
  try {
    return await fn(t.ctx);
  } catch (e) {
    return failure(e);
  }
}

export interface InviteState extends ActionState {
  link?: string;
  invitedEmail?: string;
  expiresAt?: string;
}

export async function inviteAction(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const values = { email: field(fd, 'email'), roleId: field(fd, 'roleId') };
  let created: InviteState = {};
  const result = await sensitive(fd, async (ctx) => {
    const inv = await createInvitation(ctx, values, await requestMeta());
    created = {
      link: inv.path,
      invitedEmail: values.email.trim().toLowerCase(),
      expiresAt: inv.expiresAt.toISOString(),
    };
    return {};
  });
  revalidatePath('/settings/members');
  return result.error ? { ...result, values } : created;
}

export async function revokeInvitationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const t = await tenantForAction();
  if (!t) return { error: SESSION_ENDED };
  try {
    await revokeInvitation(t.ctx, field(fd, 'invitationId'), await requestMeta());
  } catch (e) {
    return failure(e);
  }
  revalidatePath('/settings/members');
  return { notice: 'Invitation withdrawn. The link no longer works.' };
}

export async function changeRoleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const result = await sensitive(fd, async (ctx) => {
    await changeMemberRole(ctx, field(fd, 'membershipId'), field(fd, 'roleId'), await requestMeta());
    return { notice: 'Role changed.' };
  });
  revalidatePath('/settings/members');
  return result;
}

export async function removeMemberAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const result = await sensitive(fd, async (ctx) => {
    await removeMember(ctx, field(fd, 'membershipId'), await requestMeta());
    return { notice: 'Removed. They lost access straight away.' };
  });
  revalidatePath('/settings/members');
  return result;
}

export async function updateOrganisationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = { name: field(fd, 'name'), timezone: field(fd, 'timezone') };
  const t = await tenantForAction();
  if (!t) return { error: SESSION_ENDED };
  try {
    await updateOrganisation(t.ctx, values, await requestMeta());
  } catch (e) {
    return failure(e, values);
  }
  revalidatePath('/', 'layout');
  return { notice: 'Saved.', values };
}
