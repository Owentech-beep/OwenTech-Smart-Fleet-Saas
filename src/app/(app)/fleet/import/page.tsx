import type { Metadata } from 'next';
import Link from 'next/link';
import { IMPORT_COLUMNS, importTemplate } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { IMPORT_KINDS, type ImportKind } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { FleetTabs } from '../../_master/asset-pages';
import { param, type SearchParams } from '../../_master/parts';
import { ImportFlow } from './import-flow';

export const metadata: Metadata = { title: 'Import · SmartFleet' };

const LABEL: Record<ImportKind, string> = { vehicles: 'Vehicles', trailers: 'Trailers', drivers: 'Drivers' };

export default async function ImportPage({ searchParams }: { searchParams: SearchParams }) {
  const { state } = await requireTenant('/fleet/import');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('fleet.manage')) return <Forbidden permission="fleet.manage" what="imports" />;
  const sp = await searchParams;
  const asked = param(sp, 'kind');
  const kind: ImportKind = (IMPORT_KINDS as readonly string[]).includes(asked ?? '')
    ? (asked as ImportKind)
    : 'vehicles';
  const allowed = IMPORT_KINDS.filter((k) => k !== 'drivers' || has('drivers.pii.view'));
  if (!allowed.includes(kind)) return <Forbidden permission="drivers.pii.view" what="driver imports" />;
  const columns = IMPORT_COLUMNS[kind];
  return (
    <>
      <PageHeader
        title="Import from a spreadsheet"
        intro="Add many records at once. You see every problem before anything is saved, and only the rows without problems are imported."
      />
      <FleetTabs current="import" permissions={state.permissions} />
      <nav aria-label="What to import" className="flex flex-wrap gap-2">
        {allowed.map((k) => (
          <Link
            key={k}
            href={`/fleet/import?kind=${k}`}
            aria-current={k === kind ? 'page' : undefined}
            className={`rounded-xl border px-4 py-2 text-sm font-bold ${k === kind ? 'bg-ink text-canvas border-ink' : 'border-line bg-panel hover:border-ink'}`}
          >
            {LABEL[k]}
          </Link>
        ))}
      </nav>
      <Panel>
        <ImportFlow key={kind} kind={kind} template={importTemplate(kind)} />
      </Panel>
      <Panel
        title="Columns"
        intro="Headings can be in any order. Upper or lower case and spaces don’t matter."
      >
        <ul className="flex flex-col gap-2 text-sm">
          {columns.map((c) => (
            <li key={c.column}>
              <code className="bg-canvas rounded px-1.5 py-0.5">{c.column}</code>
              {c.required ? <strong> required</strong> : null}
              {c.help ? ` ${c.help}` : ''}
              {c.aliases?.length ? (
                <span className="text-muted"> Also accepted: {c.aliases.join(', ')}.</span>
              ) : null}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
