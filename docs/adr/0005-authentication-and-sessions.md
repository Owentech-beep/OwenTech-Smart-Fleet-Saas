# ADR 0005. Authentication and sessions

**Status:** Accepted, 19 Dec 2026 (M1). Replaces the "Better Auth" row of ADR 0001.

## Context

ADR 0001 proposed Better Auth, to be re-checked at M1. Checking it against the rest of the design:

- Every table that names an organisation is under forced row-level security, and the app role cannot bypass it (ADR 0002). An auth library keeps its own tables (users, sessions, members, invitations) and expects to read them freely, including across organisations, before any tenant context exists. Fitting it in means either giving it a role that bypasses RLS, or bending its queries around our context settings. Both weaken the one guarantee the whole product rests on.
- The library names its organisation column `organizationId`; our RLS meta-test keys on `organisation_id`. Renaming through config is possible but fragile across upgrades.
- Drivers will log in with company code, driver code and PIN on shared phones (M4), which no library provides.

## Decision

Build authentication in `src/server/auth` on Node's built-in cryptography, with every table protected by the same transaction-scoped context pattern as tenant data. No third-party code in any security path. The only new runtime dependency is `qrcode-generator` (MIT, no dependencies), which draws the enrolment QR code from a string.

| Part | Choice |
|---|---|
| Passwords | `scrypt` (Node built-in), N=2^15, r=8, p=3 (an OWASP-listed equivalent of N=2^17, p=1, at 32 MiB per hash). Stored as `scrypt$N$r$p$salt$hash`. 12 to 128 characters. Constant-time comparison. Unknown emails still run a hash so timing doesn't reveal which accounts exist. |
| Lockout | 5 failed passwords or authenticator codes in a row lock the account for 15 minutes. The sign-in answer is identical for unknown emails, wrong passwords and locked accounts. A lock caused by wrong codes also ends every session (the password is known); one caused by wrong passwords doesn't, or anyone who knows an email could sign its owner out. Failures and lockouts are audited. |
| Sessions | 256-bit random token in an `HttpOnly; Secure; SameSite=Lax` cookie (`__Host-` prefixed in production); only its SHA-256 hash is stored. 8 hours idle, 7 days absolute. A password change ends the other sessions. Removal from an organisation takes effect on the member's next request, because every request re-reads the membership. Active-session list with "sign out other sessions". Until a session has passed MFA (when the account has it), it can only enter a code or sign out: it can't change the password, list or end sessions, switch company or accept an invitation. |
| MFA | TOTP (RFC 6238, SHA-1, 6 digits, 30 s, ±1 step), secret encrypted with AES-256-GCM under `AUTH_ENCRYPTION_KEY`, codes not reusable within their window, 10 single-use recovery codes stored hashed. Mandatory for Owner and Admin: until enrolled, their session can only reach the enrolment page. Passkeys later. |
| Step-up | Role and member changes, invitations, ownership transfer and (from M10) billing need an MFA check within the last 15 minutes. |
| CSRF | Mutations are Server Actions (Next.js checks Origin against Host) or route handlers that check Origin themselves. |
| Invitations | 256-bit token, hash stored, 7-day expiry, single use, bound to the invited email address. Until an email provider is approved (Q10), the inviter copies the link and sends it themselves. |

### How auth tables stay under RLS

The app connects as `app_rw` for everything. Before any tenant context exists, a request sets a narrower context for one transaction, and policies match only that:

| Table | Policy (USING and WITH CHECK) | Context set by |
|---|---|---|
| `users` (id, email, name only) | own row: `id = app.current_user_id()`; colleagues: members of the current organisation (read only); login: `email = app.current_login_email()` (read only) | session, tenant context, login |
| `user_credentials` (password hash, lockout) | `user_id = app.current_user_id()` | session, or sign-in once the email has matched |
| `user_mfa` | `user_id = app.current_user_id()` | session |
| `sessions` | `token_hash = app.current_session_hash()`, or the user's own (`user_id = app.current_user_id()`, for the sessions list) | session lookup |
| `organisations` | `id = app.current_org_id()`; read-only for organisations the user belongs to (`member_orgs`, for the switcher) | tenant context |
| `memberships` | tenant policy, plus read-only `user_id = app.current_user_id()` (`own_memberships`) | tenant context |
| `roles`, `audit_events` | tenant policy only | tenant context |
| `invitations` | tenant policy, plus a restrictive policy: while `app.invite_hash` is set (someone opening a link), only the invitation with that token hash is visible | tenant context, invitation link |

Secrets are kept out of `users` because colleagues can read that table. Because a tenant context also carries the user ID, the two self policies can show a user's rows from other organisations; data functions therefore always filter memberships by `organisation_id` explicitly as well, and tests check it.

`audit_events` is append-only twice over: the app roles have no UPDATE, DELETE or TRUNCATE grant, and a statement-level trigger refuses those statements from anyone, including the schema owner.

The RLS meta-test treats `organisations` as a tenant table keyed on `id`, and allows exactly two non-tenant policies on tenant tables, each read-only and matched against its exact stored expression: `memberships.own_memberships` and `organisations.member_orgs`. Anything else still fails the build.

Invitation links carry the organisation ID next to the token (`/invite/<org-id>.<token>`). The ID only chooses which tenant to look in; the token hash must match a row there, so a forged ID finds nothing.

## Consequences

- We own security-critical code. It gets unit tests against published vectors (RFC 6238), the isolation suite, a `/review-tenant-security` pass each milestone, and an external review before the first paying customer.
- No email-based password reset until an email provider is approved. Planned in the meantime: an Owner or Admin issues a one-time reset link for a member (audited), and OwenTech support handles locked-out Owners. Neither is built yet (not an M1 acceptance criterion); until then a forgotten password needs OwenTech's help.
- Account lockout can be triggered by anyone who knows an email address (5 wrong passwords). Sessions survive it, so it only delays new sign-ins by 15 minutes. Per-IP rate limiting on sign-in isn't built yet; it belongs in the M12 security hardening.
- Sign-in timing is close but not identical for unknown and known emails (both run one scrypt hash; a known email also records the failure).
- Social login and SSO are out of scope for the MVP.
