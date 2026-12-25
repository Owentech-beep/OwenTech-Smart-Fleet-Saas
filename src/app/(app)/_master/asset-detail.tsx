// The vehicle and trailer detail page (blueprint §9.6, §18.4): one implementation for both kinds, on
// the three-zone bento. Every slot shows recorded data or says what isn't recorded.
import {
  getAsset,
  listAssetStatusEvents,
  listOdometerReadings,
  locationOptions,
  subcontractorOptions,
  type AssetDetail,
  type AssetKind,
  type OdometerEntry,
} from '@/server/data';
import { archiveAssetAction } from '../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import {
  AVAILABILITY_LABELS,
  CONTAINER_FIT_LABELS,
  ROLLBACK_REASON_LABELS,
  SOURCE_TYPE_LABELS,
  type ContainerFit,
} from '@/domain/master-data';
import { formatInteger, formatQuantity } from '@/domain/format';
import { Bento, CentreZone, DETAIL_ORDER, LeftZone, RightZone, TileGrid } from '../../_components/bento';
import {
  DetailHeader,
  DetailRows,
  HistoryRail,
  JumpLink,
  MoreMenu,
  type HistoryItem,
} from '../../_components/detail';
import { HeroStage } from '../../_components/drawings/stage';
import { drawnUnit, unitNoun } from '../../_components/drawings/units';
import { formatDate, formatDateTime } from '../../_components/format';
import { Card, FigureTile, Forbidden } from '../../_components/frame';
import { Icon } from '../../_components/icons';
import {
  ArchivedNotice,
  AvailabilityBadge,
  DataTable,
  Disclosure,
  ProvenanceMark,
  SampleBanner,
  SampleMark,
  StatusMark,
  formatCalendarDate,
} from '../../_components/records';
import { TITLE, base, ownershipText, typeLabel } from './asset-pages';
import { ArchiveForm, AssetForm, AvailabilityForm, OdometerForm } from './forms';
import {
  ADD_DOCUMENT_ID,
  ARCHIVE_ID,
  AVAILABILITY_ID,
  DOCUMENTS_HEADING_ID,
  EDIT_DETAILS_ID,
  RECORD_READING_ID,
} from './ids';
import {
  DocumentStates,
  DocumentsPanel,
  ExpiryState,
  createdItem,
  currentDocuments,
  documentItems,
  documentOfType,
  documentsOf,
  editedItem,
  found,
  newKey,
  param,
  statusItems,
  type SearchParams,
} from './parts';

const ROADWORTHY: Record<AssetKind, string> = {
  vehicle: 'vehicle_roadworthy',
  trailer: 'trailer_roadworthy',
};

/** "1 × 40": the short form for the tile; the details card spells it out. */
const fitShort = (f: string) => f.replace('x', ' × ');

function detailItems(kind: AssetKind, a: AssetDetail) {
  const kg = (n: number | null | undefined) => (n ? formatQuantity(n, 'kg') : null);
  return [
    { label: 'Make and model', value: [a.make, a.model].filter(Boolean).join(' ') },
    { label: 'Year', value: a.year },
    { label: 'Home depot', value: a.homeDepotName },
    { label: 'Ownership', value: ownershipText(a) },
    { label: 'VIN', value: a.vin },
    ...(kind === 'vehicle'
      ? [
          { label: 'Colour', value: a.colour },
          { label: 'GVM', value: kg(a.gvmKg) },
          { label: 'Payload', value: kg(a.payloadKg) },
          { label: 'Tracker reference', value: a.trackerReference },
        ]
      : [
          { label: 'Tare', value: kg(a.tareKg) },
          { label: 'Payload', value: kg(a.payloadKg) },
          {
            label: 'Containers',
            value: a.containerFits?.map((f) => CONTAINER_FIT_LABELS[f as ContainerFit]).join(', '),
          },
          { label: 'Reefer power', value: a.reeferPower ? 'Yes' : 'No' },
        ]),
    {
      label: 'Notes',
      block: true,
      value: a.notes ? <span className="whitespace-pre-line">{a.notes}</span> : null,
    },
  ];
}

