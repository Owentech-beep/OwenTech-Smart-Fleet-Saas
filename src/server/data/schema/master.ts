// Master data (M2): locations, customers, subcontractors, vehicles, trailers, drivers, documents,
// odometer readings, asset status events and import batches. Plan: docs/planning/features/M2-master-data.md.
// Row-level security, revoked DELETE and the append-only triggers are in db/migrations/0002_master_data.sql.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  AVAILABILITIES,
  CONTAINER_FITS,
  DOCUMENT_SUBJECTS,
  EMPLOYMENTS,
  IMPORT_KINDS,
  LOCATION_KINDS,
  OWNERSHIPS,
  PROVINCES,
  ROLLBACK_REASONS,
  SOURCE_TYPES,
  STATUS_EVENT_KINDS,
  TRAILER_TYPES,
  VEHICLE_KINDS,
} from '../../../domain/master-data';
import { organisations, users } from './tenancy';

const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

const tenant = () => ({
  organisationId: uuid('organisation_id')
    .notNull()
    .references(() => organisations.id),
  id: uuid('id').notNull().defaultRandom(),
});

const stamps = () => ({
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: tstz('created_at').notNull().defaultNow(),
  updatedAt: tstz('updated_at').notNull().defaultNow(),
});

/** Records are archived, never deleted (DELETE is revoked from the app roles). */
const archive = () => ({
  archivedAt: tstz('archived_at'),
  archivedBy: uuid('archived_by').references(() => users.id),
  archiveReason: text('archive_reason'),
});

const list = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

// ---- Parties ----------------------------------------------------------------------------------

export const subcontractors = pgTable(
  'subcontractors',
  {
    ...tenant(),
    name: text('name').notNull(),
    companyNumber: text('company_number'),
    vatNumber: text('vat_number'),
    contactName: text('contact_name'),
    phone: text('phone'),
    email: text('email'),
    notes: text('notes'),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    uniqueIndex('subcontractors_org_name')
      .on(t.organisationId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    check('subcontractors_name_length', sql`char_length(${t.name}) between 1 and 120`),
  ],
);

export const customers = pgTable(
  'customers',
  {
    ...tenant(),
    name: text('name').notNull(),
    accountCode: text('account_code'),
    vatNumber: text('vat_number'),
    billingAddress: text('billing_address'),
    contactName: text('contact_name'),
    phone: text('phone'),
    email: text('email'),
    notes: text('notes'),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    uniqueIndex('customers_org_name')
      .on(t.organisationId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    uniqueIndex('customers_org_account_code')
      .on(t.organisationId, sql`lower(${t.accountCode})`)
      .where(sql`${t.archivedAt} is null and ${t.accountCode} is not null`),
    check('customers_name_length', sql`char_length(${t.name}) between 1 and 120`),
  ],
);

// ---- Locations --------------------------------------------------------------------------------

export const locations = pgTable(
  'locations',
  {
    ...tenant(),
    kind: text('kind', { enum: LOCATION_KINDS }).notNull(),
    name: text('name').notNull(),
    code: text('code'),
    addressLine1: text('address_line1'),
    addressLine2: text('address_line2'),
    suburb: text('suburb'),
    city: text('city'),
    province: text('province', { enum: PROVINCES }),
    /** ISO 3166-1 alpha-2. Border posts and cross-border sites can be outside South Africa. */
    country: text('country').notNull().default('ZA'),
    postalCode: text('postal_code'),
    /** Typed in by a person. Never geocoded, never estimated. */
    latitude: numeric('latitude', { precision: 9, scale: 6 }),
    longitude: numeric('longitude', { precision: 9, scale: 6 }),
    customerId: uuid('customer_id'),
    /** Set on rows added from the starter list, so adding the list twice adds nothing. */
    starterKey: text('starter_key'),
    notes: text('notes'),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.customerId],
      foreignColumns: [customers.organisationId, customers.id],
    }),
    unique('locations_org_starter_key').on(t.organisationId, t.starterKey),
    uniqueIndex('locations_org_kind_name')
      .on(t.organisationId, t.kind, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    index('locations_org_customer_idx').on(t.organisationId, t.customerId),
    check('locations_kind_valid', sql`${t.kind} in (${list(LOCATION_KINDS)})`),
    check('locations_province_valid', sql`${t.province} is null or ${t.province} in (${list(PROVINCES)})`),
    check('locations_country_valid', sql`${t.country} ~ '^[A-Z]{2}$'`),
    check('locations_name_length', sql`char_length(${t.name}) between 1 and 120`),
    check('locations_customer_site', sql`(${t.kind} = 'customer_site') = (${t.customerId} is not null)`),
    check(
      'locations_coordinates',
      sql`(${t.latitude} is null) = (${t.longitude} is null)
        and (${t.latitude} is null or ${t.latitude} between -90 and 90)
        and (${t.longitude} is null or ${t.longitude} between -180 and 180)`,
    ),
  ],
);

