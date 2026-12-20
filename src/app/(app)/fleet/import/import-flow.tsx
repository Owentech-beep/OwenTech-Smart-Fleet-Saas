'use client';
// Upload → preview with row-level errors → import the valid rows (M2 criterion 8).
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { toCsv } from '@/domain/csv';
import type { ImportKind } from '@/domain/master-data';
import { commitImportAction, previewImportAction, type ImportState } from '../../../_actions/master';
import { Message, SubmitButton } from '../../../_components/form';

const LIST_PATH: Record<ImportKind, string> = {
  vehicles: '/fleet/vehicles',
  trailers: '/fleet/trailers',
  drivers: '/drivers',
};

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportFlow({
  kind,
  template,
}: {
  kind: ImportKind;
  template: { headers: string[]; example: string[] };
}) {
  const [previewState, previewAction] = useActionState(previewImportAction, {} as ImportState);
  const [commitState, commitAction] = useActionState(commitImportAction, {} as ImportState);
  const [showValid, setShowValid] = useState(false);
  const preview = previewState.preview;
  // An import result belongs to the preview it was made from.
  const committed: ImportState = preview && commitState.key === preview.idempotencyKey ? commitState : {};
  const result = committed.result;

  const errorRows = preview?.rows.filter((r) => !r.ok) ?? [];
  const shown = preview?.rows.filter((r) => showValid || !r.ok) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">1. Get the template</h2>
        <p className="text-muted text-sm leading-relaxed">
          Fill it in Excel or Google Sheets and save as CSV. Comma or semicolon files both work. Dates as
          2027-01-31 or 31/01/2027.
        </p>
        <button
          type="button"
          onClick={() =>
            download(`smartfleet-${kind}-template.csv`, toCsv(template.headers, [template.example]))
          }
          className="border-line bg-panel hover:border-ink w-fit rounded-xl border px-4 py-2.5 text-sm font-bold"
        >
          Download template
        </button>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">2. Check your file</h2>
        <form action={previewAction} className="flex flex-col gap-3">
          <input type="hidden" name="importKind" value={kind} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">CSV file (up to 1,000 rows)</span>
            <input
              type="file"
              name="file"
              accept=".csv,text/csv"
              required
              className="border-line bg-panel rounded-xl border px-3.5 py-2.5 text-base"
            />
          </label>
          <Message error={previewState.error} />
          <SubmitButton pending="Checking…" tone="quiet">
            Check file
          </SubmitButton>
        </form>
      </section>

      {preview ? (
        <section className="flex flex-col gap-3" aria-live="polite">
          <h2 className="text-lg font-bold">3. Review and import</h2>
          <p className="leading-relaxed">
            <strong>{preview.fileName}</strong>: {preview.totalRows} rows.{' '}
            <strong>{preview.validRows}</strong> ready to import, <strong>{preview.errorRows}</strong> with
            errors{preview.errorRows ? ' (these will be skipped)' : ''}. Nothing has been saved yet.
          </p>
          {preview.unknownColumns.length ? (
            <p className="text-muted text-sm">
              Columns not used: {preview.unknownColumns.join(', ')}. Check the spelling if you meant to import
              them.
            </p>
          ) : null}

          {preview.rows.length ? (
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={showValid} onChange={(e) => setShowValid(e.target.checked)} />
                Show rows without errors too
              </label>
              {shown.length ? (
                <div className="-mx-1 overflow-x-auto">
                  <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                    <caption className="sr-only">Rows in the file and their problems</caption>
                    <thead>
                      <tr className="border-line text-muted border-b">
                        <th scope="col" className="px-2 py-2">
                          Row
                        </th>
                        <th scope="col" className="px-2 py-2">
                          Record
                        </th>
                        <th scope="col" className="px-2 py-2">
                          Result
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-line divide-y">
                      {shown.map((r) => (
                        <tr key={r.row} className="align-top">
                          <td className="px-2 py-2 font-mono">{r.row}</td>
                          <td className="px-2 py-2 font-semibold">{r.label || '—'}</td>
                          <td className="px-2 py-2">
                            {r.ok ? (
                              <span className="text-emerald-800 dark:text-emerald-300">✓ Ready</span>
                            ) : (
                              <ul className="flex flex-col gap-1 text-red-800 dark:text-red-200">
                                {r.errors.map((e) => (
                                  <li key={e.column + e.message}>
                                    ✕ <strong>{e.column}</strong>: {e.message}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {r.warnings.map((w) => (
                              <p key={w} className="text-amber-900 dark:text-amber-200">
                                ! {w}
                              </p>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted text-sm">No rows with errors.</p>
              )}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            {errorRows.length ? (
              <button
                type="button"
                onClick={() => {
                  const headers = [...new Set(errorRows.flatMap((r) => Object.keys(r.values ?? {})))];
                  download(
                    `${preview.fileName.replace(/\.csv$/i, '')}-skipped-rows.csv`,
                    toCsv(
                      ['row', 'errors', ...headers],
                      errorRows.map((r) => [
                        String(r.row),
                        r.errors.map((e) => `${e.column}: ${e.message}`).join(' | '),
                        ...headers.map((h) => r.values?.[h] ?? ''),
                      ]),
                    ),
                  );
                }}
                className="border-line bg-panel hover:border-ink rounded-xl border px-4 py-2.5 text-sm font-bold"
              >
                Download rows with errors
              </button>
            ) : null}
          </div>

          {result ? (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-xl border border-emerald-700/30 bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <p>
                {result.repeated
                  ? 'This file was already imported. Nothing new was saved.'
                  : `Imported ${result.imported} rows.`}
                {result.skipped ? ` ${result.skipped} rows with errors were skipped.` : ''}
              </p>
              <Link href={LIST_PATH[kind]} className="font-semibold underline underline-offset-4">
                See the {kind}
              </Link>
            </div>
          ) : preview.validRows ? (
            <form action={commitAction} className="flex flex-col gap-3">
              <input type="hidden" name="importKind" value={kind} />
              <input type="hidden" name="fileName" value={preview.fileName} />
              <input type="hidden" name="idempotencyKey" value={preview.idempotencyKey} />
              <input type="hidden" name="text" value={previewState.text ?? ''} />
              <Message error={committed.error} />
              <SubmitButton pending="Importing…">
                Import {preview.validRows} {preview.validRows === 1 ? 'row' : 'rows'}
              </SubmitButton>
            </form>
          ) : (
            <p className="text-muted">No rows can be imported yet. Fix the file and check it again.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
