import type { ReferenceCandidate, ReferenceSource } from './reference.js';

export const VERDICTS = [
  'PENDING',
  'VALID',
  'VALID_OVERPAID',
  'UNDERPAID',
  'WRONG_ASSET',
  'WRONG_RECIPIENT',
  'TX_FAILED',
  'LATE',
  'SALE_CLOSED',
  'BEFORE_SALE',
  'DUPLICATE',
  'UNMATCHED',
  'NEEDS_REVIEW',
] as const;
export type Verdict = (typeof VERDICTS)[number];

export const SETTLING_VERDICTS = ['VALID', 'VALID_OVERPAID'] as const satisfies readonly Verdict[];

/** Verdicts that mean the customer tried to pay this sale and got it wrong. */
export const FAILED_ATTEMPT_VERDICTS = [
  'UNDERPAID',
  'WRONG_ASSET',
  'WRONG_RECIPIENT',
  'TX_FAILED',
] as const satisfies readonly Verdict[];

export const SALE_STATUSES = ['pending', 'paid', 'expired', 'failed', 'cancelled'] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

/** How far before sale creation a ledger may close, to allow for clock drift. */
export const CLOCK_DRIFT_MS = 60_000;

/** A transfer read from the chain. */
export interface ObservedTransfer {
  txHash: string;
  succeeded: boolean;
  /** Contract ID of the asset that arrived. Null when it has none we can name. */
  assetContract: string | null;
  /** Base `G...` account, never `M...`. */
  toAddress: string;
  amountUnits: bigint;
  ledgerClosedAt: Date;
  references: ReferenceCandidate[];
}

/** What the sale asked for. */
export interface SaleRequest {
  id: string;
  paymentRef: bigint;
  amountUnits: bigint;
  assetContract: string;
  destination: string;
  status: SaleStatus;
  createdAt: Date;
  expiresAt: Date;
}

export interface Check {
  id: string;
  label: string;
  passed: boolean;
  expected?: string;
  actual?: string;
}

export interface VerificationResult {
  verdict: Exclude<Verdict, 'PENDING' | 'NEEDS_REVIEW'>;
  /** The sale this payment names, if exactly one. */
  saleId: string | null;
  referenceSource: ReferenceSource | null;
  checks: Check[];
  surplusUnits: bigint;
}

export interface VerificationContext {
  /** Sales whose reference equals any of the transfer's references. */
  sales: SaleRequest[];
  /** True when this transaction hash already settled some sale. */
  hashAlreadySettled: boolean;
}

/**
 * Judges one transfer against the sale it names.
 *
 * Every check that can run is run and recorded. The verdict is the first
 * failure, in order. A sale is payable only if no check fails.
 */
export function verifyTransfer(
  transfer: ObservedTransfer,
  context: VerificationContext,
): VerificationResult {
  const matches = context.sales.filter((sale) =>
    transfer.references.some((ref) => ref.value === sale.paymentRef),
  );
  const sale = matches.length === 1 ? matches[0]! : null;
  const referenceSource = sale
    ? transfer.references.find((ref) => ref.value === sale.paymentRef)!.source
    : null;

  const checks: Check[] = [];
  let verdict: VerificationResult['verdict'] | null = null;
  const check = (
    failure: VerificationResult['verdict'],
    id: string,
    label: string,
    passed: boolean,
    expected?: string,
    actual?: string,
  ) => {
    checks.push({
      id,
      label,
      passed,
      ...(expected !== undefined && { expected }),
      ...(actual !== undefined && { actual }),
    });
    if (!passed) verdict ??= failure;
  };

  check('TX_FAILED', 'status', 'Transaction succeeded', transfer.succeeded);

  if (!sale) {
    check(
      'UNMATCHED',
      'reference',
      'Reference names exactly one sale',
      false,
      'one sale',
      matches.length === 0 ? 'no sale' : `${matches.length} sales`,
    );
    return { verdict: verdict!, saleId: null, referenceSource, checks, surplusUnits: 0n };
  }

  check(
    'WRONG_ASSET',
    'asset',
    'Asset is the requested USDC',
    transfer.assetContract === sale.assetContract,
    sale.assetContract,
    transfer.assetContract ?? 'other asset',
  );
  check(
    'UNMATCHED',
    'reference',
    'Reference names exactly one sale',
    true,
    sale.paymentRef.toString(),
    sale.paymentRef.toString(),
  );
  check(
    'WRONG_RECIPIENT',
    'recipient',
    'Paid to the sale address',
    transfer.toAddress === sale.destination,
    sale.destination,
    transfer.toAddress,
  );
  check(
    'DUPLICATE',
    'hash_unused',
    'Transaction has not settled a sale',
    !context.hashAlreadySettled,
  );
  check('DUPLICATE', 'not_paid', 'Sale is not already paid', sale.status !== 'paid');

  const closed = transfer.ledgerClosedAt.getTime();
  check(
    'LATE',
    'before_expiry',
    'Closed before expiry',
    closed <= sale.expiresAt.getTime(),
    sale.expiresAt.toISOString(),
    transfer.ledgerClosedAt.toISOString(),
  );
  check(
    'SALE_CLOSED',
    'sale_open',
    'Sale is open',
    sale.status === 'pending',
    'pending',
    sale.status,
  );
  check(
    'BEFORE_SALE',
    'after_creation',
    'Closed after the sale was created',
    closed >= sale.createdAt.getTime() - CLOCK_DRIFT_MS,
    sale.createdAt.toISOString(),
    transfer.ledgerClosedAt.toISOString(),
  );
  check(
    'UNDERPAID',
    'amount',
    'Amount covers the sale',
    transfer.amountUnits >= sale.amountUnits,
    sale.amountUnits.toString(),
    transfer.amountUnits.toString(),
  );

  const surplus = transfer.amountUnits - sale.amountUnits;
  return {
    verdict: verdict ?? (surplus > 0n ? 'VALID_OVERPAID' : 'VALID'),
    saleId: sale.id,
    referenceSource,
    checks,
    surplusUnits: verdict === null && surplus > 0n ? surplus : 0n,
  };
}

export function isSettling(verdict: Verdict): verdict is (typeof SETTLING_VERDICTS)[number] {
  return (SETTLING_VERDICTS as readonly Verdict[]).includes(verdict);
}
