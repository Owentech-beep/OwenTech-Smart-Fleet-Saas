// A driver (blueprint §9.6, §18.5). Drivers are people: no drawing, photo or avatar; the hero is
// their credentials. What the viewer may not see is left out, never masked.
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import {
  getDriver,
  listDriverStatusEvents,
  locationOptions,
  subcontractorOptions,
  type DriverDetail,
} from '@/server/data';
import { archiveDriverAction } from '../../../_actions/master';
import { requireTenant } from '@/server/auth/session';
import { safeListReturn } from '@/server/auth/safe-next';
import { EMPLOYMENT_LABELS } from '@/domain/master-data';
import { formatInteger } from '@/domain/format';
import { formatPhone } from '@/domain/identifiers';
import { Bento, CentreZone, DETAIL_ORDER, LeftZone, RightZone, TileGrid } from '../../../_components/bento';
import { DetailHeader, DetailRows, HistoryRail, JumpLink, MoreMenu } from '../../../_components/detail';
import { Card, FigureTile, Forbidden } from '../../../_components/frame';
import { formatDate } from '../../../_components/format';
import {
  ArchivedNotice,
  Disclosure,
  ExpiryBadge,
  Ident,
  RecordStatus,
  SampleBanner,
  SampleMark,
  StatusMark,
  formatCalendarDate,
} from '../../../_components/records';
import { tileClass } from '../../../_components/styles';
import { ArchiveForm, DriverForm } from '../../_master/forms';
import { ADD_DOCUMENT_ID, ARCHIVE_ID, DOCUMENTS_HEADING_ID, EDIT_DETAILS_ID } from '../../_master/ids';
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
  statusItems,
  type SearchParams,
} from '../../_master/parts';

export const metadata: Metadata = { title: 'Driver · SmartFleet' };

const INACTIVE_WARNING =
  'An inactive driver is hidden from lists and can’t be given work. Their history and documents are kept, and you can restore them.';

const HIDDEN_NOTE: Record<DriverDetail['access'], string | undefined> = {
  basic: 'Contact details and credentials are hidden: your role doesn’t include drivers’ personal details.',
  contact:
    'You see the driver’s name, mobile number and whether their credentials are valid. Other personal details are hidden for your role.',
  full: undefined,
};

/** What the tiles don't already say. */
function detailItems(d: DriverDetail): { label: string; value: ReactNode; block?: boolean }[] {
  return [
    ...(d.access !== 'basic' ? [{ label: 'Mobile', value: d.phone ? formatPhone(d.phone) : null }] : []),
    ...(d.access === 'full'
      ? [
          { label: 'Email', value: d.email },
          {
            label: 'Notes',
            block: true,
            value: d.notes ? <span className="whitespace-pre-line">{d.notes}</span> : null,
          },
        ]
      : []),
  ];
}

