// Helpers for tests that drive the real data layer as the web app would (connected as app_rw).
import crypto from 'node:crypto';
import { tenantContextFrom } from '@/server/auth/context';
import { base32Decode, hotp, totpStep } from '@/server/auth/totp';
import {
  beginMfaEnrolment,
  confirmMfaEnrolment,
  createInvitation,
  acceptInvitationWithNewAccount,
  listAssignableRoles,
  readSession,
  signUp,
  verifyMfa,
  type TenantContext,
} from '@/server/data';
import { clock } from '@/server/data/internal';

export const PASSWORD = 'a decent passphrase';

export function uniqueEmail(label: string): string {
  return `${label}-${crypto.randomBytes(5).toString('hex')}@example.test`;
}

/**
 * Tests run on a clock that moves forward 30 seconds whenever a code is generated, so each code
 * falls in a new time step and replay protection never trips. `advance` moves it further.
 */
let skewMs = 0;
clock.now = () => new Date(Date.now() + skewMs);
export function advance(ms: number): void {
  skewMs += ms;
}

export function codeFor(secret: string): string {
  advance(30_000);
  return hotp(base32Decode(secret), totpStep(clock.now().getTime()));
}

export async function context(token: string): Promise<TenantContext> {
  const ctx = tenantContextFrom(await readSession(token));
  if (!ctx) throw new Error('Session is not fully signed in.');
  return ctx;
}

export interface TestOwner {
  token: string;
  orgId: string;
  email: string;
  secret: string;
  ctx: () => Promise<TenantContext>;
}

/** Sign up an Owner and enrol MFA, as the onboarding flow requires. */
export async function newOwner(org = 'Test Haulage'): Promise<TestOwner> {
  const email = uniqueEmail('owner');
  const { token, orgId } = await signUp({
    name: 'Olwethu Owner',
    email,
    password: PASSWORD,
    organisationName: org,
  });
  const { secret } = await beginMfaEnrolment(token);
  await confirmMfaEnrolment(token, codeFor(secret));
  return { token, orgId, email, secret, ctx: () => context(token) };
}

export async function roleId(ctx: TenantContext, key: string): Promise<string> {
  const r = (await listAssignableRoles(ctx)).find((x) => x.key === key);
  if (!r) throw new Error(`No role ${key}`);
  return r.id;
}

export function linkFrom(path: string): string {
  return path.replace('/invite/', '');
}

/** Invite and accept a new member with the given role. Returns their session token. */
export async function addMember(
  owner: TestOwner,
  key: string,
  label = key,
): Promise<{ token: string; email: string }> {
  const ctx = await owner.ctx();
  const email = uniqueEmail(label);
  const inv = await createInvitation(ctx, { email, roleId: await roleId(ctx, key) });
  const { token } = await acceptInvitationWithNewAccount(linkFrom(inv.path), {
    name: `Test ${label}`,
    password: PASSWORD,
  });
  return { token, email };
}

/** Enrol MFA for a member who needs it (Admins) and return their secret. */
export async function enrol(token: string): Promise<string> {
  const { secret } = await beginMfaEnrolment(token);
  await confirmMfaEnrolment(token, codeFor(secret));
  return secret;
}

export async function stepUp(token: string, secret: string): Promise<void> {
  const r = await verifyMfa(token, codeFor(secret));
  if (!r.ok) throw new Error(r.message);
}
