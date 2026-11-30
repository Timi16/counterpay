import { SALE_STATUSES, SETTLING_VERDICTS, VERDICTS, type Check } from '@counterpay/core';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  pgView,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date', precision: 3 });
const units = (name: string) => bigint(name, { mode: 'bigint' });

export const saleStatus = pgEnum('sale_status', SALE_STATUSES);
export const paymentVerdict = pgEnum('payment_verdict', VERDICTS);
export const paymentSource = pgEnum('payment_source', ['rpc', 'horizon_diagnostic']);
export const reconciliationResult = pgEnum('reconciliation_result', [
  'matched',
  'mismatch',
  'not_found',
  'unavailable',
]);

// ---- Login (columns are defined by Better Auth) ----

export const authUsers = pgTable('auth_users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: text('id').primaryKey(),
    expiresAt: at('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
  },
  (t) => [index('auth_sessions_user_idx').on(t.userId)],
);

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: at('access_token_expires_at'),
    refreshTokenExpiresAt: at('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index('auth_accounts_user_idx').on(t.userId)],
);

export const authVerifications = pgTable(
  'auth_verifications',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: at('expires_at').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index('auth_verifications_identifier_idx').on(t.identifier)],
);

/** When codes were asked for, by a hash of the address, to limit how often. */
export const codeRequests = pgTable(
  'code_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    addressHash: text('address_hash').notNull(),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [index('code_requests_idx').on(t.addressHash, t.at)],
);

// ---- Merchants ----

export const merchants = pgTable('merchants', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => authUsers.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  defaultAddress: text('default_address'),
  timezone: text('timezone').notNull().default('UTC'),
  defaultExpiryMinutes: integer('default_expiry_minutes').notNull().default(15),
  createdAt: at('created_at').notNull().defaultNow(),
});

/** Addresses a merchant has proven control of by signing a message. */
export const provenAddresses = pgTable('proven_addresses', {
  address: text('address').primaryKey(),
  merchantId: uuid('merchant_id')
    .notNull()
    .references(() => merchants.id),
  provenAt: at('proven_at').notNull().defaultNow(),
});

