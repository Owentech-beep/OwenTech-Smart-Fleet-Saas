// CSV import of vehicles, trailers and drivers (M2 criterion 8). Preview parses and validates every
// row and saves nothing. Import parses and validates again inside one transaction, saves the valid
// rows with source `import` and the batch ID, and is idempotent on the preview's key.
import 'server-only';
import crypto from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { parseCsv, type CsvRow } from '../../domain/csv';
import { TRAILER_TYPE_LABELS, VEHICLE_KIND_LABELS, type ImportKind } from '../../domain/master-data';
import { checkDriver, checkTrailer, checkVehicle, type Checked } from '../../domain/master-validation';
import { ConflictError, ValidationError } from '../errors';
import type { Tx } from './db';
import { insertDriver } from './drivers';
import { insertAsset } from './fleet';
import { clock, recordAudit, type RequestMeta } from './internal';
import { idempotencyKey } from './master-common';
import * as s from './schema';
import { assertCan, withTenant, type TenantContext } from './tenant';

export interface ImportColumn {
  /** CSV heading (normalised: lower case, underscores). */
  column: string;
  /** The form field the validator reads. */
  field: string;
  required?: boolean;
  example: string;
  help: string;
  /** Other headings people use for it. */
  aliases?: string[];
}

const COMMON_ASSET: ImportColumn[] = [
  {
    column: 'registration',
    field: 'registration',
    required: true,
    example: 'XX 000-000',
    help: 'Exactly as on the licence disc.',
    aliases: ['reg', 'registration_number', 'reg_no', 'registration_no'],
  },
  {
    column: 'fleet_number',
    field: 'fleetNumber',
    example: 'H12',
    help: 'Your own number for it.',
    aliases: ['fleet_no', 'fleet', 'unit_number'],
  },
];
const ASSET_TAIL: ImportColumn[] = [
  { column: 'make', field: 'make', example: 'Volvo', help: '' },
  { column: 'model', field: 'model', example: 'FH 440', help: '' },
  { column: 'year', field: 'year', example: '2021', help: 'Year of manufacture.' },
  {
    column: 'vin',
    field: 'vin',
    example: 'YV2RT40A0LB123456',
    help: 'Chassis number.',
    aliases: ['chassis', 'chassis_number', 'vin_number'],
  },
  {
    column: 'ownership',
    field: 'ownership',
    example: 'owned',
    help: 'owned, leased or subcontracted. Blank means owned.',
  },
  {
    column: 'subcontractor',
    field: 'subcontractorId',
    example: '',
    help: 'Name of the subcontractor, exactly as in SmartFleet. Needed when subcontracted.',
  },
  {
    column: 'home_depot',
    field: 'homeDepotId',
    example: 'Durban depot',
    help: 'Name of one of your depots, exactly as in SmartFleet.',
    aliases: ['depot'],
  },
  {
    column: 'payload_kg',
    field: 'payloadKg',
    example: '34000',
    help: 'Whole kilograms.',
    aliases: ['payload'],
  },
];