// ---- Import batches ---------------------------------------------------------------------------

/** One confirmed CSV import. Insert-only. Holds counts, not the file or its errors. */
export const importBatches = pgTable(
  'import_batches',
  {
    ...tenant(),
    kind: text('kind', { enum: IMPORT_KINDS }).notNull(),
    fileName: text('file_name').notNull(),
    totalRows: integer('total_rows').notNull(),
    importedRows: integer('imported_rows').notNull(),
    skippedRows: integer('skipped_rows').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: tstz('created_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    unique('import_batches_org_key').on(t.organisationId, t.idempotencyKey),
    check('import_batches_kind_valid', sql`${t.kind} in (${list(IMPORT_KINDS)})`),
    check(
      'import_batches_counts',
      sql`${t.importedRows} >= 0 and ${t.skippedRows} >= 0 and ${t.importedRows} + ${t.skippedRows} = ${t.totalRows}`,
    ),
  ],
);

// ---- Vehicles and trailers --------------------------------------------------------------------

/** Registration as entered, plus the key it is matched on: upper case, letters and digits only. */
const registrationColumns = () => ({
  registration: text('registration').notNull(),
  registrationKey: text('registration_key').notNull(),
  fleetNumber: text('fleet_number'),
  make: text('make'),
  model: text('model'),
  year: smallint('year'),
  colour: text('colour'),
  vin: text('vin'),
  ownership: text('ownership', { enum: OWNERSHIPS }).notNull().default('owned'),
  subcontractorId: uuid('subcontractor_id'),
  homeDepotId: uuid('home_depot_id'),
  payloadKg: integer('payload_kg'),
  notes: text('notes'),
  /** Written only together with an asset_status_events row. */
  availability: text('availability', { enum: AVAILABILITIES }).notNull().default('available'),
  importBatchId: uuid('import_batch_id'),
});

export const vehicles = pgTable(
  'vehicles',
  {
    ...tenant(),
    ...registrationColumns(),
    kind: text('kind', { enum: VEHICLE_KINDS }).notNull(),
    gvmKg: integer('gvm_kg'),
    trackerReference: text('tracker_reference'),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.subcontractorId],
      foreignColumns: [subcontractors.organisationId, subcontractors.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.homeDepotId],
      foreignColumns: [locations.organisationId, locations.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.importBatchId],
      foreignColumns: [importBatches.organisationId, importBatches.id],
    }),
    uniqueIndex('vehicles_org_registration')
      .on(t.organisationId, t.registrationKey)
      .where(sql`${t.archivedAt} is null`),
    uniqueIndex('vehicles_org_fleet_number')
      .on(t.organisationId, sql`lower(${t.fleetNumber})`)
      .where(sql`${t.archivedAt} is null and ${t.fleetNumber} is not null`),
    check('vehicles_kind_valid', sql`${t.kind} in (${list(VEHICLE_KINDS)})`),
    check('vehicles_ownership_valid', sql`${t.ownership} in (${list(OWNERSHIPS)})`),
    check('vehicles_availability_valid', sql`${t.availability} in (${list(AVAILABILITIES)})`),
    check('vehicles_registration_key', sql`${t.registrationKey} ~ '^[A-Z0-9]{1,20}$'`),
    check(
      'vehicles_subcontractor',
      sql`(${t.ownership} = 'subcontracted') = (${t.subcontractorId} is not null)`,
    ),
    check('vehicles_year', sql`${t.year} is null or ${t.year} between 1950 and 2100`),
    check(
      'vehicles_masses',
      sql`(${t.gvmKg} is null or ${t.gvmKg} between 1 and 200000) and (${t.payloadKg} is null or ${t.payloadKg} between 1 and 200000)`,
    ),
  ],
);

