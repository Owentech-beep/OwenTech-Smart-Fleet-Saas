// Field-by-field checks for master-data input, shared by forms and CSV imports so both give the
// same messages. Input is what a form or CSV cell holds: strings. Output is typed values, or a
// message per field. References (depot, subcontractor, customer) arrive here already resolved to IDs.

import { isIsoDate, parseSaDate } from './dates';
import { checkDriverCode, checkEmail, checkRegistration, normalisePhone, vinWarning } from './identifiers';
import {
  CONTAINER_FITS,
  DOCUMENT_SUBJECTS,
  EMPLOYMENTS,
  LOCATION_KINDS,
  OWNERSHIPS,
  PROVINCES,
  TRAILER_TYPES,
  VEHICLE_KINDS,
  type ContainerFit,
  type DocumentSubject,
  type Employment,
  type LocationKind,
  type Ownership,
  type Province,
  type TrailerType,
  type VehicleKind,
} from './master-data';

export type FieldErrors = Record<string, string>;
export type Checked<T> =
  { ok: true; value: T; warnings: string[] } | { ok: false; errors: FieldErrors; warnings: string[] };

type Raw = Readonly<Record<string, string | undefined>>;

/** Collects errors and warnings while reading fields. */
class Reader {
  errors: FieldErrors = {};
  warnings: string[] = [];
  constructor(private readonly raw: Raw) {}

  private get(name: string): string {
    return (this.raw[name] ?? '').trim();
  }

  fail(name: string, message: string): null {
    this.errors[name] ??= message;
    return null;
  }

  /** Trimmed, inner whitespace collapsed (unless multiline). Empty → null. */
  text(name: string, label: string, opts: { required?: boolean; max?: number; multiline?: boolean } = {}) {
    const { required = false, max = 120, multiline = false } = opts;
    let v = this.get(name);
    if (!multiline) v = v.replace(/\s+/g, ' ');
    else v = v.replace(/\r\n/g, '\n');
    if (!v) return required ? this.fail(name, `Enter the ${label}.`) : null;
    if (v.length > max) return this.fail(name, `The ${label} can be at most ${max} characters.`);
    return v;
  }

  choice<T extends string>(name: string, label: string, options: readonly T[], fallback?: T): T | null {
    const v = this.get(name)
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    if (!v) return fallback ?? this.fail(name, `Choose the ${label}.`);
    return (options as readonly string[]).includes(v)
      ? (v as T)
      : this.fail(name, `Choose a valid ${label}.`);
  }

  /** Whole numbers. Accepts `34000`, `34 000`, `34,000` and `34.000` (thousands separators). */
  int(name: string, label: string, min: number, max: number): number | null {
    const v = this.get(name).replace(/\s/g, '');
    if (!v) return null;
    let digits: string | null = null;
    if (/^\d+$/.test(v)) digits = v;
    else if (/^\d{1,3}([,.]\d{3})+$/.test(v)) digits = v.replace(/[,.]/g, '');
    if (digits === null) return this.fail(name, `Enter the ${label} as a whole number.`);
    const n = Number(digits);
    if (n < min || n > max)
      return this.fail(
        name,
        `The ${label} must be between ${min.toLocaleString('en-ZA')} and ${max.toLocaleString('en-ZA')}.`,
      );
    return n;
  }

  decimal(name: string, label: string, min: number, max: number): string | null {
    const v = this.get(name).replace(',', '.');
    if (!v) return null;
    if (!/^-?\d{1,3}(\.\d{1,6})?$/.test(v))
      return this.fail(name, `Enter the ${label} in decimal degrees, like -29.858680.`);
    const n = Number(v);
    if (n < min || n > max) return this.fail(name, `The ${label} must be between ${min} and ${max}.`);
    return v;
  }

  date(name: string, label: string): string | null {
    const v = this.get(name);
    if (!v) return null;
    const iso = parseSaDate(v);
    return iso ?? this.fail(name, `Enter the ${label} as a date, like 2027-01-31 or 31/01/2027.`);
  }

  phone(name: string): string | null {
    const v = this.get(name);
    if (!v) return null;
    const r = normalisePhone(v);
    return 'value' in r ? r.value : this.fail(name, r.error);
  }

  email(name: string): string | null {
    const v = this.get(name);
    if (!v) return null;
    const r = checkEmail(v);
    return 'value' in r ? r.value : this.fail(name, r.error);
  }

  /** An ID chosen from a list, already resolved. Empty → null. */
  id(name: string): string | null {
    const v = this.get(name);
    if (!v) return null;
    return /^[0-9a-f-]{36}$/i.test(v) ? v.toLowerCase() : this.fail(name, 'Choose from the list.');
  }

  bool(name: string): boolean {
    return ['on', 'true', 'yes', 'y', '1'].includes(this.get(name).toLowerCase());
  }

  done<T>(value: T): Checked<T> {
    return Object.keys(this.errors).length
      ? { ok: false, errors: this.errors, warnings: this.warnings }
      : { ok: true, value, warnings: this.warnings };
  }
}

const NOTES_MAX = 2000;
const thisYear = () => new Date().getUTCFullYear();

