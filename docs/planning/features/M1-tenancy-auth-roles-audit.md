# M1. Tenancy, authentication, roles and audit: plan

**Status:** Done, 19 Dec 2026 (approved by Owen the same day). Design decision: [ADR 0005](../../adr/0005-authentication-and-sessions.md). See [Outcome](#outcome).

## User stories

- **Owner of a haulage company:** I sign up with my name, email, password and company name, and land in my own empty workspace with a 14-day trial. I set up an authenticator app before I can do anything else.
- **Owner or Admin:** I invite colleagues by email with a role (Admin, Operations manager, Dispatcher, Fleet manager, Driver, Finance). I copy the invitation link and send it to them. I can change someone's role or remove them, and I can't remove the last Owner.
- **Invited colleague:** I open the link, set my name and password (or sign in if I already have an account), and see only what my role allows.
- **Someone working for two companies:** I switch between them; I only ever see the company I've switched to.
- **Owner or Admin:** I see an audit log of sign-ins, invitations, role changes and settings changes, which nobody can edit.
- **Any user:** I see my active sessions and can sign out of the others.

## Acceptance criteria

From Review 03 §5.2 (M1), plus what was missing:

1. **Given** a new signup, **when** the owner creates an organisation, **then** the organisation (timezone `Africa/Johannesburg`, trial ending 14 days later), the Owner membership, the 8 system roles and an audit event exist.
2. **Given** an invitation to `dispatcher@x` as Dispatcher, **when** it is accepted, **then** the user has exactly the Dispatcher permissions. **Given** an expired, revoked or already-used token, or a token for a different email, **then** acceptance fails and nothing changes.
3. **Given** a Driver session, **when** it calls any billing or settings action, **then** it gets 403 and nothing changes.
4. **Given** a user in organisations A and B, **when** they switch to B, **then** every later query is scoped to B only, and A's records return 404.
5. **Given** an Owner, **when** they try to remove or demote the last Owner, **then** it is rejected.
6. **Given** an Owner or Admin without MFA, **when** they sign in, **then** they can reach only MFA enrolment until it's done.
7. **Given** a role change or invitation, **when** the last MFA check was over 15 minutes ago, **then** the user is asked for a fresh code first.
8. **Given** 5 wrong passwords, **then** the account locks for 15 minutes, and the response doesn't reveal whether the email exists.
9. **Given** an audit event, **then** `app_rw` can't update or delete it.
10. **Given** an Admin, **then** they can't grant, change or remove the Owner role (matrix note ²).
11. **Given** a member removed from an organisation, **then** their sessions in it end immediately.

## Data changes (migration `0001_tenancy_auth`)

| Table | Tenant? | Notes |
|---|---|---|
| `organisations` | Root (keyed on `id`) | name, timezone, `trial_ends_at`, `status` (trial for now; billing states arrive in M10), created_at |
| `users` | No (global) | email (unique, lower-cased), name, created_at. Colleagues can read it, so no secrets here. |
| `user_credentials` | No (per user) | password_hash, failed_logins, locked_until, password_changed_at. Only the user's own context. |
| `user_mfa` | No (per user) | encrypted TOTP secret, enabled_at, last_used_step, recovery code hashes |
| `sessions` | No (per user) | token_hash, user_id, active_org_id, created_at, last_seen_at, expires_at, mfa_verified_at, revoked_at, user agent |
| `roles` | Yes | key, name, permissions `text[]`, is_system. 8 system roles seeded per organisation. |
| `memberships` | Yes | user, role, status (active, removed), created_at. Unique (organisation, user). |
| `invitations` | Yes | email, role, token_hash, expires_at, accepted_at, revoked_at, invited_by |
| `audit_events` | Yes, append-only | actor, action, target type and id, details (no secrets), IP, at. `app_rw` has INSERT and SELECT only. |

RLS policies as in ADR 0005, all in the same migration.

## Permissions

The matrix in doc 03 becomes data in `src/server/auth/permissions.ts`: permission strings, and the 8 system roles (Owner, Admin, Operations manager, Dispatcher, Fleet manager, Driver, Finance, Customer viewer) as bundles of them. OwenTech support is not an organisation role (grant-based, M10). A test compares the code with the matrix so they can't drift. Checks use `can(ctx, 'users.invite')`, never role names.

M1 enforces: `org.settings.view/update`, `users.view/invite/manage`, `owner.manage`, `audit.view`, `billing.view` (page stub only). The rest of the strings exist for later milestones.

Customer viewer invitations are blocked until M9 adds the customer link.

## States

Every page handles loading, empty (no members yet, no audit events), errors (message plus what to do), permission denied (403 page that says which permission is missing), and expired session (back to sign-in, then return to the page).

## Out of scope (moved)

- Driver PIN login and shared-phone mode: M4 (with the driver app).
- Email delivery (invitations, password reset): when a provider is approved (Q10). Links are copied by hand until then.
- Custom roles (Professional plan and above): M10, with entitlements.
- OwenTech support access grants: M10 (security milestone).
- Passkeys: after the MVP.

## Risks and open questions

- **We own the auth code** (ADR 0005). Mitigation: published test vectors, isolation tests, review before the first paying customer.
- **For Owen (no decision needed now):** an email provider makes invitations and password reset smoother. Until you approve one, links are shared by hand.

## Test plan

| Layer | Tests |
|---|---|
| Unit | password hashing and verification; TOTP against RFC 6238 vectors and window rules; token generation and hashing; permission matrix matches doc 03; role rules (last Owner, Admin vs Owner) |
| Integration (real Postgres) | signup creates everything in one transaction; login, lockout, unknown email; sessions (idle, absolute expiry, revocation); MFA enrolment and step-up; invitations (accept, expired, reused, wrong email, revoked); org switch; audit is append-only |
| Isolation | meta-test now covers `organisations` and the one allowed self-policy; IDOR: B's member, role, invitation and audit IDs return nothing under A; a removed member's session stops working; the self-membership policy is read-only |
| End to end (Playwright) | sign up, enrol MFA, invite a Dispatcher, accept in a second browser, Dispatcher is refused the members page |

## Work split

Lead agent alone, in order: migration and meta-test → auth primitives → data layer → server actions → pages → end-to-end test.

## Outcome

Built as planned, with these changes (all reflected in ADR 0005):

- Password hash and lockout state moved out of `users` into `user_credentials`, because colleagues can read `users`.
- A second allowed self-policy, `organisations.member_orgs` (read-only, exact expression checked), for the company switcher. A restrictive invitation-link policy on `invitations`.
- The audit log's append-only trigger is statement-level: a row-level trigger never fired when row-level security narrowed a delete to zero rows.
- Two problems found in the lead agent's own security pass, fixed and covered by tests: a session that had passed the password but not the authenticator code could change the password, list or end sessions, switch company and accept invitations (now refused); and a password lockout ended the account's sessions, which would have let anyone who knows an email sign its owner out (now only a code lockout does).
- The pool now handles errors on idle connections (found by the end-to-end run, where a closed connection crashed the server).

**Verification:** `npm run check` (lint, type-check and 102 tests: unit, integration, isolation) and `npm run test:e2e` (Playwright, 2 journeys in Chromium against the production build), both on a real Postgres 18. All 11 acceptance criteria have tests in `tests/integration/auth.test.ts`; IDOR and raw-SQL isolation for every new table in `tests/isolation/auth-tables.test.ts`.

**Not done in M1, and where it went:**

- Owner or Admin issued password-reset links: not built. Until then a forgotten password needs OwenTech's help. Small; can join M2 if Owen wants it sooner.
- Per-IP rate limiting on sign-in, and an external review of the auth code: M12.
- `/review-tenant-security` must be run by Owen (it can't be started by Claude).
