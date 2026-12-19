// Turns a resolved session into the TenantContext that data functions take.
// This is the only place a TenantContext is built for a signed-in person.
import type { SessionState, TenantContext } from '../data';

/** Null unless the session is fully signed in (MFA done) and has an active organisation. */
export function tenantContextFrom(state: SessionState | null): TenantContext | null {
  if (!state || state.stage !== 'ok' || !state.org) return null;
  return {
    orgId: state.org.id,
    userId: state.userId,
    permissions: new Set(state.permissions),
    mfaVerifiedAt: state.mfaVerifiedAt,
  };
}
