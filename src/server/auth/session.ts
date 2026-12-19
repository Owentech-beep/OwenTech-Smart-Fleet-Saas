// Session cookie handling for pages and server actions (ADR 0005).
import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { readSession, type RequestMeta, type SessionState, type TenantContext } from '../data';
import { tenantContextFrom } from './context';

const PRODUCTION = process.env.NODE_ENV === 'production';
/** `__Host-` binds the cookie to this exact host over HTTPS with path /. Browsers allow Secure on localhost. */
export const SESSION_COOKIE = PRODUCTION ? '__Host-sf_session' : 'sf_session';
const MAX_AGE_S = 7 * 24 * 60 * 60;

export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_S,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function sessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** IP and user agent for the audit log. The forwarded IP is trusted only behind our own proxy. */
export async function requestMeta(): Promise<RequestMeta> {
  const h = await headers();
  const forwarded = PRODUCTION ? h.get('x-forwarded-for')?.split(',')[0]?.trim() : null;
  return { ip: forwarded || null, userAgent: h.get('user-agent') };
}

export interface Auth {
  token: string;
  state: SessionState;
}

/** The signed-in session for this request, read once per render. */
export const getAuth = cache(async (): Promise<Auth | null> => {
  const token = await sessionToken();
  if (!token) return null;
  const state = await readSession(token);
  return state ? { token, state } : null;
});

/** Only same-site relative paths, so `?next=` can't send anyone to another site. */
export function safeNext(next: unknown, fallback = '/dashboard'): string {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return fallback;
  }
  return next;
}

/** The page being rendered, from src/proxy.ts. */
async function currentPath(): Promise<string | undefined> {
  return (await headers()).get('x-sf-path') ?? undefined;
}

function signInUrl(next?: string): string {
  return next ? `/sign-in?next=${encodeURIComponent(safeNext(next))}` : '/sign-in';
}

/** Signed in, any stage. Sends unknown visitors to sign-in. */
export async function requireSession(nextPath?: string): Promise<Auth> {
  const next = nextPath ?? (await currentPath());
  const auth = await getAuth();
  if (!auth) redirect(signInUrl(next));
  return auth;
}

/** Signed in with MFA done (or not required). Sends half-signed-in sessions to the step they owe. */
export async function requireSignedIn(nextPath?: string): Promise<Auth> {
  const next = nextPath ?? (await currentPath());
  const auth = await requireSession(next);
  if (auth.state.stage === 'mfa_code')
    redirect(`/sign-in/verify${next ? `?next=${encodeURIComponent(safeNext(next))}` : ''}`);
  if (auth.state.stage === 'mfa_setup') redirect('/account/mfa');
  return auth;
}

/** Fully signed in with an active organisation. Returns the context data functions take. */
export async function requireTenant(next?: string): Promise<Auth & { ctx: TenantContext }> {
  const auth = await requireSignedIn(next);
  const ctx = tenantContextFrom(auth.state);
  if (!ctx) redirect('/select-organisation');
  return { ...auth, ctx };
}

/**
 * For server actions: the tenant context read fresh from the database (not the per-render cache),
 * so a step-up code verified earlier in the same action counts.
 */
export async function tenantForAction(): Promise<(Auth & { ctx: TenantContext }) | null> {
  const token = await sessionToken();
  if (!token) return null;
  const state = await readSession(token);
  const ctx = tenantContextFrom(state);
  return state && ctx ? { token, state, ctx } : null;
}