export const IMPORT_COLUMNS: Record<ImportKind, ImportColumn[]> = {
  vehicles: [
    ...COMMON_ASSET,
    {
      column: 'type',
      field: 'kind',
      required: true,
      example: 'truck_tractor',
      help: 'truck_tractor (horse) or rigid.',
      aliases: ['kind', 'vehicle_type'],
    },
    ...ASSET_TAIL,
    { column: 'colour', field: 'colour', example: 'White', help: '', aliases: ['color'] },
    { column: 'gvm_kg', field: 'gvmKg', example: '26000', help: 'Whole kilograms.', aliases: ['gvm'] },
    {
      column: 'tracker_reference',
      field: 'trackerReference',
      example: '',
      help: 'Your tracking company’s reference, if any.',
      aliases: ['tracker'],
    },
    { column: 'notes', field: 'notes', example: '', help: '' },
  ],
  trailers: [
    ...COMMON_ASSET,
    {
      column: 'type',
      field: 'trailerType',
      required: true,
      example: 'skeletal_40',
      help: 'tri_axle, skeletal_20, skeletal_40, skeletal_combo, interlink, superlink, tautliner, reefer, flat_deck or other.',
      aliases: ['trailer_type', 'kind'],
    },
    ...ASSET_TAIL,
    { column: 'axles', field: 'axles', example: '3', help: '1 to 6.' },
    { column: 'tare_kg', field: 'tareKg', example: '6500', help: 'Whole kilograms.', aliases: ['tare'] },
    {
      column: 'container_fits',
      field: 'containerFits',
      example: '1x40 2x20',
      help: 'Any of 1x20, 2x20, 1x40, 1x45, separated by spaces.',
    },
    {
      column: 'reefer_power',
      field: 'reeferPower',
      example: 'no',
      help: 'yes if it can power a reefer container.',
    },
    { column: 'notes', field: 'notes', example: '', help: '' },
  ],
  drivers: [
    {
      column: 'full_name',
      field: 'fullName',
      required: true,
      example: 'Sample Driver',
      help: '',
      aliases: ['name', 'driver_name'],
    },
    {
      column: 'driver_code',
      field: 'driverCode',
      required: true,
      example: 'D014',
      help: 'Unique per driver. Used to sign in to the driver app later.',
      aliases: ['code', 'employee_number', 'employee_no'],
    },
    {
      column: 'phone',
      field: 'phone',
      example: '',
      help: '10 digits (0XX XXX XXXX), or + and the country code.',
      aliases: ['cell', 'cellphone', 'mobile', 'phone_number'],
    },
    { column: 'email', field: 'email', example: '', help: '' },
    {
      column: 'employment',
      field: 'employment',
      example: 'employee',
      help: 'employee, contractor or subcontractor. Blank means employee.',
    },
    {
      column: 'subcontractor',
      field: 'subcontractorId',
      example: '',
      help: 'Needed for a subcontractor’s driver.',
    },
    { column: 'home_depot', field: 'homeDepotId', example: 'Durban depot', help: '', aliases: ['depot'] },
    { column: 'notes', field: 'notes', example: '', help: '' },
  ],
};

const valueKey = (v: string) => v.toLowerCase().replace(/[\s-]+/g, '_');

/**
 * Words operators use for vehicle and trailer types, plus the labels shown on screen. Ambiguous
 * words are left out on purpose and get an error instead of a guess: "truck" (a horse or a
 * rigid?) and "skeletal" (20 ft or 40 ft?).
 */
const VALUE_ALIASES: Record<string, string> = {
  ...Object.fromEntries(
    [...Object.entries(VEHICLE_KIND_LABELS), ...Object.entries(TRAILER_TYPE_LABELS)].flatMap(
      ([value, label]) => [
        [value, value],
        [valueKey(label), value],
      ],
    ),
  ),
  horse: 'truck_tractor',
  triaxle: 'tri_axle',
  skel_20: 'skeletal_20',
  skel_40: 'skeletal_40',
  link: 'interlink',
  taut_liner: 'tautliner',
  flatdeck: 'flat_deck',
};

export interface ImportRowResult {
  row: number;
  ok: boolean;
  /** Registration or driver code and name, to recognise the row. */
  label: string;
  errors: { column: string; message: string }[];
  warnings: string[];
  /** The row as uploaded, only for rows with errors (for the skipped-rows file). */
  values?: Record<string, string>;
}

export interface ImportPreview {
  kind: ImportKind;
  fileName: string;
  /** Pass back to `commitImport`, so a repeated submit imports once. */
  idempotencyKey: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  rows: ImportRowResult[];
  unknownColumns: string[];
  missingColumns: string[];
}

function assertCanImport(ctx: TenantContext, kind: ImportKind): void {
  assertCan(ctx, 'fleet.manage');
  if (kind === 'drivers') assertCan(ctx, 'drivers.pii.view');
}

function fileNameOf(raw: string): string {
  const name = raw.split(/[\\/]/).pop()?.trim() || 'import.csv';
  return name.slice(0, 120);
}

interface Lookups {
  depots: Map<string, string>;
  subcontractors: Map<string, string>;
  /** Active registration keys or driver codes already in use. */
  taken: Set<string>;
}

const nameKey = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ');

async function loadLookups(tx: Tx, kind: ImportKind): Promise<Lookups> {
  const depots = await tx
    .select({ id: s.locations.id, name: s.locations.name })
    .from(s.locations)
    .where(and(eq(s.locations.kind, 'depot'), isNull(s.locations.archivedAt)));
  const subs = await tx
    .select({ id: s.subcontractors.id, name: s.subcontractors.name })
    .from(s.subcontractors)
    .where(isNull(s.subcontractors.archivedAt));
  let taken: string[];
  if (kind === 'drivers')
    taken = (
      await tx.select({ k: s.drivers.driverCode }).from(s.drivers).where(isNull(s.drivers.archivedAt))
    ).map((r) => r.k);
  else {
    const t = kind === 'vehicles' ? s.vehicles : s.trailers;
    taken = (await tx.select({ k: t.registrationKey }).from(t).where(isNull(t.archivedAt))).map((r) => r.k);
  }
  return {
    depots: new Map(depots.map((d) => [nameKey(d.name), d.id])),
    subcontractors: new Map(subs.map((d) => [nameKey(d.name), d.id])),
    taken: new Set(taken),
  };
}