export const trailers = pgTable(
  'trailers',
  {
    ...tenant(),
    ...registrationColumns(),
    trailerType: text('trailer_type', { enum: TRAILER_TYPES }).notNull(),
    axles: smallint('axles'),
    tareKg: integer('tare_kg'),
    containerFits: text('container_fits')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    reeferPower: boolean('reefer_power').notNull().default(false),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.subcontractorId],
      foreignColumns: [subcontractors.organisationId, subcontractors.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.homeDepotId],
      foreignColumns: [locations.organisationId, locations.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.importBatchId],
      foreignColumns: [importBatches.organisationId, importBatches.id],
    }),
    uniqueIndex('trailers_org_registration')
      .on(t.organisationId, t.registrationKey)
      .where(sql`${t.archivedAt} is null`),
    uniqueIndex('trailers_org_fleet_number')
      .on(t.organisationId, sql`lower(${t.fleetNumber})`)
      .where(sql`${t.archivedAt} is null and ${t.fleetNumber} is not null`),
    check('trailers_type_valid', sql`${t.trailerType} in (${list(TRAILER_TYPES)})`),
    check('trailers_ownership_valid', sql`${t.ownership} in (${list(OWNERSHIPS)})`),
    check('trailers_availability_valid', sql`${t.availability} in (${list(AVAILABILITIES)})`),
    check('trailers_registration_key', sql`${t.registrationKey} ~ '^[A-Z0-9]{1,20}$'`),
    check(
      'trailers_subcontractor',
      sql`(${t.ownership} = 'subcontracted') = (${t.subcontractorId} is not null)`,
    ),
    check('trailers_year', sql`${t.year} is null or ${t.year} between 1950 and 2100`),
    check('trailers_axles', sql`${t.axles} is null or ${t.axles} between 1 and 6`),
    check(
      'trailers_masses',
      sql`(${t.tareKg} is null or ${t.tareKg} between 1 and 100000) and (${t.payloadKg} is null or ${t.payloadKg} between 1 and 200000)`,
    ),
    check('trailers_container_fits', sql`${t.containerFits} <@ array[${list(CONTAINER_FITS)}]::text[]`),
  ],
);

// ---- Drivers ----------------------------------------------------------------------------------

/** No SA ID number (Review 02 §3.1). The link to a login arrives with PIN sign-in in M4. */
export const drivers = pgTable(
  'drivers',
  {
    ...tenant(),
    fullName: text('full_name').notNull(),
    /** Upper case. Becomes the driver's login code in M4. */
    driverCode: text('driver_code').notNull(),
    /** E.164. */
    phone: text('phone'),
    email: text('email'),
    employment: text('employment', { enum: EMPLOYMENTS }).notNull().default('employee'),
    subcontractorId: uuid('subcontractor_id'),
    homeDepotId: uuid('home_depot_id'),
    notes: text('notes'),
    importBatchId: uuid('import_batch_id'),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.subcontractorId],
      foreignColumns: [subcontractors.organisationId, subcontractors.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.homeDepotId],
      foreignColumns: [locations.organisationId, locations.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.importBatchId],
      foreignColumns: [importBatches.organisationId, importBatches.id],
    }),
    uniqueIndex('drivers_org_code')
      .on(t.organisationId, t.driverCode)
      .where(sql`${t.archivedAt} is null`),
    check('drivers_code_format', sql`${t.driverCode} ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'`),
    check('drivers_name_length', sql`char_length(${t.fullName}) between 1 and 120`),
    check('drivers_employment_valid', sql`${t.employment} in (${list(EMPLOYMENTS)})`),
    check(
      'drivers_subcontractor',
      sql`(${t.employment} = 'subcontractor') = (${t.subcontractorId} is not null)`,
    ),
    check('drivers_phone_e164', sql`${t.phone} is null or ${t.phone} ~ '^\\+[1-9][0-9]{7,14}$'`),
    check('drivers_email_lower', sql`${t.email} is null or ${t.email} = lower(${t.email})`),
  ],
);