function readingItems(readings: OdometerEntry[], tz: string, actors: boolean): HistoryItem[] {
  return readings.map((r) => ({
    id: r.id,
    at: r.receivedAt,
    icon: 'gauge',
    title: `Odometer ${formatQuantity(r.readingKm, 'km')}${r.correctsId ? ' (correction)' : ''}`,
    meta: [
      formatDateTime(r.receivedAt, tz),
      actors ? (r.actorName ?? 'a former member') : null,
      SOURCE_TYPE_LABELS[r.sourceType],
    ]
      .filter(Boolean)
      .join(' · '),
    note: r.note,
  }));
}

export async function AssetDetailPage({
  kind,
  params,
  searchParams,
}: {
  kind: AssetKind;
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`${base(kind)}/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('fleet.view')) return <Forbidden permission="fleet.view" what={`this ${kind}`} />;
  const tz = state.org!.timezone;
  const a = await found(getAsset(ctx, kind, id));
  const archived = Boolean(a.archivedAt);
  const canManage = has('fleet.manage');
  const canEdit = canManage && !archived;
  // The history names people only for viewers with audit access (§9.14).
  const actors = has('audit.view');
  const [{ docs, types }, events, readings, depots, subcontractors] = await Promise.all([
    documentsOf(ctx, kind, id),
    listAssetStatusEvents(ctx, kind, id),
    kind === 'vehicle' ? listOdometerReadings(ctx, id) : Promise.resolve([]),
    canEdit ? locationOptions(ctx, ['depot']) : Promise.resolve([]),
    canEdit ? subcontractorOptions(ctx) : Promise.resolve([]),
  ]);
  const sp = await searchParams;
  // The list's own path and filters, or the plain list: never anywhere else (§7).
  const back = safeListReturn(sp.from, base(kind));
  const current = currentDocuments(docs);
  const next = current.filter((d) => d.expiresOn).sort((x, y) => x.expiresOn!.localeCompare(y.expiresOn!))[0];
  const roadworthy = documentOfType(docs, types, ROADWORTHY[kind]);
  const latest = readings.find((r) => !r.corrected);
  // §8.3: a marked availability says since when, why and who, from the recorded change. Events are
  // newest first; none is shown if the state was set without one (on creation or import).
  const since =
    !archived && a.availability !== 'available'
      ? events.find((e) => e.kind === 'availability_changed' && e.toValue === a.availability)
      : undefined;
  const unit = drawnUnit(
    kind,
    (kind === 'vehicle' ? a.vehicleKind : a.trailerType) ?? a.type,
    a.axles ?? null,
  );
  const facts = [
    a.fleetNumber ? `Fleet no. ${a.fleetNumber}` : null,
    typeLabel(kind, a.type),
    kind === 'trailer' ? (a.axles ? `${a.axles} axles` : 'Axles not recorded') : null,
  ].filter((f): f is string => Boolean(f));

  return (
    <div className="max-w-page flex w-full flex-col gap-4 2xl:gap-5">
      <DetailHeader
        breadcrumb={[{ label: 'Fleet' }, { label: TITLE[kind], href: back }, { label: a.registration }]}
      >
        {canEdit ? (
          <>
            {kind === 'vehicle' ? (
              <JumpLink to={RECORD_READING_ID}>Record reading</JumpLink>
            ) : types.length ? (
              <JumpLink to={ADD_DOCUMENT_ID}>Add document</JumpLink>
            ) : null}
            <MoreMenu
              items={[
                { to: EDIT_DETAILS_ID, label: 'Edit details', icon: 'pencil' },
                { to: AVAILABILITY_ID, label: 'Change availability', icon: 'wrench' },
                { to: ARCHIVE_ID, label: `Archive ${kind}`, icon: 'archive' },
              ]}
            />
          </>
        ) : null}
      </DetailHeader>
      <SampleBanner show={a.isSample} />
      {archived ? (
        <ArchivedNotice what={kind} at={formatDate(a.archivedAt!, tz)} reason={a.archiveReason} />
      ) : null}
      {param(sp, 'saved') === 'check' ? (
        <p
          role="status"
          className="bg-warning-subtle text-warning-ink text-small flex items-start gap-2 rounded-tile px-3 py-2"
        >
          <Icon name="triangle-alert" className="mt-0.5 size-4 shrink-0" />
          Saved. Check the VIN: it isn’t the usual 17 characters.
        </p>
      ) : null}

      <Bento>
        <LeftZone>
          <TileGrid label="Summary">
            <li className="flex min-w-0">
              <FigureTile
                icon="file-clock"
                label="Documents"
                figure={formatInteger(current.length)}
                href={current.length || !canEdit ? `#${DOCUMENTS_HEADING_ID}` : `#${ADD_DOCUMENT_ID}`}
                sub={
                  current.length ? (
                    <DocumentStates docs={current} />
                  ) : canEdit ? (
                    'Add document'
                  ) : (
                    'None recorded'
                  )
                }
              />
            </li>
            {kind === 'vehicle' ? (
              <li className="flex min-w-0">
                <FigureTile
                  compact
                  icon="gauge"
                  label="Odometer"
                  figure={latest ? formatQuantity(latest.readingKm, 'km') : 'No reading'}
                  href={!latest && canEdit ? `#${RECORD_READING_ID}` : undefined}
                  sub={
                    latest ? (
                      <span className="flex flex-col">
                        <ProvenanceMark kind={a.isSample ? 'sample' : 'manual'} />
                        {formatDate(latest.readAt, tz)}
                      </span>
                    ) : canEdit ? (
                      'Record reading'
                    ) : null
                  }
                />
              </li>
            ) : (
              <li className="flex min-w-0">
                <FigureTile
                  compact
                  icon="container"
                  label="Container fits"
                  figure={a.containerFits?.length ? a.containerFits.map(fitShort).join(', ') : 'Not recorded'}
                  sub={a.containerFits?.length ? 'Containers × feet' : null}
                />
              </li>
            )}
            <li className="flex min-w-0">
              <FigureTile
                compact
                icon="clock"
                label="Next expiry"
                figure={next ? formatCalendarDate(next.expiresOn) : 'None'}
                sub={
                  next ? (
                    <span className="flex flex-col gap-1">
                      {next.typeName}
                      <ExpiryState state={next.status.state} />
                    </span>
                  ) : (
                    'No expiry dates recorded'
                  )
                }
              />
            </li>
            {roadworthy.type ? (
              <li className="flex min-w-0">
                <FigureTile
                  compact
                  icon="circle-check"
                  label="Roadworthy"
                  figure={
                    roadworthy.doc
                      ? roadworthy.doc.expiresOn
                        ? formatCalendarDate(roadworthy.doc.expiresOn)
                        : 'No expiry'
                      : 'Not recorded'
                  }
                  sub={
                    roadworthy.doc ? (
                      <ExpiryState state={roadworthy.doc.status.state} />
                    ) : (
                      <StatusMark kind="marked-warning" icon="triangle-alert">
                        Missing
                      </StatusMark>
                    )
                  }
                />
              </li>
            ) : null}
          </TileGrid>
          <Card
            title="Details"
            icon={kind === 'vehicle' ? 'truck' : 'trailer'}
            className={DETAIL_ORDER.details}
          >
            <DetailRows items={detailItems(kind, a)} />
          </Card>
        </LeftZone>

        <CentreZone>
          <Card className={DETAIL_ORDER.hero}>
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="font-ident text-ident-hero md:text-ident-hero-md lg:text-ident-hero-lg 2xl:text-ident-hero-xl min-w-0 [overflow-wrap:anywhere]">
                  {a.registration}
                </h1>
                {a.isSample ? <SampleMark /> : null}
              </div>
              <p className="text-muted flex flex-wrap items-center gap-x-1.5 gap-y-1">
                {facts.map((f, i) => (
                  <span key={f}>
                    {f}
                    {i < facts.length - 1 ? <span aria-hidden="true"> ·</span> : null}
                  </span>
                ))}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <AvailabilityBadge value={a.availability} archived={archived} />
                {!archived ? (
                  <StatusMark kind="plain-muted" icon="circle-empty">
                    Activity: No data (trips not yet connected)
                  </StatusMark>
                ) : null}
              </div>
              {since ? (
                <p className="text-muted text-small [overflow-wrap:anywhere]">
                  {AVAILABILITY_LABELS[a.availability]} since {formatDate(since.eventTime, tz)}
                  {since.reason ? ` · ${since.reason}` : ''} · set by {since.actorName ?? 'a former member'}
                </p>
              ) : null}
            </div>
            <HeroStage units={[unit]} label={`Side view drawing: ${unitNoun(unit)} ${a.registration}`} />
          </Card>

          {canManage && archived ? (
            <Card title="Restore" icon="archive" className={DETAIL_ORDER.work}>
              <ArchiveForm
                action={archiveAssetAction}
                id={a.id}
                isArchived
                what={kind}
                extra={{ kindOfAsset: kind }}
                idempotencyKey={newKey()}
              />
            </Card>
          ) : null}

          <DocumentsPanel
            docs={docs}
            types={types}
            subject={kind}
            subjectId={a.id}
            canManage={canManage}
            archived={archived}
            className={DETAIL_ORDER.work}
          />

          {kind === 'vehicle' ? (
            <Card
              title="Odometer readings"
              icon="gauge"
              intro="Every reading is kept. A wrong one is corrected by adding the right one."
              className={DETAIL_ORDER.work}
            >
              <p>
                Latest: <strong>{latest ? formatQuantity(latest.readingKm, 'km') : 'No reading yet'}</strong>
                {latest ? (
                  <span className="text-muted">
                    {' '}
                    ({SOURCE_TYPE_LABELS[latest.sourceType]}, {latest.actorName ?? 'a former member'},{' '}
                    {formatDateTime(latest.readAt, tz)})
                  </span>
                ) : null}
              </p>
              {canEdit ? (
                // Open until the first reading exists: then it's the card's whole job.
                <Disclosure id={RECORD_READING_ID} title="Record a reading" open={readings.length === 0}>
                  <OdometerForm
                    vehicleId={a.id}
                    idempotencyKey={newKey()}
                    readings={readings
                      .filter((r) => !r.corrected)
                      .slice(0, 10)
                      .map((r) => ({
                        id: r.id,
                        label: `${formatQuantity(r.readingKm, 'km')}, ${formatDateTime(r.readAt, tz)}`,
                      }))}
                  />
                </Disclosure>
              ) : null}
              {readings.length ? <Readings readings={readings} tz={tz} /> : null}
            </Card>
          ) : null}

          {canEdit ? (
            <Card title={`Change this ${kind}`} icon="settings" className={DETAIL_ORDER.work}>
              <div>
                <Disclosure id={EDIT_DETAILS_ID} title="Edit details">
                  <AssetForm kind={kind} values={{ ...a }} depots={depots} subcontractors={subcontractors} />
                </Disclosure>
                <Disclosure id={AVAILABILITY_ID} title="Change availability">
                  <p className="text-muted text-small">
                    Set by people. Whether it’s on a trip is worked out from trips, not set here.
                  </p>
                  <AvailabilityForm
                    kind={kind}
                    id={a.id}
                    current={a.availability}
                    idempotencyKey={newKey()}
                  />
                </Disclosure>
                <Disclosure id={ARCHIVE_ID} title={`Archive ${kind}`}>
                  <ArchiveForm
                    action={archiveAssetAction}
                    id={a.id}
                    isArchived={false}
                    what={kind}
                    extra={{ kindOfAsset: kind }}
                    idempotencyKey={newKey()}
                  />
                </Disclosure>
              </div>
            </Card>
          ) : null}
        </CentreZone>

        <RightZone>
          <HistoryRail
            items={[
              ...statusItems(events, tz, actors),
              ...documentItems(docs, tz),
              ...readingItems(readings, tz, actors),
              ...editedItem(a, events, tz),
              createdItem(a.id, a.createdAt, tz),
            ]}
          />
        </RightZone>
      </Bento>
    </div>
  );
}

function Readings({ readings, tz }: { readings: OdometerEntry[]; tz: string }) {
  const note = (r: OdometerEntry) =>
    [
      r.corrected ? 'Corrected by a later entry' : null,
      r.correctsId ? 'Correction' : null,
      r.rollbackReason ? ROLLBACK_REASON_LABELS[r.rollbackReason] : null,
      r.note,
    ]
      .filter(Boolean)
      .join('. ');
  return (
    <DataTable
      caption="Odometer history"
      rows={readings}
      rowKey={(r) => r.id}
      columns={[
        {
          header: 'Reading',
          cell: (r) => (
            <span className="flex flex-col">
              <span className={r.corrected ? 'text-muted line-through' : 'font-semibold'}>
                {formatQuantity(r.readingKm, 'km')}
              </span>
              {note(r) ? <span className="text-muted text-small">{note(r)}</span> : null}
            </span>
          ),
        },
        { header: 'Read at', cell: (r) => formatDateTime(r.readAt, tz) },
        {
          header: 'By',
          cell: (r) => `${r.actorName ?? 'a former member'} (${SOURCE_TYPE_LABELS[r.sourceType]})`,
        },
      ]}
    />
  );
}
