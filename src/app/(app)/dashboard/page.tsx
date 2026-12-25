// The dashboard (blueprint §10.6, §18.2): only what recorded data can answer, in this order: what
// needs someone now (figure tiles and the hero, "Next to act on"), readiness, where things are,
// what changed, and getting set up. Every slot holds a recorded fact or an honest No data or Sample
// state. Every figure needs the permission of the list it opens; a slot the viewer can't open is
// left out and the grid reflows, never shown as 0. Sample rows are never counted.
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  dashboardCounts,
  listExpiringDocuments,
  listLocations,
  listMembers,
  listPendingInvitations,
  nextToAct,
  recentlyUpdated,
  type DashboardAsset,
  type DashboardCounts,
  type NextToAct,
  type NextToActItem,
  type RecentRecord,
} from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { expiryLabel } from '@/domain/dates';
import { formatInteger } from '@/domain/format';
import {
  AVAILABILITY_LABELS,
  LOCATION_KIND_LABELS,
  TRAILER_TYPE_LABELS,
  VEHICLE_KIND_LABELS,
  type Availability,
  type TrailerType,
  type VehicleKind,
} from '@/domain/master-data';
import { EmptyStage, RecordDrawing } from '../../_components/drawings/stage';
import { drawnUnit, unitNoun } from '../../_components/drawings/units';
import { formatDate, formatDateTime } from '../../_components/format';
import { Card, FigureTile, IconChip, PageHeader } from '../../_components/frame';
import { Icon, type IconName } from '../../_components/icons';
import { PinList, SchematicMap, type MapPin } from '../../_components/map/schematic-map';
import {
  AvailabilityBadge,
  ButtonLink,
  ProvenanceMark,
  SampleBanner,
  SampleMark,
  StatusMark,
  TextLink,
} from '../../_components/records';
import { cardClass, cardPadding, focusRing } from '../../_components/styles';
import {
  Bento,
  CentrePair,
  CentreZone,
  LeftZone,
  ORDER,
  RECENT_EXTRA,
  RECENT_GRID,
  RightZone,
  TileGrid,
} from '../../_components/bento';
import { HeroSelection, HeroStepper, RecentItem, type HeroSlide } from './hero';

export const metadata: Metadata = { title: 'Dashboard · SmartFleet' };

const plural = (n: number, one: string, many: string) => `${formatInteger(n)} ${n === 1 ? one : many}`;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const LIST: Record<'vehicle' | 'trailer', string> = {
  vehicle: '/fleet/vehicles',
  trailer: '/fleet/trailers',
};

function typeLabel(a: Pick<DashboardAsset, 'kind' | 'type'>): string {
  return a.kind === 'vehicle'
    ? (VEHICLE_KIND_LABELS[a.type as VehicleKind] ?? a.type)
    : (TRAILER_TYPE_LABELS[a.type as TrailerType] ?? a.type);
}

/** "Monday, 21 Dec 2026" in the company's time zone. */
function todayLine(timeZone: string, now = new Date()): string {
  const weekday = new Intl.DateTimeFormat('en-ZA', { timeZone, weekday: 'long' }).format(now);
  const where = timeZone === 'Africa/Johannesburg' ? 'South African time' : timeZone.replace(/_/g, ' ');
  return `${weekday}, ${formatDate(now, timeZone)} · times in ${where}`;
}

// ---------------------------------------------------------------- The hero (§9.12, §18.2)

