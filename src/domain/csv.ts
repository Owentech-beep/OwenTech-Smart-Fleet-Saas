// CSV reading and writing for imports (M2). RFC 4180 quoting, UTF-8 with or without BOM, comma or
// semicolon delimiter (Excel on South African regional settings often saves with semicolons).

export const CSV_MAX_BYTES = 1024 * 1024;
export const CSV_MAX_ROWS = 1000;

export interface CsvRow {
  /** The row number a spreadsheet shows: the header is row 1, so the first data row is 2. */
  row: number;
  values: Record<string, string>;
}

export type CsvResult =
  { ok: true; headers: string[]; rows: CsvRow[]; delimiter: ',' | ';' } | { ok: false; error: string };

/** `Fleet number` and `fleet_number` both become `fleet_number`. */
export function normaliseHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function detectDelimiter(text: string): ',' | ';' {
  let commas = 0;
  let semicolons = 0;
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === '\n' || ch === '\r')) break;
    else if (!quoted && ch === ',') commas++;
    else if (!quoted && ch === ';') semicolons++;
  }
  return semicolons > commas ? ';' : ',';
}

/** Split into records of raw cells, with the line each record starts on. */
function records(text: string, delimiter: string): { line: number; cells: string[] }[] | string {
  const out: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let startLine = 1;
  let afterQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          afterQuote = true;
        }
      } else {
        if (ch === '\n') line++;
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell.trim() === '' && !afterQuote) {
      quoted = true;
      cell = '';
    } else if (ch === delimiter) {
      cells.push(cell);
      cell = '';
      afterQuote = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      cells.push(cell);
      out.push({ line: startLine, cells });
      cells = [];
      cell = '';
      afterQuote = false;
      line++;
      startLine = line;
    } else if (afterQuote) {
      if (ch.trim() !== '')
        return `Row ${startLine}: text after a closing quote. Check the quotes in that row.`;
    } else {
      cell += ch;
    }
  }
  if (quoted) return `Row ${startLine}: a quote is opened and never closed.`;
  if (cell !== '' || cells.length > 0) {
    cells.push(cell);
    out.push({ line: startLine, cells });
  }
  return out;
}

export function parseCsv(
  text: string,
  { maxRows = CSV_MAX_ROWS, maxBytes = CSV_MAX_BYTES }: { maxRows?: number; maxBytes?: number } = {},
): CsvResult {
  if (new TextEncoder().encode(text).length > maxBytes)
    return {
      ok: false,
      error: `The file is larger than ${Math.round(maxBytes / 1024)} KB. Split it into smaller files.`,
    };
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text.includes('\uFFFD'))
    return { ok: false, error: 'The file isn’t UTF-8 text. In Excel, save it as “CSV UTF-8”.' };
  const delimiter = detectDelimiter(text);
  const parsed = records(text, delimiter);
  if (typeof parsed === 'string') return { ok: false, error: parsed };
  const nonEmpty = parsed.filter((r) => r.cells.some((c) => c.trim() !== ''));
  const [head, ...body] = nonEmpty;
  if (!head) return { ok: false, error: 'The file is empty.' };
  const headers = head.cells.map(normaliseHeader);
  const seen = new Set<string>();
  for (const h of headers) {
    if (!h) return { ok: false, error: 'Every column needs a heading in the first row.' };
    if (seen.has(h)) return { ok: false, error: `The heading “${h}” appears twice.` };
    seen.add(h);
  }
  if (body.length === 0) return { ok: false, error: 'The file has headings but no rows.' };
  if (body.length > maxRows)
    return {
      ok: false,
      error: `The file has ${body.length} rows; the limit is ${maxRows}. Split it into smaller files.`,
    };
  const rows: CsvRow[] = [];
  for (const r of body) {
    if (r.cells.length > headers.length && r.cells.slice(headers.length).some((c) => c.trim() !== ''))
      return { ok: false, error: `Row ${r.line} has more cells than there are headings.` };
    const values: Record<string, string> = {};
    headers.forEach((h, i) => (values[h] = (r.cells[i] ?? '').trim()));
    rows.push({ row: r.line, values });
  }
  return { ok: true, headers, rows, delimiter };
}

/**
 * A cell that a spreadsheet would run as a formula (starts with = + - @, tab or carriage return)
 * gets a leading apostrophe, so opening an exported file can't run anything.
 */
export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n') + '\r\n';
}
