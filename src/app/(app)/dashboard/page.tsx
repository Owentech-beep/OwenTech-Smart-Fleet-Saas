// The dashboard for M0 to M2 (blueprint §10.6): only what today's records can answer. Three parts,
// in order: Needs attention, Set up your company, Your records. Every line needs the permission of
// the list it opens; a line the viewer can't open is left out, never shown as 0.
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  dashboardCounts,
  listExpiringDocuments,
  listMembers,
  listPendingInvitations,
  type DashboardCounts,
} from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { formatInteger } from '@/domain/format';
import { AVAILABILITY_LABELS } from '@/domain/master-data';
import { Card, FigureTile, PageHeader } from '../../_components/frame';
import { Icon, type IconName } from '../../_components/icons';
import { StatusMark, TextLink, type StatusKind } from '../../_components/records';
import { focusRing } from '../../_components/styles';

export const metadata: Metadata = { title: 'Dashboard · SmartFleet' };

/** §8.1: an attention pill means someone must act; marked is notable but known; plain is normal. */
type Tier = Extract<
  StatusKind,
  'attention-critical' | 'attention-signal' | 'marked-critical' | 'marked-warning' | 'plain-muted'
>;

interface AttentionLine {
  key: string;
  count: number;
  tier: Tier;
  icon: IconName;
  /** The plate or mark text. */
  state: string;
  /** What is counted. */
  what: string;
  href: string;
}

const SUBJECT_WHAT = {
  vehicle: 'Vehicle documents',
  trailer: 'Trailer documents',
  driver: 'Driver credentials',
} as const;

function attentionLines(
  counts: DashboardCounts,
  expiring: Awaited<ReturnType<typeof listExpiringDocuments>> | null,
  has: (p: string) => boolean,
): AttentionLine[] {
  const lines: AttentionLine[] = [];
  // Expired, then due, documents by subject. The expiring list shows exactly the kinds this viewer
  // may see (driver credentials need drivers.contact.view), so its rows are the right ones to count.
  if (expiring) {
    for (const state of ['expired', 'due'] as const) {
      for (const subject of expiring.included) {
        const count = expiring.rows.filter(
          (r) => !r.isSample && r.subject === subject && r.status.state === state,
        ).length;
        lines.push({
          key: `doc-${state}-${subject}`,
          count,
          tier: state === 'expired' ? 'attention-critical' : 'attention-signal',
          icon: state === 'expired' ? 'octagon-x' : 'triangle-alert',
          state: state === 'expired' ? 'Expired' : `Expiring within ${expiring.warningDays} days`,
          what: SUBJECT_WHAT[subject],
          href: '/fleet/documents',
        });
      }
    }
  }
  // Availability as a person set it: known, not an alarm, so marked rather than attention (§8.3).
  if (counts.availability) {
    for (const kind of ['vehicle', 'trailer'] as const) {
      const a = counts.availability[kind];
      const list = kind === 'vehicle' ? '/fleet/vehicles' : '/fleet/trailers';
      const noun = kind === 'vehicle' ? 'Vehicles' : 'Trailers';
      lines.push(
        {
          key: `oos-${kind}`,
          count: a.outOfService,
          tier: 'marked-critical',
          icon: 'circle-slash',
          state: AVAILABILITY_LABELS.out_of_service,
          what: `${noun}, as set on their records`,
          href: `${list}?availability=out_of_service`,
        },
        {
          key: `maint-${kind}`,
          count: a.inMaintenance,
          tier: 'marked-warning',
          icon: 'wrench',
          state: AVAILABILITY_LABELS.in_maintenance,
          what: `${noun}, as set on their records`,
          href: `${list}?availability=in_maintenance`,
        },
      );
    }
  }
  // Data gaps: plain and last, only for people who can fill them in.
  if (
    counts.vehiclesWithoutOdometer !== undefined &&
    has('fleet.manage') &&
    (has('fleet.view') || has('fleet.costs.view'))
  ) {
    lines.push({
      key: 'gap-odometer',
      count: counts.vehiclesWithoutOdometer,
      tier: 'plain-muted',
      icon: 'circle-empty',
      state: 'No data',
      what: 'Vehicles with no odometer reading',
      href: '/fleet/vehicles',
    });
  }
  if (counts.depotsWithoutPosition !== undefined && has('locations.manage') && has('locations.view')) {
    lines.push({
      key: 'gap-position',
      count: counts.depotsWithoutPosition,
      tier: 'plain-muted',
      icon: 'circle-empty',
      state: 'No data',
      what: 'Depots with no map position',
      href: '/locations?kind=depot',
    });
  }
  return lines.filter((l) => l.count > 0);
}