function heroSlide(
  a: DashboardAsset,
  issue: NextToActItem | null,
  has: (p: string) => boolean,
  timeZone: string,
): HeroSlide {
  const unit = drawnUnit(a.kind, a.type, a.axles);
  const facts = [
    a.fleetNumber ? `Fleet no. ${a.fleetNumber}` : null,
    typeLabel(a),
    // Axles need fleet.view: without it the fact is left out, not called "not recorded".
    !has('fleet.view')
      ? null
      : a.kind === 'trailer' && a.axles !== null
        ? plural(a.axles, 'axle', 'axles')
        : 'Axles not recorded',
  ].filter((f): f is string => f !== null);
  const detail = `${LIST[a.kind]}/${a.id}`;
  const actions: HeroSlide['actions'] = [];
  if (has('fleet.view')) actions.push({ href: detail, label: `Open ${a.kind}` });
  let worded: HeroSlide['issue'] = null;
  if (issue) {
    const i = issue.issue;
    const notes: string[] = [];
    if (i.kind === 'document') {
      worded = {
        tier: i.status.state === 'expired' ? 'attention-critical' : 'attention-signal',
        icon: i.status.state === 'expired' ? 'octagon-x' : 'triangle-alert',
        text: `${i.typeName} ${lowerFirst(expiryLabel(i.status))}`,
        notes,
      };
      if (i.status.state === 'expired' && i.blocksDispatchWhenExpired)
        notes.push('Will block dispatch once trips are switched on');
      if (has('fleet.manage')) actions.push({ href: `${detail}#documents-heading`, label: 'Record renewal' });
    } else {
      const out = i.availability === 'out_of_service';
      worded = {
        tier: out ? 'marked-critical' : 'marked-warning',
        icon: out ? 'circle-slash' : 'wrench',
        text: i.since
          ? `${AVAILABILITY_LABELS[i.availability]} since ${formatDate(i.since, timeZone)}`
          : AVAILABILITY_LABELS[i.availability],
        notes,
      };
      if (i.reason) notes.push(i.reason);
    }
    if (issue.otherIssues > 0) notes.push(`and ${plural(issue.otherIssues, 'other issue', 'other issues')}`);
  }
  return {
    id: a.id,
    kind: a.kind,
    registration: a.registration,
    isSample: a.isSample,
    units: [unit],
    drawingLabel: `Side view drawing: ${unitNoun(unit)} ${a.registration}`,
    facts,
    availability: a.availability,
    issue: worded,
    caption: issue ? undefined : 'Last updated',
    actions,
  };
}

function Hero({ next, has, timeZone }: { next: NextToAct; has: (p: string) => boolean; timeZone: string }) {
  if (next.items.length)
    return (
      <HeroStepper
        title="Next to act on"
        slides={next.items.map((item) => heroSlide(item, item, has, timeZone))}
      />
    );
  if (next.lastUpdated)
    return (
      <HeroStepper
        title="Next to act on"
        note="Nothing needs attention."
        slides={[heroSlide(next.lastUpdated, null, has, timeZone)]}
      />
    );
  // No vehicles or trailers: the dashed empty stage (§9.10).
  return (
    <section
      aria-labelledby="hero-title"
      className={`${cardClass} ${cardPadding} flex min-w-0 flex-col gap-4`}
    >
      <header className="flex items-start gap-3">
        <IconChip icon="truck" />
        <h2 id="hero-title" className="text-card-title pt-1.5">
          Next to act on
        </h2>
      </header>
      <EmptyStage>
        <p className="max-w-read">
          No vehicles or trailers recorded yet. Your trucks appear here, drawn from their type.
        </p>
        {has('fleet.manage') ? (
          <ButtonLink href="/fleet/vehicles/new">Add your first vehicle</ButtonLink>
        ) : null}
      </EmptyStage>
    </section>
  );
}

// ---------------------------------------------------------------- Figure tiles (§9.11)

type Expiring = Awaited<ReturnType<typeof listExpiringDocuments>>;

function Pills({ children }: { children: ReactNode }) {
  return <span className="flex flex-wrap items-center gap-1.5">{children}</span>;
}

