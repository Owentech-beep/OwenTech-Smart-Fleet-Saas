import type { Metadata } from 'next';
import Link from 'next/link';
import { listAuditEvents, type AuditEntry } from '@/server/data';
import { SYSTEM_ROLES } from '@/server/auth/permissions';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { formatDateTime } from '../../../_components/format';

export const metadata: Metadata = { title: 'Audit log · SmartFleet' };

const PAGE = 50;

const roleName = (key: unknown) => SYSTEM_ROLES.find((r) => r.key === key)?.name ?? String(key ?? '');

/** Plain-language description of each recorded action. Unknown actions show their code. */
function describe(e: AuditEntry): string {
  const d = e.details as Record<string, unknown>;
  const who = e.targetName ?? 'a member';
  switch (e.action) {
    case 'organisation.created':
      return `Created the company ${String(d.name ?? '')}`;
    case 'organisation.updated':
      return 'Changed company settings';
    case 'auth.signed_in':
      return 'Signed in';
    case 'auth.switched_in':
      return 'Switched into this company';
    case 'auth.sign_in_failed':
      return 'Entered a wrong password';
    case 'auth.sign_in_while_locked':
      return 'Tried to sign in while locked out';
    case 'auth.mfa_failed':
      return 'Entered a wrong authenticator code';
    case 'auth.locked':
      return 'Account locked for 15 minutes after 5 failed attempts';
    case 'auth.mfa_enabled':
      return 'Set up an authenticator app';
    case 'auth.recovery_code_used':
      return `Used a recovery code (${String(d.remaining ?? '?')} left)`;
    case 'auth.password_changed':
      return 'Changed their password';
    case 'invitation.created':
      return `Invited ${String(d.email ?? '')} as ${roleName(d.role)}`;
    case 'invitation.revoked':
      return `Withdrew the invitation for ${String(d.email ?? '')}`;
    case 'invitation.accepted':
      return `Joined as ${String(d.role ?? '')}`;
    case 'member.role_changed':
      return `Changed ${who}’s role from ${roleName(d.from)} to ${roleName(d.to)}`;
    case 'member.removed':
      return `Removed ${who}`;
    default:
      return e.action;
  }
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const { ctx, state } = await requireTenant('/settings/audit');
  if (!state.permissions.includes('audit.view'))
    return <Forbidden permission="audit.view" what="the audit log" />;
  const raw = (await searchParams).before;
  const before = raw && !Number.isNaN(Date.parse(raw)) ? new Date(raw) : undefined;
  const events = await listAuditEvents(ctx, { before, limit: PAGE });
  const tz = state.org!.timezone;
  const last = events.at(-1);

  return (
    <>
      <PageHeader
        title="Audit log"
        intro="Sign-ins, invitations, role changes and settings changes in your company. Nobody can edit or delete these records, including OwenTech."
      />
      <Panel>
        {events.length === 0 ? (
          <p className="text-muted">{before ? 'No older events.' : 'Nothing recorded yet.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">Audit events, newest first</caption>
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    When
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Who
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    What
                  </th>
                </tr>
              </thead>
              <tbody className="divide-line divide-y">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap tabular-nums">{formatDateTime(e.at, tz)}</td>
                    <td className="py-2.5 pr-4">{e.actorName ?? 'System'}</td>
                    <td className="py-2.5">{describe(e)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex gap-4 text-sm font-semibold">
          {before ? (
            <Link href="/settings/audit" className="underline underline-offset-4">
              Newest
            </Link>
          ) : null}
          {last && events.length === PAGE ? (
            <Link
              href={`/settings/audit?before=${encodeURIComponent(last.at.toISOString())}`}
              className="underline underline-offset-4"
            >
              Older
            </Link>
          ) : null}
        </div>
      </Panel>
    </>
  );
}
