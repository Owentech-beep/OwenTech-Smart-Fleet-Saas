import type { Metadata } from 'next';
import { listDrivers, worstDocumentExpiry, type WorstExpiry } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { listReturnPath } from '@/server/auth/safe-next';
import { EMPLOYMENT_LABELS } from '@/domain/master-data';
import { formatPhone } from '@/domain/identifiers';
import { Forbidden, PageHeader } from '../../_components/frame';
import {
  ARCHIVE_FILTER_CHOICES,
  ButtonLink,
  DataTable,
  DocumentsCell,
  EmptyState,
  FilterBar,
  FilterField,
  FilterSelect,
  Ident,
  NoResults,
  RecordStatus,
  SampleBanner,
  SampleMark,
  TextLink,
  archiveFilter,
  type Column,
} from '../../_components/records';
import { param, type SearchParams } from '../_master/parts';

export const metadata: Metadata = { title: 'Drivers · SmartFleet' };

/** listDrivers returns at most this many rows; a count at the cap isn't a true total. */
const LIST_LIMIT = 1000;
const dash = <span className="text-muted">—</span>;

export default async function DriversPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, state } = await requireTenant('/drivers');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('drivers.view')) return <Forbidden permission="drivers.view" what="the drivers list" />;
  const sp = await searchParams;
  const q = param(sp, 'q');
  const archived = archiveFilter(param(sp, 'archived'));
  const filtered = Boolean(q || archived !== 'active');
  const [rows, all] = await Promise.all([
    listDrivers(ctx, { q, archived }),
    // For "Showing 3 of 20 drivers": the same records without the search. Cheap at 5 to 50 trucks'
    // worth of drivers, and only read while a search is set.
    q ? listDrivers(ctx, { archived }) : null,
  ]);
  const total = (all ?? rows).length;
  const canManage = has('fleet.manage') && has('drivers.pii.view');
  // Mobile numbers and credentials both need drivers.contact.view (worstDocumentExpiry refuses
  // without it).
  const showContact = has('drivers.contact.view');
  const worst = showContact
    ? await worstDocumentExpiry(
        ctx,
        'driver',
        rows.map((r) => r.id),
      )
    : new Map<string, WorstExpiry>();
  // The search is left out: it is often a driver's name, which shouldn't spread into more URLs
  // (history, logs, Referer) than the search itself puts there.
  const from = listReturnPath('/drivers', { archived: archived === 'active' ? undefined : archived });
  type Row = (typeof rows)[number];
  const recordStatus: Column<Row> = {
    header: 'Status',
    cell: (r) => <RecordStatus archived={!!r.archivedAt} archivedLabel="Inactive" />,
  };

  const columns: Column<Row>[] = [
    {
      header: 'Name',
      cell: (r) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <TextLink href={`/drivers/${r.id}?from=${encodeURIComponent(from)}`}>{r.fullName}</TextLink>
          {r.isSample ? <SampleMark /> : null}
        </span>
      ),
    },
    // Status second (§9.5): credentials where the viewer may see them, otherwise Active or Inactive.
    showContact
      ? {
          header: 'Documents',
          status: true,
          cell: (r) => <DocumentsCell worst={worst.get(r.id)} archived={!!r.archivedAt} />,
        }
      : { ...recordStatus, status: true },
    { header: 'Code', cell: (r) => <Ident value={r.driverCode} kind="reference" /> },
    ...(showContact ? [{ header: 'Mobile', cell: (r: Row) => (r.phone ? formatPhone(r.phone) : dash) }] : []),
    {
      header: 'Employment',
      cell: (r) =>
        r.employment === 'subcontractor'
          ? `Subcontractor: ${r.subcontractorName ?? '—'}`
          : EMPLOYMENT_LABELS[r.employment],
    },
    { header: 'Depot', cell: (r) => r.homeDepotName ?? dash },
    // With credentials second, Active or Inactive only tells rows apart when inactive drivers are shown.
    ...(showContact && archived !== 'active' ? [recordStatus] : []),
  ];

  return (
    <>
      <PageHeader title="Drivers" intro="Everyone who drives for you, including subcontractors’ drivers.">
        {canManage ? <ButtonLink href="/drivers/new">Add driver</ButtonLink> : null}
      </PageHeader>
      <SampleBanner show={rows.some((r) => r.isSample)} />
      {rows.length === 0 && !filtered ? (
        <EmptyState
          action={
            canManage ? (
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/drivers/new">Add a driver</ButtonLink>
                <ButtonLink href="/fleet/import?kind=drivers" variant="secondary">
                  Import from a spreadsheet
                </ButtonLink>
              </div>
            ) : undefined
          }
        >
          No drivers yet. This list holds everyone who drives for you, with their licences and PrDPs in view.
        </EmptyState>
      ) : (
        <>
          <FilterBar
            action="/drivers"
            search={
              <FilterField label="Search" name="q" defaultValue={q} placeholder="Name or driver code" />
            }
            active={archived !== 'active' ? 1 : 0}
            filtered={filtered}
            result={
              total < LIST_LIMIT
                ? {
                    shown: rows.length,
                    total,
                    noun: archived === 'archived' ? 'inactive drivers' : 'drivers',
                  }
                : undefined
            }
            clearHref="/drivers"
          >
            <FilterSelect
              label="Show"
              name="archived"
              defaultValue={archived}
              choices={ARCHIVE_FILTER_CHOICES.map((c) =>
                c.value === 'archived' ? { ...c, label: 'Inactive' } : c,
              )}
            />
          </FilterBar>
          {rows.length === 0 ? (
            <NoResults clearHref="/drivers">No drivers match these filters.</NoResults>
          ) : (
            <DataTable caption="Drivers" rows={rows} rowKey={(r) => r.id} columns={columns} />
          )}
          {rows.length >= LIST_LIMIT ? (
            <p className="text-muted text-small">Showing the first 1,000. Search to narrow the list.</p>
          ) : null}
        </>
      )}
    </>
  );
}