// ---- Parties and places -----------------------------------------------------------------------

export interface PartyInput {
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  vatNumber: string | null;
  notes: string | null;
}

function party(r: Reader): PartyInput {
  return {
    name: r.text('name', 'name', { required: true })!,
    contactName: r.text('contactName', 'contact name'),
    phone: r.phone('phone'),
    email: r.email('email'),
    vatNumber: r.text('vatNumber', 'VAT number', { max: 20 }),
    notes: r.text('notes', 'notes', { max: NOTES_MAX, multiline: true }),
  };
}

export interface CustomerInput extends PartyInput {
  accountCode: string | null;
  billingAddress: string | null;
}

export function checkCustomer(raw: Raw): Checked<CustomerInput> {
  const r = new Reader(raw);
  return r.done({
    ...party(r),
    accountCode: r.text('accountCode', 'account code', { max: 30 }),
    billingAddress: r.text('billingAddress', 'billing address', { max: 500, multiline: true }),
  });
}

export interface SubcontractorInput extends PartyInput {
  companyNumber: string | null;
}

export function checkSubcontractor(raw: Raw): Checked<SubcontractorInput> {
  const r = new Reader(raw);
  return r.done({
    ...party(r),
    companyNumber: r.text('companyNumber', 'company registration number', { max: 30 }),
  });
}

export interface LocationInput {
  kind: LocationKind;
  name: string;
  code: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  suburb: string | null;
  city: string | null;
  province: Province | null;
  country: string;
  postalCode: string | null;
  latitude: string | null;
  longitude: string | null;
  customerId: string | null;
  notes: string | null;
}

export function checkLocation(raw: Raw): Checked<LocationInput> {
  const r = new Reader(raw);
  const kind = r.choice('kind', 'type of place', LOCATION_KINDS);
  const country = (raw.country ?? '').trim().toUpperCase() || 'ZA';
  if (!/^[A-Z]{2}$/.test(country)) r.fail('country', 'Choose the country.');
  const provinceRaw = (raw.province ?? '').trim().toUpperCase();
  let province: Province | null = null;
  if (provinceRaw) {
    if ((PROVINCES as readonly string[]).includes(provinceRaw)) province = provinceRaw as Province;
    else r.fail('province', 'Choose a province.');
  } else if (country === 'ZA') r.fail('province', 'Choose the province.');
  const latitude = r.decimal('latitude', 'latitude', -90, 90);
  const longitude = r.decimal('longitude', 'longitude', -180, 180);
  if ((latitude === null) !== (longitude === null) && !r.errors.latitude && !r.errors.longitude)
    r.fail(latitude === null ? 'latitude' : 'longitude', 'Enter both latitude and longitude, or neither.');
  const customerId = r.id('customerId');
  if (kind === 'customer_site' && !customerId && !r.errors.customerId)
    r.fail('customerId', 'Choose the customer.');
  return r.done({
    kind: kind!,
    name: r.text('name', 'name', { required: true })!,
    code: r.text('code', 'short code', { max: 20 }),
    addressLine1: r.text('addressLine1', 'address', { max: 200 }),
    addressLine2: r.text('addressLine2', 'address line 2', { max: 200 }),
    suburb: r.text('suburb', 'suburb', { max: 80 }),
    city: r.text('city', 'town or city', { max: 80 }),
    province: country === 'ZA' ? province : null,
    country,
    postalCode: r.text('postalCode', 'postal code', { max: 10 }),
    latitude,
    longitude,
    customerId: kind === 'customer_site' ? customerId : null,
    notes: r.text('notes', 'notes', { max: NOTES_MAX, multiline: true }),
  });
}

// ---- Vehicles and trailers --------------------------------------------------------------------

interface AssetInput {
  registration: string;
  registrationKey: string;
  fleetNumber: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  colour: string | null;
  vin: string | null;
  ownership: Ownership;
  subcontractorId: string | null;
  homeDepotId: string | null;
  payloadKg: number | null;
  notes: string | null;
}

function asset(r: Reader, raw: Raw): AssetInput {
  const reg = checkRegistration(raw.registration ?? '');
  if ('error' in reg) r.fail('registration', reg.error);
  const ownership = r.choice('ownership', 'ownership', OWNERSHIPS, 'owned')!;
  const subcontractorId = r.id('subcontractorId');
  if (ownership === 'subcontracted' && !subcontractorId && !r.errors.subcontractorId)
    r.fail('subcontractorId', 'Choose the subcontractor.');
  const vin = r.text('vin', 'VIN', { max: 30 })?.toUpperCase() ?? null;
  const warning = vin ? vinWarning(vin) : null;
  if (warning) r.warnings.push(warning);
  return {
    registration: 'value' in reg ? reg.value : '',
    registrationKey: 'key' in reg ? reg.key : '',
    fleetNumber: r.text('fleetNumber', 'fleet number', { max: 20 }),
    make: r.text('make', 'make', { max: 60 }),
    model: r.text('model', 'model', { max: 60 }),
    year: r.int('year', 'year', 1950, thisYear() + 1),
    colour: r.text('colour', 'colour', { max: 30 }),
    vin,
    ownership,
    subcontractorId: ownership === 'subcontracted' ? subcontractorId : null,
    homeDepotId: r.id('homeDepotId'),
    payloadKg: r.int('payloadKg', 'payload (kg)', 1, 200_000),
    notes: r.text('notes', 'notes', { max: NOTES_MAX, multiline: true }),
  };
}