function Tiles({
  counts,
  expiring,
  has,
}: {
  counts: DashboardCounts;
  expiring: Expiring | null;
  has: (p: string) => boolean;
}) {
  const tiles: ReactNode[] = [];
  const r = counts.records;
  const samples = counts.samples ?? {};
  const sampleNote = (n: number | undefined) => (n ? ` · ${formatInteger(n)} sample` : '');

  if (expiring) {
    const real = expiring.rows.filter((d) => !d.isSample);
    const expired = real.filter((d) => d.status.state === 'expired').length;
    const due = real.length - expired;
    const sampleRows = expiring.rows.length - real.length;
    tiles.push(
      <FigureTile
        key="docs"
        icon="file-clock"
        label="Documents due"
        figure={formatInteger(real.length)}
        href="/fleet/documents"
        sub={
          real.length ? (
            <Pills>
              {expired ? (
                <StatusMark kind="attention-critical" icon="octagon-x">
                  {formatInteger(expired)} expired
                </StatusMark>
              ) : null}
              {due ? (
                <StatusMark kind="attention-signal" icon="triangle-alert">
                  {formatInteger(due)} due
                </StatusMark>
              ) : null}
            </Pills>
          ) : (
            `Nothing due in ${expiring.warningDays} days${sampleNote(sampleRows)}`
          )
        }
      />,
    );
  }

  if (counts.availability) {
    const v = counts.availability.vehicle;
    const t = counts.availability.trailer;
    const maint = v.inMaintenance + t.inMaintenance;
    const out = v.outOfService + t.outOfService;
    const vDown = v.inMaintenance + v.outOfService;
    const tDown = t.inMaintenance + t.outOfService;
    // It counts vehicles and trailers, which are two lists: the tile itself isn't one link; each
    // kind opens its own exactly-filtered list. The readiness card splits it by state.
    tiles.push(
      <FigureTile
        key="down"
        icon="wrench"
        label="Not operational"
        figure={formatInteger(maint + out)}
        sub={
          maint + out ? (
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {vDown ? (
                <TextLink href="/fleet/vehicles?availability=not_operational">
                  {plural(vDown, 'vehicle', 'vehicles')}
                </TextLink>
              ) : null}
              {tDown ? (
                <TextLink href="/fleet/trailers?availability=not_operational">
                  {plural(tDown, 'trailer', 'trailers')}
                </TextLink>
              ) : null}
            </span>
          ) : (
            'Everything is operational'
          )
        }
      />,
    );
  }

  if (r.vehicles !== undefined) {
    const none = r.vehicles === 0;
    tiles.push(
      <FigureTile
        key="vehicles"
        icon="truck"
        label="Vehicles"
        figure={formatInteger(r.vehicles)}
        href={none && has('fleet.manage') ? '/fleet/vehicles/new' : '/fleet/vehicles'}
        sub={
          none && has('fleet.manage')
            ? `Add your first vehicle${sampleNote(samples.vehicles)}`
            : `and ${plural(r.trailers ?? 0, 'trailer', 'trailers')}${sampleNote((samples.vehicles ?? 0) + (samples.trailers ?? 0))}`
        }
      />,
    );
  }

  if (r.drivers !== undefined) {
    const none = r.drivers === 0;
    const canAdd = has('fleet.manage') && has('drivers.pii.view');
    const credentials = expiring?.included.includes('driver')
      ? expiring.rows.filter((d) => !d.isSample && d.subject === 'driver').length
      : undefined;
    tiles.push(
      <FigureTile
        key="drivers"
        icon="user"
        label="Drivers"
        figure={formatInteger(r.drivers)}
        href={none && canAdd ? '/drivers/new' : '/drivers'}
        sub={
          none && canAdd
            ? `Add your first driver${sampleNote(samples.drivers)}`
            : credentials !== undefined
              ? `${plural(credentials, 'credential', 'credentials')} due${sampleNote(samples.drivers)}`
              : sampleNote(samples.drivers).replace(/^ · /, '') || undefined
        }
      />,
    );
  }

  if (!tiles.length) return null;
  return (
    <TileGrid label="Figures">
      {tiles.map((t, i) => (
        <li key={i} className="flex min-w-0">
          {t}
        </li>
      ))}
    </TileGrid>
  );
}

// ---------------------------------------------------------------- Fleet readiness (§18.2)

const READINESS: { value: Availability; icon: IconName; fill: string; chip: string }[] = [
  { value: 'available', icon: 'check', fill: 'bg-ink', chip: 'bg-ink text-surface' },
  { value: 'in_maintenance', icon: 'wrench', fill: 'bg-signal', chip: 'bg-signal text-on-signal' },
  {
    value: 'out_of_service',
    icon: 'circle-slash',
    fill: 'bg-critical',
    chip: 'bg-critical text-on-critical',
  },
];