// ---- Documents --------------------------------------------------------------------------------

export const documentTypes = pgTable(
  'document_types',
  {
    ...tenant(),
    /** Set on the system types seeded for every organisation; null on the organisation's own. */
    key: text('key'),
    name: text('name').notNull(),
    appliesTo: text('applies_to', { enum: DOCUMENT_SUBJECTS }).notNull(),
    hasNumber: boolean('has_number').notNull().default(true),
    /** Read by M3's dispatch conflict check. */
    blocksDispatchWhenExpired: boolean('blocks_dispatch_when_expired').notNull().default(false),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    unique('document_types_org_key').on(t.organisationId, t.key),
    // Target of documents' composite key, so a document's type always matches its subject.
    unique('document_types_org_id_subject').on(t.organisationId, t.id, t.appliesTo),
    uniqueIndex('document_types_org_name')
      .on(t.organisationId, t.appliesTo, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    check('document_types_subject_valid', sql`${t.appliesTo} in (${list(DOCUMENT_SUBJECTS)})`),
    check('document_types_name_length', sql`char_length(${t.name}) between 1 and 80`),
  ],
);

export const documents = pgTable(
  'documents',
  {
    ...tenant(),
    documentTypeId: uuid('document_type_id').notNull(),
    subjectKind: text('subject_kind', { enum: DOCUMENT_SUBJECTS }).notNull(),
    vehicleId: uuid('vehicle_id'),
    trailerId: uuid('trailer_id'),
    driverId: uuid('driver_id'),
    number: text('number'),
    /** Calendar dates in the organisation's time zone. */
    issuedOn: date('issued_on', { mode: 'string' }),
    expiresOn: date('expires_on', { mode: 'string' }),
    notes: text('notes'),
    /** A renewal is a new document; the old one is kept and points at it. */
    supersededById: uuid('superseded_by_id'),
    supersededAt: tstz('superseded_at'),
    /** Private storage key (Q-B: off in production until storage is approved). */
    fileKey: text('file_key'),
    fileName: text('file_name'),
    fileContentType: text('file_content_type'),
    fileSizeBytes: integer('file_size_bytes'),
    createdBy: uuid('created_by').references(() => users.id),
    ...stamps(),
    ...archive(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.documentTypeId, t.subjectKind],
      foreignColumns: [documentTypes.organisationId, documentTypes.id, documentTypes.appliesTo],
    }),
    foreignKey({
      columns: [t.organisationId, t.vehicleId],
      foreignColumns: [vehicles.organisationId, vehicles.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.trailerId],
      foreignColumns: [trailers.organisationId, trailers.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.driverId],
      foreignColumns: [drivers.organisationId, drivers.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.supersededById],
      foreignColumns: [t.organisationId, t.id],
    }),
    unique('documents_file_key').on(t.fileKey),
    index('documents_org_expires_idx').on(t.organisationId, t.expiresOn),
    index('documents_org_vehicle_idx').on(t.organisationId, t.vehicleId),
    index('documents_org_trailer_idx').on(t.organisationId, t.trailerId),
    index('documents_org_driver_idx').on(t.organisationId, t.driverId),
    check(
      'documents_one_subject',
      sql`(${t.subjectKind} = 'vehicle' and ${t.vehicleId} is not null and ${t.trailerId} is null and ${t.driverId} is null)
        or (${t.subjectKind} = 'trailer' and ${t.trailerId} is not null and ${t.vehicleId} is null and ${t.driverId} is null)
        or (${t.subjectKind} = 'driver' and ${t.driverId} is not null and ${t.vehicleId} is null and ${t.trailerId} is null)`,
    ),
    check(
      'documents_dates',
      sql`${t.issuedOn} is null or ${t.expiresOn} is null or ${t.issuedOn} <= ${t.expiresOn}`,
    ),
    check('documents_superseded', sql`(${t.supersededById} is null) = (${t.supersededAt} is null)`),
    check(
      'documents_file',
      sql`(${t.fileKey} is null) = (${t.fileName} is null)
        and (${t.fileKey} is null) = (${t.fileSizeBytes} is null)
        and (${t.fileKey} is null) = (${t.fileContentType} is null)`,
    ),
  ],
);