export interface VehicleInput extends AssetInput {
  kind: VehicleKind;
  gvmKg: number | null;
  trackerReference: string | null;
}

export function checkVehicle(raw: Raw): Checked<VehicleInput> {
  const r = new Reader(raw);
  return r.done({
    ...asset(r, raw),
    kind: r.choice('kind', 'vehicle type', VEHICLE_KINDS)!,
    gvmKg: r.int('gvmKg', 'GVM (kg)', 1, 200_000),
    trackerReference: r.text('trackerReference', 'tracker reference', { max: 60 }),
  });
}

export interface TrailerInput extends AssetInput {
  trailerType: TrailerType;
  axles: number | null;
  tareKg: number | null;
  containerFits: ContainerFit[];
  reeferPower: boolean;
}

/** `containerFits` is a comma- or space-separated list (`1x20, 2x20`); forms send it joined. */
export function checkTrailer(raw: Raw): Checked<TrailerInput> {
  const r = new Reader(raw);
  const fits = (raw.containerFits ?? '')
    .toLowerCase()
    .replace(/×/g, 'x')
    .split(/[\s,;|]+/)
    .filter(Boolean);
  const bad = fits.filter((f) => !(CONTAINER_FITS as readonly string[]).includes(f));
  if (bad.length) r.fail('containerFits', `Container loads can be ${CONTAINER_FITS.join(', ')}.`);
  return r.done({
    ...asset(r, raw),
    trailerType: r.choice('trailerType', 'trailer type', TRAILER_TYPES)!,
    axles: r.int('axles', 'number of axles', 1, 6),
    tareKg: r.int('tareKg', 'tare (kg)', 1, 100_000),
    containerFits: [...new Set(fits)].filter((f): f is ContainerFit => !bad.includes(f)),
    reeferPower: r.bool('reeferPower'),
  });
}

// ---- Drivers ----------------------------------------------------------------------------------

export interface DriverInput {
  fullName: string;
  driverCode: string;
  phone: string | null;
  email: string | null;
  employment: Employment;
  subcontractorId: string | null;
  homeDepotId: string | null;
  notes: string | null;
}

export function checkDriver(raw: Raw): Checked<DriverInput> {
  const r = new Reader(raw);
  const code = checkDriverCode(raw.driverCode ?? '');
  if ('error' in code) r.fail('driverCode', code.error);
  const employment = r.choice('employment', 'employment', EMPLOYMENTS, 'employee')!;
  const subcontractorId = r.id('subcontractorId');
  if (employment === 'subcontractor' && !subcontractorId && !r.errors.subcontractorId)
    r.fail('subcontractorId', 'Choose the subcontractor.');
  return r.done({
    fullName: r.text('fullName', 'full name', { required: true })!,
    driverCode: 'value' in code ? code.value : '',
    phone: r.phone('phone'),
    email: r.email('email'),
    employment,
    subcontractorId: employment === 'subcontractor' ? subcontractorId : null,
    homeDepotId: r.id('homeDepotId'),
    notes: r.text('notes', 'notes', { max: NOTES_MAX, multiline: true }),
  });
}

// ---- Documents --------------------------------------------------------------------------------

export interface DocumentTypeInput {
  name: string;
  appliesTo: DocumentSubject;
  hasNumber: boolean;
  blocksDispatchWhenExpired: boolean;
}

export function checkDocumentType(raw: Raw): Checked<DocumentTypeInput> {
  const r = new Reader(raw);
  return r.done({
    name: r.text('name', 'name', { required: true, max: 80 })!,
    appliesTo: r.choice('appliesTo', 'what it applies to', DOCUMENT_SUBJECTS)!,
    hasNumber: r.bool('hasNumber'),
    blocksDispatchWhenExpired: r.bool('blocksDispatchWhenExpired'),
  });
}

export interface DocumentInput {
  documentTypeId: string;
  number: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  notes: string | null;
}

export function checkDocument(raw: Raw): Checked<DocumentInput> {
  const r = new Reader(raw);
  const documentTypeId = r.id('documentTypeId');
  if (!documentTypeId && !r.errors.documentTypeId) r.fail('documentTypeId', 'Choose the type of document.');
  const issuedOn = r.date('issuedOn', 'issue date');
  const expiresOn = r.date('expiresOn', 'expiry date');
  if (issuedOn && expiresOn && isIsoDate(issuedOn) && issuedOn > expiresOn)
    r.fail('expiresOn', 'The expiry date is before the issue date.');
  return r.done({
    documentTypeId: documentTypeId ?? '',
    number: r.text('number', 'document number', { max: 40 }),
    issuedOn,
    expiresOn,
    notes: r.text('notes', 'notes', { max: NOTES_MAX, multiline: true }),
  });
}