function Readiness({ counts, has }: { counts: DashboardCounts; has: (p: string) => boolean }) {
  const a = counts.availability!;
  const groups = (['vehicle', 'trailer'] as const).map((kind) => {
    const total = (kind === 'vehicle' ? counts.records.vehicles : counts.records.trailers) ?? 0;
    const c = a[kind];
    const n: Record<Availability, number> = {
      available: total - c.inMaintenance - c.outOfService,
      in_maintenance: c.inMaintenance,
      out_of_service: c.outOfService,
    };
    return { kind, total, n };
  });
  const empty = groups.every((g) => g.total === 0);
  return (
    <Card
      title="Fleet readiness"
      icon="circle-check"
      intro="Availability as your team set it. Sample records aren’t counted."
      className={ORDER.readiness}
    >
      {empty ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted">No vehicles recorded yet.</p>
          {has('fleet.manage') ? <TextLink href="/fleet/vehicles/new">Add a vehicle</TextLink> : null}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <section key={g.kind} aria-labelledby={`ready-${g.kind}`} className="flex flex-col gap-2">
              <h3 id={`ready-${g.kind}`} className="flex items-baseline justify-between gap-2">
                <span className="text-label text-muted">
                  {g.kind === 'vehicle' ? 'Vehicles' : 'Trailers'}
                </span>
                <span className="text-figure tabular-nums">{formatInteger(g.total)}</span>
              </h3>
              {/* Decorative: every count is printed below it. */}
              <div aria-hidden="true" className="bg-track flex h-3 gap-0.5 overflow-hidden rounded-full">
                {READINESS.filter(({ value }) => g.n[value] > 0).map(({ value, fill }) => (
                  <span key={value} className={`${fill} min-w-1.5`} style={{ flex: `${g.n[value]} 1 0` }} />
                ))}
              </div>
              <ul className="flex flex-col">
                {READINESS.map(({ value, icon, chip }) => (
                  <li key={value}>
                    <Link
                      href={`${LIST[g.kind]}?availability=${value}`}
                      className={`group hover:bg-band rounded-inner -mx-2 flex min-h-10 items-center gap-2.5 px-2 transition-colors ${focusRing}`}
                    >
                      <span
                        className={`flex size-6 shrink-0 items-center justify-center rounded-full ${g.n[value] ? chip : 'bg-band text-muted'}`}
                      >
                        <Icon name={icon} className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 underline-offset-4 group-hover:underline">
                        {AVAILABILITY_LABELS[value]}
                      </span>
                      <span className="text-ink font-medium tabular-nums">{formatInteger(g.n[value])}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- Locations on the map (§9.15)

type LocationRows = Awaited<ReturnType<typeof listLocations>>;

function LocationsMap({ rows, has }: { rows: LocationRows; has: (p: string) => boolean }) {
  const pins: MapPin[] = rows
    .filter((l) => l.latitude !== null && l.longitude !== null)
    .map((l) => ({
      id: l.id,
      name: l.name,
      kind: l.kind,
      city: l.city,
      latitude: Number(l.latitude),
      longitude: Number(l.longitude),
      href: `/locations/${l.id}`,
      isSample: l.isSample,
    }));
  const real = rows.filter((l) => !l.isSample);
  const placed = real.filter((l) => l.latitude !== null).length;
  const without = real.length - placed;
  const manage = has('locations.manage');
  const VISIBLE = 4;
  return (
    <Card
      title="Locations on the map"
      icon="map-pin"
      className={ORDER.map}
      actions={pins.length ? <ProvenanceMark kind="manual" detail="Positions typed in" /> : undefined}
    >
      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted">No locations recorded yet.</p>
          {manage ? <TextLink href="/locations/new">Add your depot</TextLink> : null}
        </div>
      ) : (
        <>
          <SchematicMap pins={pins} />
          <div className="flex flex-col gap-2">
            {pins.length ? (
              <p className="text-small text-muted">
                {formatInteger(placed)} with a position ·{' '}
                {without ? (
                  <Link
                    href="/locations?position=without"
                    className={`text-ink rounded-xs underline underline-offset-4 ${focusRing}`}
                  >
                    {formatInteger(without)} without
                  </Link>
                ) : (
                  '0 without'
                )}
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <StatusMark kind="plain-muted" icon="circle-empty">
                  No location has a map position yet.
                </StatusMark>
                {manage ? <TextLink href="/locations?position=without">Add position</TextLink> : null}
              </div>
            )}
            <p className="text-small text-muted flex items-center gap-1.5">
              <Icon name="circle-empty" />
              No vehicle positions recorded.
            </p>
          </div>
          {pins.length ? (
            <>
              <h3 className="sr-only">Locations with a position</h3>
              <PinList pins={pins.slice(0, VISIBLE)} />
              {pins.length > VISIBLE ? (
                <p className="text-small">
                  <TextLink href="/locations?position=with">
                    All {formatInteger(pins.length)} with a position
                  </TextLink>
                </p>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- Set up your company (§18.2)

interface Step {
  href: string;
  label: string;
  done: boolean;
}

function StepRow({ step }: { step: Step }) {
  return (
    <li>
      <Link
        href={step.href}
        className={`group hover:bg-band rounded-inner -mx-2 flex min-h-10 items-center gap-3 px-2 py-1.5 transition-colors ${focusRing}`}
      >
        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full ${step.done ? 'bg-ink text-surface' : 'border-line-strong border border-dashed'}`}
        >
          {step.done ? <Icon name="check" className="size-3.5" /> : null}
        </span>
        <span className="min-w-0 flex-1 text-pretty underline-offset-4 group-hover:underline">
          {step.label}
        </span>
        <span className={`text-small shrink-0 ${step.done ? 'text-muted' : 'text-ink'}`}>
          {step.done ? 'Done' : 'To do'}
        </span>
      </Link>
    </li>
  );
}

/** What is left comes first; finished steps fold into one line. */
function SetUp({ steps, invitations }: { steps: Step[]; invitations: ReactNode }) {
  const done = steps.filter((s) => s.done);
  const left = steps.filter((s) => !s.done);
  return (
    <Card
      title="Set up your company"
      icon="list"
      intro={`${done.length} of ${steps.length} done. Each step is done once your records show it.`}
      className={ORDER.setup}
    >
      <ul className="flex flex-col gap-1">
        {left.map((s) => (
          <StepRow key={s.href + s.label} step={s} />
        ))}
      </ul>
      {invitations}
      {done.length ? (
        <details className="group/done">
          <summary
            className={`text-muted hover:text-ink rounded-inner -mx-2 flex min-h-10 cursor-pointer list-none items-center gap-3 px-2 [&::-webkit-details-marker]:hidden ${focusRing}`}
          >
            <span className="flex size-6 shrink-0 items-center justify-center">
              <Icon name="chevron-right" className="size-4 group-open/done:rotate-90" />
            </span>
            {plural(done.length, 'finished step', 'finished steps')}
          </summary>
          <ul className="flex flex-col gap-1">
            {done.map((s) => (
              <StepRow key={s.href + s.label} step={s} />
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------- Recently changed (§9.14)

function recentHref(r: RecentRecord, has: (p: string) => boolean): string | undefined {
  switch (r.kind) {
    case 'vehicle':
    case 'trailer':
      return has('fleet.view') ? `${LIST[r.kind]}/${r.id}` : undefined;
    case 'driver':
      return has('drivers.view') ? `/drivers/${r.id}` : undefined;
    case 'customer':
      return `/customers/${r.id}`;
    case 'location':
      return `/locations/${r.id}`;
  }
}

function RecentRail({
  records,
  has,
  timeZone,
}: {
  records: RecentRecord[];
  has: (p: string) => boolean;
  timeZone: string;
}) {
  return (
    <Card title="Recently changed" icon="clock" className="h-full">
      {records.length === 0 ? (
        <p className="text-muted">No changes yet.</p>
      ) : (
        <ul className={RECENT_GRID}>
          {records.map((r, i) => {
            const asset = r.kind === 'vehicle' || r.kind === 'trailer';
            const name =
              r.kind === 'driver'
                ? r.fullName
                : r.kind === 'customer' || r.kind === 'location'
                  ? r.name
                  : r.registration;
            const type =
              r.kind === 'driver'
                ? `Driver · ${r.driverCode}`
                : r.kind === 'customer'
                  ? `Customer${r.accountCode ? ` · ${r.accountCode}` : ''}`
                  : r.kind === 'location'
                    ? LOCATION_KIND_LABELS[r.locationKind]
                    : typeLabel(r);
            return (
              <li key={`${r.kind}-${r.id}`} className={`min-w-0 ${i >= 4 ? RECENT_EXTRA : 'flex'}`}>
                <RecentItem
                  id={r.id}
                  href={recentHref(r, has)}
                  className="bg-band rounded-tile flex w-full min-w-0 flex-col gap-2 p-3 transition-colors [a&]:hover:bg-track"
                >
                  <span className="flex min-w-0 items-start justify-between gap-2">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={`min-w-0 [overflow-wrap:anywhere] ${asset ? 'font-ident text-ident' : 'text-body font-medium'}`}
                      >
                        {name}
                      </span>
                      {r.isSample ? <SampleMark /> : null}
                    </span>
                    {asset ? <AvailabilityBadge value={r.availability} /> : null}
                  </span>
                  <span className="text-small text-muted">{type}</span>
                  {asset ? (
                    <span className="bg-surface rounded-inner flex h-18 items-end justify-center px-3 py-2">
                      <RecordDrawing
                        units={[drawnUnit(r.kind, r.type, r.axles, false)]}
                        className="h-full max-w-full"
                      />
                    </span>
                  ) : null}
                  <span className="text-small text-muted">
                    Updated {formatDateTime(r.updatedAt, timeZone)}
                  </span>
                </RecentItem>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- The page

export default async function DashboardPage() {
  const { ctx, state } = await requireTenant('/dashboard');
  const has = (p: string) => state.permissions.includes(p);
  const timeZone = state.org?.timezone ?? 'Africa/Johannesburg';
  const canFleetList = has('fleet.view') || has('fleet.costs.view');
  const canDocs = has('fleet.view') || has('drivers.contact.view');
  const canRecent = canFleetList || has('drivers.view') || has('customers.view') || has('locations.view');
  const [counts, expiring, next, recent, locations, members, invitations] = await Promise.all([
    dashboardCounts(ctx),
    canDocs ? listExpiringDocuments(ctx) : null,
    canFleetList ? nextToAct(ctx) : null,
    canRecent ? recentlyUpdated(ctx, 6) : null,
    has('locations.view') ? listLocations(ctx) : null,
    has('users.view') ? listMembers(ctx) : null,
    has('users.view') ? listPendingInvitations(ctx) : null,
  ]);
  const r = counts.records;

  // The checklist (§18.2): a step shows only for someone who can do it, and is done only when the
  // records prove it. The card leaves once every step it shows is done.
  const steps: (Step & { show: boolean })[] = [
    {
      href: '/locations/new',
      label: 'Add your depot and the terminals you use',
      show: has('locations.manage') && r.depots !== undefined,
      done: (r.depots ?? 0) > 0,
    },
    {
      href: '/fleet/vehicles',
      label: 'Add your trucks and trailers, or import them from a spreadsheet',
      show: has('fleet.manage') && r.vehicles !== undefined,
      done: (r.vehicles ?? 0) > 0,
    },
    {
      href: '/drivers',
      label: 'Add your drivers',
      show: has('fleet.manage') && has('drivers.pii.view') && r.drivers !== undefined,
      done: (r.drivers ?? 0) > 0,
    },
    {
      href: '/customers',
      label: 'Add your customers and their sites',
      show: has('customers.manage') && r.customers !== undefined,
      done: (r.customers ?? 0) > 0,
    },
    {
      // Drivers get their own app in M4; until then only office staff are invited.
      href: '/settings/members',
      label: 'Invite your dispatchers and fleet manager',
      show: has('users.invite') && members !== null,
      done: (members?.length ?? 0) > 1,
    },
  ];
  const shownSteps = steps.filter((s) => s.show);
  const waiting = invitations?.filter((i) => !i.expired).length ?? 0;
  const lapsed = invitations?.filter((i) => i.expired).length ?? 0;
  const invitationLine =
    waiting || lapsed ? (
      <p className="text-small text-muted">
        <TextLink href="/settings/members">
          {waiting ? plural(waiting, 'invitation', 'invitations') + ' waiting to be accepted' : null}
          {waiting && lapsed ? ', ' : null}
          {lapsed ? plural(lapsed, 'invitation', 'invitations') + ' expired' : null}
        </TextLink>
      </p>
    ) : null;

  const anySample =
    !!next?.items.some((i) => i.isSample) ||
    !!next?.lastUpdated?.isSample ||
    !!recent?.slice(0, 6).some((x) => x.isSample) ||
    !!locations?.some((l) => l.isSample && l.latitude !== null);
  const heroId = next?.items[0]?.id ?? next?.lastUpdated?.id ?? null;

  return (
    <>
      <PageHeader display title={state.org?.name ?? 'Dashboard'} intro={todayLine(timeZone)}>
        {has('fleet.manage') ? <ButtonLink href="/fleet/vehicles/new">Add vehicle</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={anySample} />
      <HeroSelection initial={heroId}>
        <Bento>
          <LeftZone>
            <Tiles counts={counts} expiring={expiring} has={has} />
            {shownSteps.length && shownSteps.some((s) => !s.done) ? (
              <SetUp steps={shownSteps} invitations={invitationLine} />
            ) : null}
          </LeftZone>
          <CentreZone>
            {next ? (
              <div className={`${ORDER.hero} min-w-0`}>
                <Hero next={next} has={has} timeZone={timeZone} />
              </div>
            ) : null}
            <CentrePair>
              {counts.availability ? <Readiness counts={counts} has={has} /> : null}
              {locations ? <LocationsMap rows={locations} has={has} /> : null}
            </CentrePair>
          </CentreZone>
          {recent ? (
            <RightZone>
              <RecentRail records={recent} has={has} timeZone={timeZone} />
            </RightZone>
          ) : null}
        </Bento>
      </HeroSelection>
    </>
  );
}
