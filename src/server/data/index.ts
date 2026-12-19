// The data layer's public interface. Code outside src/server/data imports from here only.
// Tenant data is reached through functions that take a TenantContext and call withTenant;
// withTenant itself and transaction handles stay inside this folder.
export { configureDatabase, closeDatabase } from './db';
export type { TenantContext } from './tenant';
export { can, STEP_UP_WINDOW_MS } from './tenant';
export { checkDatabase } from './health';
export type { RequestMeta } from './internal';
export {
  SIGN_IN_FAILED,
  beginMfaEnrolment,
  changePassword,
  confirmMfaEnrolment,
  listMySessions,
  readSession,
  signIn,
  signOut,
  signOutOtherSessions,
  signUp,
  switchOrganisation,
  verifyMfa,
  type MfaCheckResult,
  type OrgSummary,
  type SessionListItem,
  type SessionStage,
  type SessionState,
  type SignInResult,
  type SignUpInput,
} from './auth';
export {
  acceptInvitationAsSignedInUser,
  acceptInvitationWithNewAccount,
  changeMemberRole,
  createInvitation,
  getOrganisation,
  listAssignableRoles,
  listAuditEvents,
  listMembers,
  listPendingInvitations,
  readInvitation,
  removeMember,
  revokeInvitation,
  updateOrganisation,
  type AuditEntry,
  type InvitationStatus,
  type InvitationView,
  type Member,
  type OrganisationSettings,
  type PendingInvitation,
  type RoleOption,
} from './members';
