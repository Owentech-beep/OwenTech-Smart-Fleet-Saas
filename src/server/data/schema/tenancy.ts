// Organisations, users, sessions, roles, memberships, invitations and the audit log (M1).
// Row-level security for every table here is in db/migrations/0001_tenancy_auth.sql (ADR 0005).
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const ORGANISATION_STATUSES = [
  'trial',
  'active',
  'past_due',
  'read_only',
  'suspended',
  'cancelled',
  'expired',
] as const;

/** The tenant root. Its own id is the tenant key. */
export const organisations = pgTable(
  'organisations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    timezone: text('timezone').notNull().default('Africa/Johannesburg'),
    status: text('status', { enum: ORGANISATION_STATUSES }).notNull().default('trial'),
    trialEndsAt: tstz('trial_ends_at').notNull(),
    createdAt: tstz('created_at').notNull().defaultNow(),
    /** Documents expiring within this many days appear in the expiring list (M2). */
    expiryWarningDays: smallint('expiry_warning_days').notNull().default(30),
  },
  (t) => [
    check('organisations_expiry_warning_days', sql`${t.expiryWarningDays} between 1 and 180`),
    check('organisations_name_length', sql`char_length(${t.name}) between 2 and 120`),
    check(
      'organisations_status_valid',
      sql`${t.status} in ('trial', 'active', 'past_due', 'read_only', 'suspended', 'cancelled', 'expired')`,
    ),
  ],
);

/**
 * People. Global, not per organisation: one person can belong to several companies.
 * Colleagues can read each other's rows, so secrets live in user_credentials and user_mfa.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    createdAt: tstz('created_at').notNull().defaultNow(),
  },
  (t) => [
    check('users_email_lower', sql`${t.email} = lower(${t.email}) and position('@' in ${t.email}) > 1`),
    check('users_name_length', sql`char_length(${t.name}) between 1 and 120`),
  ],
);

/** Password and lockout state. Only the user's own context can read it. */
export const userCredentials = pgTable('user_credentials', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  passwordHash: text('password_hash').notNull(),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: tstz('locked_until'),
  passwordChangedAt: tstz('password_changed_at').notNull().defaultNow(),
});

export const userMfa = pgTable('user_mfa', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** AES-256-GCM ciphertext of the TOTP secret. */
  secretEnc: text('secret_enc').notNull(),
  /** Null while enrolment is pending (secret shown, first code not yet confirmed). */
  enabledAt: tstz('enabled_at'),
  /** Highest TOTP time step accepted, so a code can't be used twice. */
  lastUsedStep: bigint('last_used_step', { mode: 'number' }),
  recoveryCodeHashes: text('recovery_code_hashes')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  createdAt: tstz('created_at').notNull().defaultNow(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** SHA-256 of the cookie token. The token itself is never stored. */
    tokenHash: text('token_hash').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    activeOrgId: uuid('active_org_id').references(() => organisations.id),
    createdAt: tstz('created_at').notNull().defaultNow(),
    lastSeenAt: tstz('last_seen_at').notNull().defaultNow(),
    expiresAt: tstz('expires_at').notNull(),
    /** When this session last passed a TOTP or recovery-code check. */
    mfaVerifiedAt: tstz('mfa_verified_at'),
    revokedAt: tstz('revoked_at'),
    userAgent: text('user_agent'),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const roles = pgTable(
  'roles',
  {
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id),
    id: uuid('id').notNull().defaultRandom(),
    key: text('key').notNull(),
    name: text('name').notNull(),
    permissions: text('permissions').array().notNull(),
    isSystem: boolean('is_system').notNull().default(false),
    createdAt: tstz('created_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    unique('roles_org_key').on(t.organisationId, t.key),
  ],
);

export const memberships = pgTable(
  'memberships',
  {
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id),
    id: uuid('id').notNull().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    roleId: uuid('role_id').notNull(),
    status: text('status', { enum: ['active', 'removed'] })
      .notNull()
      .default('active'),
    createdAt: tstz('created_at').notNull().defaultNow(),
    removedAt: tstz('removed_at'),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    unique('memberships_org_user').on(t.organisationId, t.userId),
    index('memberships_user_idx').on(t.userId),
    foreignKey({ columns: [t.organisationId, t.roleId], foreignColumns: [roles.organisationId, roles.id] }),
    check('memberships_status_valid', sql`${t.status} in ('active', 'removed')`),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id),
    id: uuid('id').notNull().defaultRandom(),
    email: text('email').notNull(),
    roleId: uuid('role_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    invitedBy: uuid('invited_by')
      .notNull()
      .references(() => users.id),
    expiresAt: tstz('expires_at').notNull(),
    acceptedAt: tstz('accepted_at'),
    acceptedBy: uuid('accepted_by').references(() => users.id),
    revokedAt: tstz('revoked_at'),
    createdAt: tstz('created_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    foreignKey({ columns: [t.organisationId, t.roleId], foreignColumns: [roles.organisationId, roles.id] }),
    check('invitations_email_lower', sql`${t.email} = lower(${t.email})`),
  ],
);

/** Append-only: the app roles may insert and read, never update or delete (trigger and grants). */
export const auditEvents = pgTable(
  'audit_events',
  {
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id),
    id: uuid('id').notNull().defaultRandom(),
    at: tstz('at').notNull().defaultNow(),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    action: text('action').notNull(),
    targetType: text('target_type'),
    targetId: text('target_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    ip: text('ip'),
  },
  (t) => [
    primaryKey({ columns: [t.organisationId, t.id] }),
    index('audit_events_org_at_idx').on(t.organisationId, t.at.desc()),
  ],
);
