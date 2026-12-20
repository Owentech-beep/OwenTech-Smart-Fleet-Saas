'use server';
// Sign-up, sign-in, MFA, sessions and invitation acceptance. Next.js checks each server action's
// Origin against the host, which is the CSRF protection (ADR 0005).
import qrcode from 'qrcode-generator';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  acceptInvitationAsSignedInUser,
  acceptInvitationWithNewAccount,
  beginMfaEnrolment,
  changePassword,
  confirmMfaEnrolment,
  signIn,
  signOut,
  signOutOtherSessions,
  signUp,
  switchOrganisation,
  verifyMfa,
} from '@/server/data';
import {
  clearSessionCookie,
  requestMeta,
  safeNext,
  sessionToken,
  setSessionCookie,
} from '@/server/auth/session';
import { SESSION_ENDED, failure, field, type ActionState } from './state';

export async function signUpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = {
    name: field(fd, 'name'),
    email: field(fd, 'email'),
    organisationName: field(fd, 'organisationName'),
  };
  try {
    const { token } = await signUp({ ...values, password: field(fd, 'password') }, await requestMeta());
    await setSessionCookie(token);
  } catch (e) {
    return failure(e, values);
  }
  redirect('/account/mfa');
}

export async function signInAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = field(fd, 'email');
  const next = safeNext(field(fd, 'next'));
  const result = await signIn(email, field(fd, 'password'), await requestMeta());
  if (!result.ok) return { error: result.message, values: { email } };
  await setSessionCookie(result.token);
  // Pages send half-signed-in sessions on to the MFA step they owe.
  redirect(next);
}

export async function verifyMfaAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const token = await sessionToken();
  if (!token) return { error: SESSION_ENDED };
  const result = await verifyMfa(token, field(fd, 'code'), await requestMeta());
  if (!result.ok) return { error: result.message };
  redirect(safeNext(field(fd, 'next')));
}

export interface EnrolmentState extends ActionState {
  secret?: string;
  qrSvg?: string;
  recoveryCodes?: string[];
}

export async function beginMfaAction(): Promise<EnrolmentState> {
  const token = await sessionToken();
  if (!token) return { error: SESSION_ENDED };
  try {
    const { secret, uri } = await beginMfaEnrolment(token);
    const qr = qrcode(0, 'M');
    qr.addData(uri);
    qr.make();
    return { secret, qrSvg: qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true }) };
  } catch (e) {
    return failure(e);
  }
}

export async function confirmMfaAction(prev: EnrolmentState, fd: FormData): Promise<EnrolmentState> {
  const token = await sessionToken();
  if (!token) return { error: SESSION_ENDED };
  try {
    const recoveryCodes = await confirmMfaEnrolment(token, field(fd, 'code'), await requestMeta());
    return { recoveryCodes };
  } catch (e) {
    return { ...prev, ...failure(e) };
  }
}

/** Sign out, then go to sign-in, or to the form's local `next` path (an invitation link, say). */
export async function signOutAction(fd?: FormData): Promise<void> {
  const token = await sessionToken();
  if (token) await signOut(token);
  await clearSessionCookie();
  redirect(safeNext(fd ? field(fd, 'next') : undefined, '/sign-in'));
}

export async function signOutOthersAction(): Promise<ActionState> {
  const token = await sessionToken();
  if (!token) return { error: SESSION_ENDED };
  const n = await signOutOtherSessions(token);
  revalidatePath('/account');
  return { notice: n === 1 ? 'Signed out 1 other session.' : `Signed out ${n} other sessions.` };
}

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const token = await sessionToken();
  if (!token) return { error: SESSION_ENDED };
  if (field(fd, 'next') !== field(fd, 'confirm')) return { error: 'The new passwords don’t match.' };
  try {
    await changePassword(token, field(fd, 'current'), field(fd, 'next'), await requestMeta());
  } catch (e) {
    return failure(e);
  }
  revalidatePath('/account');
  return { notice: 'Password changed. Your other sessions were signed out.' };
}

export async function switchOrganisationAction(fd: FormData): Promise<void> {
  const token = await sessionToken();
  if (!token) redirect('/sign-in');
  await switchOrganisation(token, field(fd, 'orgId'), await requestMeta());
  redirect('/dashboard');
}

export async function acceptWithNewAccountAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = { name: field(fd, 'name') };
  try {
    const { token } = await acceptInvitationWithNewAccount(
      field(fd, 'link'),
      { name: values.name, password: field(fd, 'password') },
      await requestMeta(),
    );
    await setSessionCookie(token);
  } catch (e) {
    return failure(e, values);
  }
  redirect('/dashboard');
}

export async function acceptAsSignedInUserAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const token = await sessionToken();
  if (!token) return { error: SESSION_ENDED };
  try {
    await acceptInvitationAsSignedInUser(token, field(fd, 'link'), await requestMeta());
  } catch (e) {
    return failure(e);
  }
  redirect('/dashboard');
}