// ---- Append-only history ----------------------------------------------------------------------

/** Odometer history. Append-only: a wrong reading is corrected by a new one that points at it. */
export const odometerReadings = pgTable(
  'odometer_readings',
  {
    ...tenant(),
    vehicleId: uuid('vehicle_id').notNull(),
    readingKm: integer('reading_km').notNull(),
    readAt: tstz('read_at').notNull(),
    receivedAt: tstz('received_at').notNull().defaultNow(),
    sourceType: text('source_type', { enum: SOURCE_TYPES }).notNull(),
    sourceId: text('source_id'),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    idempotencyKey: text('idempotency_key').notNull(),
    /** Required when the reading is lower than the one before it. */
    rollbackReason: text('rollback_reason', { enum: ROLLBACK_REASONS }),
    /** This reading replaces that one, which is then ignored. */
    correctsId: uuid('corrects_id'),
    note: text('note'),
    isSample: boolean('is_sample').notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.vehicleId],
      foreignColumns: [vehicles.organisationId, vehicles.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.correctsId],
      foreignColumns: [t.organisationId, t.id],
    }),
    unique('odometer_readings_org_key').on(t.organisationId, t.idempotencyKey),
    // A reading can be corrected once; correct the correction to change it again.
    uniqueIndex('odometer_readings_corrects_once')
      .on(t.organisationId, t.correctsId)
      .where(sql`${t.correctsId} is not null`),
    index('odometer_readings_vehicle_idx').on(t.organisationId, t.vehicleId, t.readAt),
    check('odometer_readings_km', sql`${t.readingKm} between 0 and 9999999`),
    check('odometer_readings_source_valid', sql`${t.sourceType} in (${list(SOURCE_TYPES)})`),
    check(
      'odometer_readings_reason_valid',
      sql`${t.rollbackReason} is null or ${t.rollbackReason} in (${list(ROLLBACK_REASONS)})`,
    ),
  ],
);

/** Availability changes, archives and restores of vehicles, trailers and drivers. Append-only. */
export const assetStatusEvents = pgTable(
  'asset_status_events',
  {
    ...tenant(),
    vehicleId: uuid('vehicle_id'),
    trailerId: uuid('trailer_id'),
    driverId: uuid('driver_id'),
    kind: text('kind', { enum: STATUS_EVENT_KINDS }).notNull(),
    fromValue: text('from_value'),
    toValue: text('to_value'),
    reason: text('reason'),
    sourceType: text('source_type', { enum: SOURCE_TYPES }).notNull(),
    sourceId: text('source_id'),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    eventTime: tstz('event_time').notNull(),
    receivedTime: tstz('received_time').notNull().defaultNow(),
    idempotencyKey: text('idempotency_key').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({
      columns: [t.organisationId, t.vehicleId],
      foreignColumns: [vehicles.organisationId, vehicles.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.trailerId],
      foreignColumns: [trailers.organisationId, trailers.id],
    }),
    foreignKey({
      columns: [t.organisationId, t.driverId],
      foreignColumns: [drivers.organisationId, drivers.id],
    }),
    unique('asset_status_events_org_key').on(t.organisationId, t.idempotencyKey),
    index('asset_status_events_vehicle_idx').on(t.organisationId, t.vehicleId, t.eventTime),
    index('asset_status_events_trailer_idx').on(t.organisationId, t.trailerId, t.eventTime),
    index('asset_status_events_driver_idx').on(t.organisationId, t.driverId, t.eventTime),
    check(
      'asset_status_events_one_subject',
      sql`num_nonnulls(${t.vehicleId}, ${t.trailerId}, ${t.driverId}) = 1`,
    ),
    check('asset_status_events_kind_valid', sql`${t.kind} in (${list(STATUS_EVENT_KINDS)})`),
    check('asset_status_events_source_valid', sql`${t.sourceType} in (${list(SOURCE_TYPES)})`),
  ],
);