/** True when every required column holds the template's example value. */
function isTemplateExample(
  columns: ImportColumn[],
  byHeading: Map<string, ImportColumn>,
  row: CsvRow,
): boolean {
  const byColumn = new Map<string, string>();
  for (const [heading, value] of Object.entries(row.values)) {
    const col = byHeading.get(heading);
    if (col) byColumn.set(col.column, value.trim());
  }
  return columns.filter((c) => c.required).every((c) => c.example && byColumn.get(c.column) === c.example);
}

type Validated = { row: CsvRow; result: ImportRowResult; checked: Checked<unknown> };

/** Parse and validate the whole file against what is already saved. Pure apart from the lookups. */
function validateFile(kind: ImportKind, text: string, lookups: Lookups) {
  const parsed = parseCsv(text);
  if (!parsed.ok) throw new ValidationError(parsed.error, { file: parsed.error });
  const columns = IMPORT_COLUMNS[kind];
  const byHeading = new Map<string, ImportColumn>();
  for (const c of columns) for (const h of [c.column, ...(c.aliases ?? [])]) byHeading.set(h, c);
  const unknownColumns = parsed.headers.filter((h) => !byHeading.has(h));
  const present = new Set(parsed.headers.map((h) => byHeading.get(h)?.column).filter(Boolean));
  const missingColumns = columns.filter((c) => c.required && !present.has(c.column)).map((c) => c.column);
  if (missingColumns.length) {
    const msg = `The file needs ${missingColumns.length === 1 ? 'a column' : 'columns'} headed ${missingColumns.join(', ')}. Download the template to see the headings.`;
    throw new ValidationError(msg, { file: msg });
  }

  const seenInFile = new Map<string, number>();
  const validated: Validated[] = parsed.rows.map((row) => {
    const errors: { column: string; message: string }[] = [];
    const form: Record<string, string> = {};
    const columnOfField = new Map<string, string>();
    for (const [heading, value] of Object.entries(row.values)) {
      const col = byHeading.get(heading);
      if (!col) continue;
      columnOfField.set(col.field, col.column);
      let v = value;
      if (col.field === 'kind' || col.field === 'trailerType') v = VALUE_ALIASES[valueKey(value)] ?? value;
      if (col.field === 'homeDepotId' && v) {
        const id = lookups.depots.get(nameKey(v));
        if (!id)
          errors.push({
            column: col.column,
            message: `No active depot called “${v}”. Add it first, or leave this blank.`,
          });
        v = id ?? '';
      }
      if (col.field === 'subcontractorId' && v) {
        const id = lookups.subcontractors.get(nameKey(v));
        if (!id)
          errors.push({
            column: col.column,
            message: `No active subcontractor called “${v}”. Add it first.`,
          });
        v = id ?? '';
      }
      form[col.field] = v;
    }
    // The template's example row, left in by mistake, would otherwise import as a real record.
    if (isTemplateExample(columns, byHeading, row))
      errors.push({ column: columns[0]!.column, message: 'This is the template’s example row. Delete it.' });
    const checked: Checked<unknown> =
      kind === 'vehicles' ? checkVehicle(form) : kind === 'trailers' ? checkTrailer(form) : checkDriver(form);
    if (!checked.ok)
      for (const [field, message] of Object.entries(checked.errors)) {
        const column =
          columnOfField.get(field) ?? IMPORT_COLUMNS[kind].find((c) => c.field === field)?.column ?? field;
        if (!errors.some((e) => e.column === column)) errors.push({ column, message });
      }

    // Duplicates: within the file and against active records.
    let key = '';
    let label = '';
    if (checked.ok) {
      const v = checked.value as {
        registrationKey?: string;
        registration?: string;
        driverCode?: string;
        fullName?: string;
      };
      key = (kind === 'drivers' ? v.driverCode : v.registrationKey) ?? '';
      label = kind === 'drivers' ? `${v.driverCode} ${v.fullName}` : v.registration!;
    } else {
      label = (
        kind === 'drivers' ? `${form.driverCode ?? ''} ${form.fullName ?? ''}` : (form.registration ?? '')
      ).trim();
    }
    const keyColumn = kind === 'drivers' ? 'driver_code' : 'registration';
    if (key) {
      if (lookups.taken.has(key))
        errors.push({
          column: keyColumn,
          message:
            kind === 'drivers'
              ? 'An active driver already has this code.'
              : `An active ${kind === 'vehicles' ? 'vehicle' : 'trailer'} already has this registration.`,
        });
      const earlier = seenInFile.get(key);
      if (earlier) errors.push({ column: keyColumn, message: `Same as row ${earlier} of this file.` });
      else seenInFile.set(key, row.row);
    }
    const ok = errors.length === 0;
    return {
      row,
      checked,
      result: {
        row: row.row,
        ok,
        label,
        errors,
        warnings: checked.warnings,
        ...(ok ? {} : { values: row.values }),
      },
    };
  });
  return { validated, unknownColumns, missingColumns };
}

