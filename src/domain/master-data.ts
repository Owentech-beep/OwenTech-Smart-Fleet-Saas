// Value lists and labels for master data (M2). Shared by the schema, the data layer and the pages,
// so a value can't exist in one and not the others. Pure: no server or database imports.

export const LOCATION_KINDS = [
  'depot',
  'terminal',
  'empty_depot',
  'customer_site',
  'border_post',
  'weighbridge',
] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];
export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  depot: 'Depot',
  terminal: 'Terminal',
  empty_depot: 'Empty depot',
  customer_site: 'Customer site',
  border_post: 'Border post',
  weighbridge: 'Weighbridge',
};

/** South Africa's nine provinces, by their common abbreviations. */
export const PROVINCES = ['EC', 'FS', 'GP', 'KZN', 'LP', 'MP', 'NC', 'NW', 'WC'] as const;
export type Province = (typeof PROVINCES)[number];
export const PROVINCE_NAMES: Record<Province, string> = {
  EC: 'Eastern Cape',
  FS: 'Free State',
  GP: 'Gauteng',
  KZN: 'KwaZulu-Natal',
  LP: 'Limpopo',
  MP: 'Mpumalanga',
  NC: 'Northern Cape',
  NW: 'North West',
  WC: 'Western Cape',
};

export const OWNERSHIPS = ['owned', 'leased', 'subcontracted'] as const;
export type Ownership = (typeof OWNERSHIPS)[number];
export const OWNERSHIP_LABELS: Record<Ownership, string> = {
  owned: 'Owned',
  leased: 'Leased',
  subcontracted: 'Subcontracted',
};

/** Set by people (or, from M4, by the critical-defect policy). Archived is separate: archived_at. */
export const AVAILABILITIES = ['available', 'in_maintenance', 'out_of_service'] as const;
export type Availability = (typeof AVAILABILITIES)[number];
// "Operational", not "Available": a truck on a trip is operational but not free to load (Owen, 20 Dec 2026).
export const AVAILABILITY_LABELS: Record<Availability, string> = {
  available: 'Operational',
  in_maintenance: 'In maintenance',
  out_of_service: 'Out of service',
};

export const VEHICLE_KINDS = ['truck_tractor', 'rigid'] as const;
export type VehicleKind = (typeof VEHICLE_KINDS)[number];
export const VEHICLE_KIND_LABELS: Record<VehicleKind, string> = {
  truck_tractor: 'Truck-tractor (horse)',
  rigid: 'Rigid truck',
};

export const TRAILER_TYPES = [
  'tri_axle',
  'skeletal_20',
  'skeletal_40',
  'skeletal_combo',
  'interlink',
  'superlink',
  'tautliner',
  'reefer',
  'flat_deck',
  'other',
] as const;
export type TrailerType = (typeof TRAILER_TYPES)[number];
export const TRAILER_TYPE_LABELS: Record<TrailerType, string> = {
  tri_axle: 'Tri-axle',
  skeletal_20: 'Skeletal 20 ft',
  skeletal_40: 'Skeletal 40 ft',
  skeletal_combo: 'Skeletal combo (2 × 20 or 1 × 40)',
  interlink: 'Interlink',
  superlink: 'Superlink',
  tautliner: 'Tautliner',
  reefer: 'Reefer',
  flat_deck: 'Flat deck',
  other: 'Other',
};

/** Container loads a trailer can carry, read by M3's equipment-fit check. */
export const CONTAINER_FITS = ['1x20', '2x20', '1x40', '1x45'] as const;
export type ContainerFit = (typeof CONTAINER_FITS)[number];
export const CONTAINER_FIT_LABELS: Record<ContainerFit, string> = {
  '1x20': 'One 20 ft',
  '2x20': 'Two 20 ft',
  '1x40': 'One 40 ft',
  '1x45': 'One 45 ft',
};

export const EMPLOYMENTS = ['employee', 'contractor', 'subcontractor'] as const;
export type Employment = (typeof EMPLOYMENTS)[number];
export const EMPLOYMENT_LABELS: Record<Employment, string> = {
  employee: 'Employee',
  contractor: 'Contractor',
  subcontractor: 'Subcontractor’s driver',
};

export const DOCUMENT_SUBJECTS = ['driver', 'vehicle', 'trailer'] as const;
export type DocumentSubject = (typeof DOCUMENT_SUBJECTS)[number];
export const DOCUMENT_SUBJECT_LABELS: Record<DocumentSubject, string> = {
  driver: 'Driver',
  vehicle: 'Vehicle',
  trailer: 'Trailer',
};

