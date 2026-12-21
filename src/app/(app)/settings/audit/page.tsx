import type { Metadata } from 'next';
import { listAuditEvents, type AuditEntry } from '@/server/data';
import { SYSTEM_ROLES } from '@/server/auth/permissions';
import { requireTenant } from '@/server/auth/session';
import { Forbidden, PageHeader } from '../../../_components/frame';
import { formatDateTime } from '../../../_components/format';
import { ButtonLink, DataTable, EmptyState } from '../../../_components/records';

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
      return describeMasterData(e) ?? e.action;
  }
}

const RECORD: Record<string, string> = {
  location: 'place',
  customer: 'customer',
  subcontractor: 'subcontractor',
  vehicle: 'vehicle',
  trailer: 'trailer',
  driver: 'driver',
  document_type: 'document type',
};
const VERB: Record<string, string> = {
  created: 'Added',
  updated: 'Changed',
  archived: 'Archived',
  restored: 'Restored',
};

/** Master data (M2): "Added vehicle ND 123-456", "Changed driver D014 (phone, notes)". */
function describeMasterData(e: AuditEntry): string | null {
  const d = e.details as Record<string, unknown>;
  const [record, verb] = e.action.split('.');
  const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
  const changed = Array.isArray(d.changed) && d.changed.length ? ` (${d.changed.join(', ')})` : '';
  const reason = d.reason ? `: ${str(d.reason)}` : '';
  if (record && verb && RECORD[record] && VERB[verb]) {
    const label = str(d.name) || str(d.registration) || str(d.driverCode);
    return `${VERB[verb]} ${RECORD[record]}${label ? ` ${label}` : ''}${changed}${reason}`;
  }
  switch (e.action) {
    case 'location.starter_terminals_added':
      return `Added ${str(d.added)} starter container terminals`;
    case 'odometer.rolled_back':
      return `Recorded a lower odometer reading (${str(d.readingKm)} km)${reason}`;
    case 'odometer.corrected':
      return `Corrected an odometer reading to ${str(d.readingKm)} km`;
    case 'document.added':
      return `Added ${str(d.type)} to a ${e.targetType ?? 'record'}`;
    case 'document.updated':
      return `Corrected a ${e.targetType ?? ''} document${changed}`;
    case 'document.renewed':
      return `Recorded a renewed ${str(d.type)}`;
    case 'document.archived':
      return `Archived a ${e.targetType ?? ''} document${reason}`;
    case 'document.restored':
      return `Restored a ${e.targetType ?? ''} document`;
    case 'document.file_attached':
      return `Attached a scan to a ${e.targetType ?? ''} document`;
    case 'document.file_replaced':
      return `Replaced a ${e.targetType ?? ''} document scan`;
    case 'document.file_viewed':
      return 'Downloaded a driver document scan';
    case 'organisation.expiry_warning_days_changed':
      return `Changed the expiry warning from ${str(d.before)} to ${str(d.after)} days`;
    case 'import.vehicles':
    case 'import.trailers':
    case 'import.drivers':
      return `Imported ${str(d.imported)} ${e.action.slice(7)} from ${str(d.fileName)}${d.skipped ? ` (${str(d.skipped)} rows skipped)` : ''}`;
    default:
      return null;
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
        intro="Sign-ins, invitations, role changes, settings and record changes in your company. Nobody can edit or delete these records, including OwenTech."
      />
      {events.length === 0 ? (
        <EmptyState>{before ? 'No older events.' : 'Nothing recorded yet.'}</EmptyState>
      ) : (
        <DataTable
          caption="Audit events, newest first"
          rows={events}
          rowKey={(e) => e.id}
          columns={[
            {
              header: 'When',
              cell: (e) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(e.at, tz)}</span>,
            },
            { header: 'Who', cell: (e) => e.actorName ?? 'System' },
            { header: 'What', cell: (e) => describe(e) },
          ]}
        />
      )}
      {before || (last && events.length === PAGE) ? (
        <nav aria-label="Audit log pages" className="flex flex-wrap gap-3">
          {before ? (
            <ButtonLink href="/settings/audit" variant="secondary">
              Newest
            </ButtonLink>
          ) : null}
          {last && events.length === PAGE ? (
            <ButtonLink
              href={`/settings/audit?before=${encodeURIComponent(last.at.toISOString())}`}
              variant="secondary"
            >
              Older
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
