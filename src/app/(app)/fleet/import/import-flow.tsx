'use client';
// Upload → preview with row-level errors → import the valid rows (M2 criterion 8).
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { toCsv } from '@/domain/csv';
import type { ImportKind } from '@/domain/master-data';
import { commitImportAction, previewImportAction, type ImportState } from '../../../_actions/master';
import { Message, SubmitButton } from '../../../_components/form';
import { DataTable, StatusMark, TextLink } from '../../../_components/records';
import {
  buttonClass,
  checkClass,
  focusRing,
  hintClass,
  inputClass,
  labelClass,
} from '../../../_components/styles';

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

type PreviewRow = NonNullable<ImportState['preview']>['rows'][number];

/** A row's result (§8.1): ready is matte, an error marked critical, a warning marked warning. */
function RowResult({ row }: { row: PreviewRow }) {
  return (
    <ul className="flex flex-col items-start gap-1">
      {row.ok ? (
        <li>
          <StatusMark kind="plain" icon="check">
            Ready
          </StatusMark>
        </li>
      ) : (
        row.errors.map((e) => (
          <li key={e.column + e.message}>
            <StatusMark kind="marked-critical" icon="octagon-x">
              <span className="font-semibold">{e.column}</span>: {e.message}
            </StatusMark>
          </li>
        ))
      )}
      {row.warnings.map((w) => (
        <li key={w}>
          <StatusMark kind="marked-warning" icon="triangle-alert">
            {w}
          </StatusMark>
        </li>
      ))}
    </ul>
  );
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
  const fileId = useId();
  const preview = previewState.preview;
  // A new preview: take keyboard and screen-reader users to it (the table isn't announced whole).
  const reviewRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (preview) reviewRef.current?.focus();
  }, [preview]);
  // An import result belongs to the preview it was made from.
  const committed: ImportState = preview && commitState.key === preview.idempotencyKey ? commitState : {};
  const result = committed.result;

  const errorRows = preview?.rows.filter((r) => !r.ok) ?? [];
  const shown = preview?.rows.filter((r) => showValid || !r.ok) ?? [];

  return (
    <div className="divide-rule flex flex-col divide-y">
      <section className="flex flex-col items-start gap-3 pb-5">
        <h2 className="text-heading">1. Get the template</h2>
        <p className="text-muted max-w-read">
          Fill it in Excel or Google Sheets and save as CSV. Comma or semicolon files both work. Dates as
          2027-01-31 or 31/01/2027.
        </p>
        <button
          type="button"
          onClick={() =>
            download(`smartfleet-${kind}-template.csv`, toCsv(template.headers, [template.example]))
          }
          className={buttonClass('secondary')}
        >
          Download template
        </button>
      </section>

      <section className="flex flex-col gap-3 py-5">
        <h2 className="text-heading">2. Check your file</h2>
        <form action={previewAction} className="flex max-w-form flex-col items-start gap-3">
          <input type="hidden" name="importKind" value={kind} />
          <div className="flex w-full flex-col gap-1.5">
            <label htmlFor={fileId} className={labelClass}>
              CSV file (up to 1,000 rows)
            </label>
            <input
              id={fileId}
              type="file"
              name="file"
              accept=".csv,text/csv"
              required
              aria-describedby={`${fileId}-hint`}
              className={`${inputClass} py-1.5`}
            />
            <span id={`${fileId}-hint`} className={hintClass}>
              Nothing is saved when you check it.
            </span>
          </div>
          <SubmitButton pending="Checking…" variant="secondary">
            Check file
          </SubmitButton>
          <Message error={previewState.error} />
        </form>
      </section>

      {preview ? (
        <section className="flex flex-col gap-3 pt-5">
          <h2 ref={reviewRef} tabIndex={-1} className={`text-heading rounded-xs ${focusRing}`}>
            3. Review and import
          </h2>
          <p role="status" className="max-w-read">
            <strong className="font-semibold">{preview.fileName}</strong>: {preview.totalRows} rows.{' '}
            <strong className="font-semibold">{preview.validRows}</strong> ready to import,{' '}
            <strong className="font-semibold">{preview.errorRows}</strong> with errors
            {preview.errorRows ? ' (these will be skipped)' : ''}. Nothing has been saved yet.
          </p>
          {preview.unknownColumns.length ? (
            <p className="text-muted text-small max-w-read">
              Columns not used:{' '}
              {preview.unknownColumns.map((c, i) => (
                <span key={c}>
                  {i ? ', ' : ''}
                  <code className="bg-band text-ink text-body tabular-nums rounded-xs px-1.5 py-0.5">
                    {c}
                  </code>
                </span>
              ))}
              . Check the spelling if you meant to import them.
            </p>
          ) : null}

          {preview.rows.length ? (
            <div className="flex flex-col gap-2">
              <label className="text-ui flex min-h-9 w-fit items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={showValid}
                  onChange={(e) => setShowValid(e.target.checked)}
                  className={checkClass}
                />
                Show rows without errors too
              </label>
              {shown.length ? (
                <DataTable
                  caption="Rows in the file and their problems"
                  rows={shown}
                  rowKey={(r) => String(r.row)}
                  columns={[
                    { header: 'Row', cell: (r) => <span className="tabular-nums">{r.row}</span> },
                    { header: 'Result', cell: (r) => <RowResult row={r} /> },
                    {
                      header: 'Record',
                      cell: (r) =>
                        r.label ? (
                          <span className="font-semibold">{r.label}</span>
                        ) : (
                          <span className="text-muted">—</span>
                        ),
                    },
                  ]}
                />
              ) : (
                <p className="text-muted text-small">No rows with errors.</p>
              )}
            </div>
          ) : null}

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
              className={buttonClass('secondary')}
            >
              Download rows with errors
            </button>
          ) : null}

          {result ? (
            <div className="flex flex-col items-start gap-2">
              <Message
                notice={`${
                  result.repeated
                    ? 'This file was already imported. Nothing new was saved.'
                    : `Imported ${result.imported} rows.`
                }${result.skipped ? ` ${result.skipped} rows with errors were skipped.` : ''}`}
              />
              <TextLink href={LIST_PATH[kind]}>See the {kind}</TextLink>
            </div>
          ) : preview.validRows ? (
            <form action={commitAction} className="flex flex-col items-start gap-3">
              <input type="hidden" name="importKind" value={kind} />
              <input type="hidden" name="fileName" value={preview.fileName} />
              <input type="hidden" name="idempotencyKey" value={preview.idempotencyKey} />
              <input type="hidden" name="text" value={previewState.text ?? ''} />
              <SubmitButton pending="Importing…">
                Import {preview.validRows} {preview.validRows === 1 ? 'row' : 'rows'}
              </SubmitButton>
              <Message error={committed.error} />
            </form>
          ) : (
            <p className="text-muted">No rows can be imported yet. Fix the file and check it again.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