function NeedsAttention({ lines }: { lines: AttentionLine[] }) {
  if (!lines.length) return <p className="text-muted">Nothing needs attention.</p>;
  return (
    <ul className="divide-rule flex flex-col divide-y">
      {lines.map((l) => (
        <li key={l.key}>
          <Link
            href={l.href}
            className={`group hover:bg-hover rounded-inner flex min-h-12 items-center gap-x-4 px-2 py-2 transition-[background-color] ${focusRing}`}
          >
            <span className="text-figure min-w-10 text-right tabular-nums">{formatInteger(l.count)}</span>
            {/* The pill and the words wrap as one block, so they never run into the chevron. */}
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
              <StatusMark kind={l.tier} icon={l.icon} grounded>
                {l.state}
              </StatusMark>
              <span className="text-ink min-w-0 underline-offset-4 group-hover:underline">{l.what}</span>
            </span>
            <Icon name="chevron-right" className="text-muted size-4 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

interface Step {
  href: string;
  label: string;
  /** Done or not done only where records prove it; undefined shows no state. */
  done?: boolean;
}

function SetUpSteps({ steps }: { steps: Step[] }) {
  return (
    <ul className="divide-rule flex flex-col divide-y">
      {steps.map((s) => (
        <li
          key={s.href + s.label}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
        >
          <TextLink href={s.href}>{s.label}</TextLink>
          {s.done === undefined ? null : s.done ? (
            <span className="text-small text-muted inline-flex items-center gap-1.5">
              <Icon name="check" />
              Done
            </span>
          ) : (
            <span className="text-small text-muted inline-flex items-center gap-1.5">
              <Icon name="circle-empty" />
              Not done yet
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const plural = (n: number, one: string, many: string) => `${formatInteger(n)} ${n === 1 ? one : many}`;

export default async function DashboardPage() {
  const { ctx, state } = await requireTenant('/dashboard');
  const has = (p: string) => state.permissions.includes(p);
  const canDocs = has('fleet.view') || has('drivers.contact.view');
  const [counts, expiring, members, invitations] = await Promise.all([
    dashboardCounts(ctx),
    canDocs ? listExpiringDocuments(ctx) : Promise.resolve(null),
    has('users.view') ? listMembers(ctx) : Promise.resolve(null),
    has('users.view') ? listPendingInvitations(ctx) : Promise.resolve(null),
  ]);
  const r = counts.records;
  const proves = (n: number | undefined) => (n === undefined ? undefined : n > 0);

  const lines = attentionLines(counts, expiring, has);
  // Show the panel only if the viewer can open at least one of the lists it summarises.
  const showAttention =
    canDocs || counts.availability !== undefined || has('fleet.manage') || has('locations.manage');

  const steps: (Step & { show: boolean })[] = [
    {
      href: '/locations',
      label: 'Add your depots and the terminals you use',
      show: has('locations.manage'),
      done: proves(r.depots),
    },
    {
      href: '/fleet/vehicles',
      label: 'Add your trucks and trailers, or import them from a spreadsheet',
      show: has('fleet.manage'),
      done: proves(r.vehicles),
    },
    {
      href: '/drivers',
      label: 'Add your drivers',
      show: has('fleet.manage') && has('drivers.pii.view'),
      done: proves(r.drivers),
    },
    {
      href: '/fleet/documents',
      label: 'See licence discs, roadworthies and PrDPs that expire soon',
      show: canDocs,
    },
    {
      href: '/customers',
      label: 'Add your customers and their sites',
      show: has('customers.manage'),
      done: proves(r.customers),
    },
    {
      // Drivers get their own app in M4; until then only office staff are invited.
      href: '/settings/members',
      label: 'Invite your dispatchers and fleet manager',
      show: has('users.invite'),
      done: members ? members.length > 1 : undefined,
    },
    { href: '/account', label: 'Check your account and signed-in devices', show: true },
  ];
  const waiting = invitations?.filter((i) => !i.expired).length ?? 0;
  const lapsed = invitations?.filter((i) => i.expired).length ?? 0;

  const records = [
    { n: r.vehicles, label: 'Vehicles on record', href: '/fleet/vehicles' },
    { n: r.trailers, label: 'Trailers on record', href: '/fleet/trailers' },
    { n: r.drivers, label: 'Drivers on record', href: '/drivers' },
    { n: r.customers, label: 'Customers on record', href: '/customers' },
    { n: r.locations, label: 'Locations on record', href: '/locations' },
  ].filter((x): x is { n: number; label: string; href: string } => x.n !== undefined);

  return (
    <>
      <PageHeader
        title={`Welcome, ${state.name.split(' ')[0]}`}
        intro="What needs attention today, and how far your company’s set-up has come."
      />
      {showAttention ? (
        <Card title="Needs attention" icon="triangle-alert">
          <NeedsAttention lines={lines} />
        </Card>
      ) : null}
      <Card
        title="Set up your company"
        icon="list"
        intro="Add the things your work runs on. Trips, shipments and the driver app arrive in the next releases."
      >
        <SetUpSteps steps={steps.filter((s) => s.show)} />
        {waiting || lapsed ? (
          <p className="text-small text-muted">
            <TextLink href="/settings/members">
              {waiting ? plural(waiting, 'invitation', 'invitations') + ' waiting to be accepted' : null}
              {waiting && lapsed ? ', ' : null}
              {lapsed ? plural(lapsed, 'invitation', 'invitations') + ' expired' : null}
            </TextLink>
          </p>
        ) : null}
      </Card>
      {records.length ? (
        <Card
          title="Your records"
          icon="dashboard"
          intro="Active records your company has added. Sample rows aren’t counted."
        >
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {records.map((x) => (
              <li key={x.href} className="flex">
                <FigureTile inCard href={x.href} label={x.label} figure={formatInteger(x.n)} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
