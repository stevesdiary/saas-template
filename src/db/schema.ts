// src/db/schema.ts
// All tables in one file. drizzle-kit reads this directly, which sidesteps
// the CJS/.js resolver conflict that per-file cross-imports trigger.
// Grouped by domain with clear section banners. Split into folders only if
// this file genuinely becomes unwieldy (hundreds of tables), and if you do,
// drive drizzle-kit with a tsx loader rather than plain require.
import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  jsonb,
  boolean,
  bigint,
  pgEnum,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

// ── Tenants ──────────────────────────────────────────────────────────────
export const tenantStatus = pgEnum('tenant_status', ['trial', 'active', 'past_due', 'suspended']);

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 160 }).notNull(),
  slug: varchar('slug', { length: 80 }).notNull().unique(),
  status: tenantStatus('status').notNull().default('trial'),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Users ────────────────────────────────────────────────────────────────
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 320 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  fullName: varchar('full_name', { length: 160 }).notNull(),
  phone: varchar('phone', { length: 32 }),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Memberships (user ↔ tenant, with role) ───────────────────────────────
// RBAC reads role from here, never from the user record.
export const memberRole = pgEnum('member_role', ['owner', 'admin', 'staff', 'member']);

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    role: memberRole('role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('memberships_tenant_user_idx').on(t.tenantId, t.userId)],
);

// ── Refresh tokens (rotating; store hash only) ───────────────────────────
// Every token carries a familyId shared across a rotation chain. Replaying a
// token that was already rotated (revoked) signals theft, so the whole family
// is revoked at once. See AuthService.refresh.
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull().defaultRandom(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedByHash: varchar('replaced_by_hash', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('refresh_tokens_family_idx').on(t.familyId)],
);

// ── Payments ─────────────────────────────────────────────────────────────
export const paymentStatus = pgEnum('payment_status', ['pending', 'success', 'failed', 'abandoned']);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'restrict' }),
    provider: varchar('provider', { length: 40 }).notNull().default('paystack'),
    reference: varchar('reference', { length: 120 }).notNull().unique(),
    // Money as integer minor units (kobo). Floats are for physics, not finance.
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('NGN'),
    status: paymentStatus('status').notNull().default('pending'),
    customerEmail: varchar('customer_email', { length: 320 }).notNull(),
    providerPayload: jsonb('provider_payload').$type<Record<string, unknown>>(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('payments_tenant_idx').on(t.tenantId)],
);

// Webhook idempotency ledger: record every processed event id, skip duplicates.
export const webhookEvents = pgTable('webhook_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  provider: varchar('provider', { length: 40 }).notNull(),
  eventId: varchar('event_id', { length: 160 }).notNull().unique(),
  eventType: varchar('event_type', { length: 80 }).notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }).notNull().defaultNow(),
});