export default async function DriverPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { ctx, state } = await requireTenant(`/drivers/${id}`);
  const has = (p: string) => state.permissions.includes(p);
  if (!has('drivers.view')) return <Forbidden permission="drivers.view" what="this driver" />;
  const tz = state.org!.timezone;
  const d = await found(getDriver(ctx, id));
  const archived = Boolean(d.archivedAt);
  const canEdit = has('fleet.manage') && has('drivers.pii.view');
  const canArchive = has('fleet.manage');
  const [documents, events, depots, subcontractors] = await Promise.all([
    // Credentials need contact access; without it nothing is read.
    d.access !== 'basic' ? documentsOf(ctx, 'driver', id) : Promise.resolve(null),
    listDriverStatusEvents(ctx, id),
    canEdit && !archived ? locationOptions(ctx, ['depot']) : Promise.resolve([]),
    canEdit && !archived ? subcontractorOptions(ctx) : Promise.resolve([]),
  ]);
  // The list's own path and filters, or the plain list: never anywhere else (blueprint §7).
  const back = safeListReturn((await searchParams).from, '/drivers');
  const canAdd = canEdit && !archived && Boolean(documents?.types.length);
  const current = documents ? currentDocuments(documents.docs) : [];
  const next = current.filter((x) => x.expiresOn).sort((x, y) => x.expiresOn!.localeCompare(y.expiresOn!))[0];
  const needing = current.filter((x) => x.status.state === 'expired' || x.status.state === 'due').length;
  // Only the types this company still uses.
  const credentials = documents
    ? (
        [
          ['Driving licence', 'driving_licence'],
          ['PrDP', 'prdp'],
        ] as const
      )
        .map(([label, key]) => ({ label, ...documentOfType(documents.docs, documents.types, key) }))
        .filter((c) => c.type)
    : [];
  const noneRecorded = credentials.length > 0 && credentials.every((c) => !c.doc);

  return (
    <div className="max-w-page flex w-full flex-col gap-4 2xl:gap-5">
      <DetailHeader
        breadcrumb={[{ label: 'Directory' }, { label: 'Drivers', href: back }, { label: d.fullName }]}
      >
        {!archived && canArchive ? (
          <>
            {canAdd ? <JumpLink to={ADD_DOCUMENT_ID}>Add document</JumpLink> : null}
            <MoreMenu
              items={[
                ...(canEdit ? [{ to: EDIT_DETAILS_ID, label: 'Edit details', icon: 'pencil' as const }] : []),
                { to: ARCHIVE_ID, label: 'Mark inactive', icon: 'archive' },
              ]}
            />
          </>
        ) : null}
      </DetailHeader>
      <SampleBanner show={d.isSample} />
      {archived ? (
        <ArchivedNotice what="driver" at={formatDate(d.archivedAt!, tz)} reason={d.archiveReason ?? null} />
      ) : null}

      <Bento>
        <LeftZone>
          <TileGrid label="Summary">
            {documents ? (
              <>
                <li className="flex min-w-0">
                  <FigureTile
                    icon="file-clock"
                    label="Credentials due"
                    figure={formatInteger(needing)}
                    href={`#${DOCUMENTS_HEADING_ID}`}
                    sub={current.length ? <DocumentStates docs={current} /> : 'None recorded'}
                  />
                </li>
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
              </>
            ) : null}
            <li className="flex min-w-0">
              <FigureTile
                compact
                icon="user"
                label="Employment"
                figure={EMPLOYMENT_LABELS[d.employment]}
                sub={
                  d.employment === 'subcontractor' ? (d.subcontractorName ?? 'Company not recorded') : null
                }
              />
            </li>
            <li className="flex min-w-0">
              <FigureTile
                compact
                icon="warehouse"
                label="Home depot"
                figure={d.homeDepotName ?? 'None'}
                sub={d.homeDepotName ? null : 'Not recorded'}
              />
            </li>
          </TileGrid>
          <Card title="Details" icon="user" intro={HIDDEN_NOTE[d.access]} className={DETAIL_ORDER.details}>
            <DetailRows items={detailItems(d)} />
          </Card>
        </LeftZone>

        <CentreZone>
          <Card className={DETAIL_ORDER.hero}>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="text-title max-sm:text-title-sm min-w-0 text-balance [overflow-wrap:anywhere]">
                  {d.fullName}
                </h1>
                {d.isSample ? <SampleMark /> : null}
              </div>
              <p className="text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Driver code <Ident value={d.driverCode} kind="reference" />
                </span>
                <RecordStatus archived={archived} archivedLabel="Inactive" />
              </p>
            </div>
            {noneRecorded ? (
              <div className="bg-band rounded-tile flex flex-wrap items-center justify-between gap-3 p-4">
                <StatusMark kind="attention-signal" icon="triangle-alert">
                  No licence or PrDP recorded
                </StatusMark>
                {canAdd ? (
                  <JumpLink to={ADD_DOCUMENT_ID} variant="secondary">
                    Add licence
                  </JumpLink>
                ) : null}
              </div>
            ) : credentials.length ? (
              <ul className="grid gap-4 sm:grid-cols-2">
                {credentials.map(({ label, doc }) => (
                  <li key={label} className={`${tileClass} flex min-w-0 flex-col gap-1`}>
                    <span className="text-label text-muted">{label}</span>
                    {doc ? (
                      <>
                        <span className="font-ident text-ident-hero">
                          {doc.expiresOn ? formatCalendarDate(doc.expiresOn) : 'No expiry'}
                        </span>
                        <ExpiryBadge status={doc.status} />
                        {doc.number ? (
                          <span className="text-small text-muted [overflow-wrap:anywhere]">
                            No. {doc.number}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span className="font-ident text-ident-hero text-muted">None</span>
                        <StatusMark kind="marked-warning" icon="triangle-alert">
                          Not recorded
                        </StatusMark>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          {canArchive && archived ? (
            <Card title="Restore" icon="archive" className={DETAIL_ORDER.work}>
              <ArchiveForm
                action={archiveDriverAction}
                id={d.id}
                isArchived
                what="driver"
                idempotencyKey={newKey()}
                warning={INACTIVE_WARNING}
              />
            </Card>
          ) : null}

          {documents ? (
            <DocumentsPanel
              docs={documents.docs}
              types={documents.types}
              subject="driver"
              subjectId={d.id}
              canManage={canEdit}
              archived={archived}
              className={DETAIL_ORDER.work}
            />
          ) : null}

          {!archived && canArchive ? (
            <Card title="Change this driver" icon="settings" className={DETAIL_ORDER.work}>
              <div>
                {canEdit ? (
                  <Disclosure id={EDIT_DETAILS_ID} title="Edit details">
                    <DriverForm
                      values={{ ...d, phone: d.phone ? formatPhone(d.phone) : null }}
                      depots={depots}
                      subcontractors={subcontractors}
                    />
                  </Disclosure>
                ) : null}
                <Disclosure id={ARCHIVE_ID} title="Mark inactive">
                  <ArchiveForm
                    action={archiveDriverAction}
                    id={d.id}
                    isArchived={false}
                    what="driver"
                    idempotencyKey={newKey()}
                    warning={INACTIVE_WARNING}
                  />
                </Disclosure>
              </div>
            </Card>
          ) : null}
        </CentreZone>

        <RightZone>
          <HistoryRail
            items={[
              ...statusItems(events, tz, has('audit.view')),
              ...(documents ? documentItems(documents.docs, tz) : []),
              ...editedItem(d, events, tz),
              createdItem(d.id, d.createdAt, tz),
            ]}
          />
        </RightZone>
      </Bento>
    </div>
  );
}