export const addressChallenges = pgTable(
  'address_challenges',
  {
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    address: text('address').notNull(),
    message: text('message').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (t) => [unique('address_challenges_merchant_address').on(t.merchantId, t.address)],
);

// ---- Sales and payments ----

export const sales = pgTable(
  'sales',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    saleCode: text('sale_code').notNull().unique(),
    paymentRef: bigint('payment_ref', { mode: 'bigint' }).notNull().unique(),
    checkoutToken: text('checkout_token').notNull().unique(),
    idempotencyKey: text('idempotency_key'),
    network: text('network').notNull(),
    amountUnits: units('amount_units').notNull(),
    assetCode: text('asset_code').notNull(),
    assetIssuer: text('asset_issuer').notNull(),
    assetContract: text('asset_contract').notNull(),
    destination: text('destination').notNull(),
    merchantReference: text('merchant_reference'),
    description: text('description'),
    status: saleStatus('status').notNull().default('pending'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    closedAt: at('closed_at'),
    settledPaymentId: uuid('settled_payment_id')
      .unique()
      .references((): AnyPgColumn => payments.id),
    settledTxHash: text('settled_tx_hash'),
    receivedUnits: units('received_units'),
    surplusUnits: units('surplus_units'),
    paidAt: at('paid_at'),
  },
  (t) => [
    uniqueIndex('sales_settled_hash_unique').on(t.network, t.settledTxHash),
    unique('sales_idempotency').on(t.merchantId, t.idempotencyKey),
    index('sales_merchant_created_idx').on(t.merchantId, t.createdAt),
    index('sales_merchant_paid_idx').on(t.merchantId, t.paidAt),
    index('sales_destination_idx').on(t.destination),
    index('sales_open_idx').on(t.expiresAt).where(sql`${t.status} = 'pending'`),
    check('sales_amount_positive', sql`${t.amountUnits} > 0`),
    check('sales_reference_positive', sql`${t.paymentRef} > 0`),
    check('sales_expiry_after_creation', sql`${t.expiresAt} > ${t.createdAt}`),
    // A sale is Paid exactly when it has a settled payment and its evidence.
    check(
      'sales_paid_has_evidence',
      sql`case when ${t.status} = 'paid'
        then ${t.settledPaymentId} is not null and ${t.settledTxHash} is not null
          and ${t.paidAt} is not null and ${t.surplusUnits} is not null
          and ${t.receivedUnits} is not null and ${t.receivedUnits} >= ${t.amountUnits}
          and ${t.paidAt} <= ${t.expiresAt}
        else ${t.settledPaymentId} is null and ${t.settledTxHash} is null
          and ${t.paidAt} is null and ${t.receivedUnits} is null
        end`,
    ),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    saleId: uuid('sale_id').references((): AnyPgColumn => sales.id),
    network: text('network').notNull(),
    eventId: text('event_id').notNull(),
    source: paymentSource('source').notNull(),
    txHash: text('tx_hash').notNull(),
    operationIndex: integer('operation_index').notNull(),
    ledger: integer('ledger').notNull(),
    ledgerClosedAt: at('ledger_closed_at').notNull(),
    fromAddress: text('from_address').notNull(),
    toAddress: text('to_address').notNull(),
    referenceSource: text('reference_source'),
    referenceValue: text('reference_value'),
    assetContract: text('asset_contract'),
    /** Code shown to people. The contract decides what the asset is. */
    assetCode: text('asset_code'),
    amountUnits: units('amount_units').notNull(),
    verdict: paymentVerdict('verdict').notNull().default('PENDING'),
    checks: jsonb('checks').$type<Check[]>().notNull().default([]),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: at('next_attempt_at').notNull().defaultNow(),
    firstSeenAt: at('first_seen_at').notNull().defaultNow(),
    verifiedAt: at('verified_at'),
    /** Hides the payment from the merchant's queue. Never affects a sale or a total. */
    reviewedAt: at('reviewed_at'),
  },
  (t) => [
    unique('payments_event_unique').on(t.network, t.eventId),
    index('payments_sale_idx').on(t.saleId),
    index('payments_hash_idx').on(t.txHash),
    index('payments_to_idx').on(t.toAddress),
    index('payments_waiting_idx').on(t.nextAttemptAt).where(sql`${t.verdict} = 'PENDING'`),
    // Horizon diagnostics can explain a failure but never justify a settlement.
    check(
      'payments_diagnostic_never_valid',
      sql`${t.source} = 'rpc' or ${t.verdict} not in ('PENDING', 'VALID', 'VALID_OVERPAID')`,
    ),
  ],
);

export interface ReceiptSnapshot {
  receiptNumber: string;
  businessName: string;
  saleCode: string;
  merchantReference: string | null;
  description: string | null;
  amountRequested: string;
  amountReceived: string;
  surplus: string;
  assetCode: string;
  assetIssuer: string;
  paidAt: string;
  paymentReference: string;
  sender: string;
  recipient: string;
  txHash: string;
  ledger: number;
  network: string;
}

export const receipts = pgTable('receipts', {
  id: uuid('id').primaryKey().defaultRandom(),
  saleId: uuid('sale_id')
    .notNull()
    .unique()
    .references(() => sales.id),
  receiptNumber: text('receipt_number').notNull().unique(),
  publicToken: text('public_token').notNull().unique(),
  snapshot: jsonb('snapshot').$type<ReceiptSnapshot>().notNull(),
  issuedAt: at('issued_at').notNull().defaultNow(),
});

// ---- Operations ----

export const watcherState = pgTable('watcher_state', {
  network: text('network').primaryKey(),
  cursor: text('cursor').notNull(),
  /** Every ledger that closed at or before this time has been fully read. */
  processedClosedAt: at('processed_closed_at'),
  processedLedger: integer('processed_ledger').notNull(),
  haltedReason: text('halted_reason'),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export const reconciliations = pgTable(
  'reconciliation_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    saleId: uuid('sale_id')
      .notNull()
      .references(() => sales.id),
    runAt: at('run_at').notNull().defaultNow(),
    result: reconciliationResult('result').notNull(),
    differences: jsonb('differences')
      .$type<{ field: string; sale: string; chain: string }[]>()
      .notNull()
      .default([]),
  },
  (t) => [index('reconciliation_sale_idx').on(t.saleId, t.runAt)],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id'),
    saleId: uuid('sale_id'),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    before: jsonb('before'),
    after: jsonb('after'),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [index('audit_sale_idx').on(t.saleId, t.at)],
);

/**
 * The only source for confirmed totals, summaries and CSV amounts.
 * A sale counts only if it is Paid and its payment holds a settling verdict.
 */
export const confirmedSales = pgView('confirmed_sales').as((qb) =>
  qb
    .select({
      saleId: sql<string>`${sales.id}`.as('sale_id'),
      merchantId: sales.merchantId,
      saleCode: sales.saleCode,
      amountUnits: sales.amountUnits,
      receivedUnits: sales.receivedUnits,
      surplusUnits: sales.surplusUnits,
      paidAt: sales.paidAt,
      txHash: sql<string>`${payments.txHash}`.as('confirmed_tx_hash'),
    })
    .from(sales)
    .innerJoin(payments, eq(payments.id, sales.settledPaymentId))
    .where(
      and(
        eq(sales.status, 'paid'),
        eq(payments.source, 'rpc'),
        inArray(payments.verdict, [...SETTLING_VERDICTS]),
        eq(payments.txHash, sales.settledTxHash),
      ),
    ),
);

export type Sale = typeof sales.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Merchant = typeof merchants.$inferSelect;