export const SOURCE_TYPES = ['web', 'import', 'driver_app', 'system'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];
export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  web: 'Office',
  import: 'Import',
  driver_app: 'Driver app',
  system: 'System',
};

export const ROLLBACK_REASONS = ['meter_replaced', 'meter_reset'] as const;
export type RollbackReason = (typeof ROLLBACK_REASONS)[number];
export const ROLLBACK_REASON_LABELS: Record<RollbackReason, string> = {
  meter_replaced: 'Odometer replaced',
  meter_reset: 'Odometer reset or rolled over',
};

export const STATUS_EVENT_KINDS = ['availability_changed', 'archived', 'restored'] as const;
export type StatusEventKind = (typeof STATUS_EVENT_KINDS)[number];

export const IMPORT_KINDS = ['vehicles', 'trailers', 'drivers'] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];

/**
 * The editable starter list of South African container terminals (approved by Owen, 20 Dec 2026).
 * Names, city and province only: no coordinates, which would have to be verified first.
 */
export const STARTER_TERMINALS: readonly {
  key: string;
  name: string;
  city: string;
  province: Province;
}[] = [
  { key: 'za_dct_pier1', name: 'Durban Container Terminal Pier 1', city: 'Durban', province: 'KZN' },
  { key: 'za_dct_pier2', name: 'Durban Container Terminal Pier 2', city: 'Durban', province: 'KZN' },
  { key: 'za_ctct', name: 'Cape Town Container Terminal', city: 'Cape Town', province: 'WC' },
  { key: 'za_ngqura', name: 'Ngqura Container Terminal', city: 'Gqeberha', province: 'EC' },
  { key: 'za_pect', name: 'Port Elizabeth Container Terminal', city: 'Gqeberha', province: 'EC' },
  { key: 'za_richards_bay', name: 'Richards Bay', city: 'Richards Bay', province: 'KZN' },
  { key: 'za_city_deep', name: 'City Deep Container Terminal', city: 'Johannesburg', province: 'GP' },
];

/**
 * Document types every organisation starts with. Each company decides which apply to it and
 * whether an expired one should block dispatch; SmartFleet doesn't decide what the law requires.
 */
export const SYSTEM_DOCUMENT_TYPES: readonly {
  key: string;
  name: string;
  appliesTo: DocumentSubject;
  hasNumber: boolean;
  blocksDispatchWhenExpired: boolean;
}[] = [
  {
    key: 'driving_licence',
    name: 'Driving licence',
    appliesTo: 'driver',
    hasNumber: true,
    blocksDispatchWhenExpired: true,
  },
  {
    key: 'prdp',
    name: 'Professional driving permit (PrDP)',
    appliesTo: 'driver',
    hasNumber: true,
    blocksDispatchWhenExpired: true,
  },
  {
    key: 'medical_certificate',
    name: 'Medical certificate',
    appliesTo: 'driver',
    hasNumber: false,
    blocksDispatchWhenExpired: false,
  },
  {
    key: 'vehicle_licence_disc',
    name: 'Licence disc',
    appliesTo: 'vehicle',
    hasNumber: true,
    blocksDispatchWhenExpired: true,
  },
  {
    key: 'vehicle_roadworthy',
    name: 'Roadworthy certificate or COF',
    appliesTo: 'vehicle',
    hasNumber: true,
    blocksDispatchWhenExpired: true,
  },
  {
    key: 'vehicle_insurance',
    name: 'Insurance',
    appliesTo: 'vehicle',
    hasNumber: true,
    blocksDispatchWhenExpired: false,
  },
  {
    key: 'vehicle_cross_border_permit',
    name: 'Cross-border permit',
    appliesTo: 'vehicle',
    hasNumber: true,
    blocksDispatchWhenExpired: false,
  },
  {
    key: 'trailer_licence_disc',
    name: 'Licence disc',
    appliesTo: 'trailer',
    hasNumber: true,
    blocksDispatchWhenExpired: true,
  },
  {
    key: 'trailer_roadworthy',
    name: 'Roadworthy certificate or COF',
    appliesTo: 'trailer',
    hasNumber: true,
    blocksDispatchWhenExpired: true,
  },
];

/** Countries offered for places (SADC neighbours for cross-border work). ISO 3166 alpha-2. */
export const COUNTRY_NAMES: Record<string, string> = {
  ZA: 'South Africa',
  BW: 'Botswana',
  LS: 'Lesotho',
  MZ: 'Mozambique',
  NA: 'Namibia',
  SZ: 'Eswatini',
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
  CD: 'DR Congo',
  MW: 'Malawi',
};