export async function previewImport(
  ctx: TenantContext,
  kind: ImportKind,
  input: { fileName: string; text: string },
): Promise<ImportPreview> {
  assertCanImport(ctx, kind);
  return withTenant(ctx, async (tx) => {
    const lookups = await loadLookups(tx, kind);
    const { validated, unknownColumns, missingColumns } = validateFile(kind, input.text, lookups);
    const rows = validated.map((v) => v.result);
    return {
      kind,
      fileName: fileNameOf(input.fileName),
      idempotencyKey: crypto.randomUUID(),
      totalRows: rows.length,
      validRows: rows.filter((r) => r.ok).length,
      errorRows: rows.filter((r) => !r.ok).length,
      rows,
      unknownColumns,
      missingColumns,
    };
  });
}

export interface ImportResult {
  batchId: string;
  imported: number;
  skipped: number;
  /** True when this key had already been imported: nothing new was saved. */
  repeated: boolean;
}

export async function commitImport(
  ctx: TenantContext,
  kind: ImportKind,
  input: { fileName: string; text: string; idempotencyKey: string },
  meta: RequestMeta = {},
): Promise<ImportResult> {
  assertCanImport(ctx, kind);
  const key = idempotencyKey(input.idempotencyKey);
  return withTenant(ctx, async (tx) => {
    // One import per company and kind at a time, so two can't both pass the duplicate check.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`import:${ctx.orgId}:${kind}`}))`);
    const [done] = await tx.select().from(s.importBatches).where(eq(s.importBatches.idempotencyKey, key));
    if (done)
      return { batchId: done.id, imported: done.importedRows, skipped: done.skippedRows, repeated: true };

    const lookups = await loadLookups(tx, kind);
    const { validated } = validateFile(kind, input.text, lookups);
    const good = validated.filter((v) => v.result.ok);
    if (!good.length)
      throw new ConflictError(
        'No rows can be imported. Fix the rows with errors and try again.',
        'nothing_to_import',
      );

    const [batch] = await tx
      .insert(s.importBatches)
      .values({
        organisationId: ctx.orgId,
        kind,
        fileName: fileNameOf(input.fileName),
        totalRows: validated.length,
        importedRows: good.length,
        skippedRows: validated.length - good.length,
        idempotencyKey: key,
        createdBy: ctx.userId ?? null,
        createdAt: clock.now(),
      })
      .returning({ id: s.importBatches.id });
    const batchId = batch!.id;
    for (const v of good) {
      if (!v.checked.ok) continue;
      const value = v.checked.value as never;
      if (kind === 'drivers') await insertDriver(tx, ctx, value, { importBatchId: batchId });
      else
        await insertAsset(tx, ctx, kind === 'vehicles' ? 'vehicle' : 'trailer', value, {
          sourceType: 'import',
          importBatchId: batchId,
        });
    }
    await recordAudit(tx, ctx.orgId, {
      actorUserId: ctx.userId ?? null,
      action: `import.${kind}`,
      targetType: 'import_batch',
      targetId: batchId,
      details: {
        fileName: fileNameOf(input.fileName),
        imported: good.length,
        skipped: validated.length - good.length,
      },
      ip: meta.ip,
    });
    return { batchId, imported: good.length, skipped: validated.length - good.length, repeated: false };
  });
}

/** The template: headings, then one example row. */
export function importTemplate(kind: ImportKind): { headers: string[]; example: string[] } {
  const cols = IMPORT_COLUMNS[kind];
  return { headers: cols.map((c) => c.column), example: cols.map((c) => c.example) };
}
