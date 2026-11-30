import { describe, expect, it } from 'vitest';
import {
  isSettling,
  verifyTransfer,
  type ObservedTransfer,
  type SaleRequest,
  type VerificationContext,
} from '../src/index.js';

const USDC = 'C_USDC';
const created = new Date('2026-12-01T10:00:00Z');
const expires = new Date('2026-12-01T10:15:00Z');
const at = (iso: string) => new Date(iso);

const sale = (over: Partial<SaleRequest> = {}): SaleRequest => ({
  id: 'sale-1',
  paymentRef: 42n,
  amountUnits: 100_000_000n,
  assetContract: USDC,
  destination: 'G_MERCHANT',
  status: 'pending',
  createdAt: created,
  expiresAt: expires,
  ...over,
});
const transfer = (over: Partial<ObservedTransfer> = {}): ObservedTransfer => ({
  txHash: 'abc',
  succeeded: true,
  assetContract: USDC,
  toAddress: 'G_MERCHANT',
  amountUnits: 100_000_000n,
  ledgerClosedAt: at('2026-12-01T10:05:00Z'),
  references: [{ source: 'muxed', value: 42n }],
  ...over,
});
const run = (
  t: Partial<ObservedTransfer> = {},
  s: Partial<SaleRequest> = {},
  c: Partial<VerificationContext> = {},
) => verifyTransfer(transfer(t), { sales: [sale(s)], hashAlreadySettled: false, ...c });

describe('verifyTransfer', () => {
  it('accepts an exact payment with every check passing', () => {
    const result = run();
    expect(result).toMatchObject({ verdict: 'VALID', saleId: 'sale-1', surplusUnits: 0n });
    expect(result.checks.map((c) => c.id)).toEqual([
      'status', 'asset', 'reference', 'recipient', 'hash_unused',
      'not_paid', 'before_expiry', 'sale_open', 'after_creation', 'amount',
    ]);
    expect(result.checks.every((c) => c.passed)).toBe(true);
  });

  it('accepts an overpayment and records the surplus', () => {
    expect(run({ amountUnits: 100_000_001n })).toMatchObject({
      verdict: 'VALID_OVERPAID',
      surplusUnits: 1n,
    });
  });

  it.each([
    ['UNDERPAID', { amountUnits: 99_999_999n }, {}],
    ['WRONG_ASSET', { assetContract: 'C_FAKE_USDC' }, {}],
    ['WRONG_ASSET', { assetContract: null }, {}],
    ['WRONG_RECIPIENT', { toAddress: 'G_OTHER' }, {}],
    ['TX_FAILED', { succeeded: false }, {}],
    ['LATE', { ledgerClosedAt: at('2026-12-01T10:15:00.001Z') }, {}],
    ['LATE', { ledgerClosedAt: at('2026-12-01T10:16:00Z') }, { status: 'expired' as const }],
    ['SALE_CLOSED', {}, { status: 'cancelled' as const }],
    ['SALE_CLOSED', {}, { status: 'expired' as const }],
    ['BEFORE_SALE', { ledgerClosedAt: at('2026-12-01T09:58:59.999Z') }, {}],
    ['DUPLICATE', {}, { status: 'paid' as const }],
  ])('rejects with %s', (verdict, t, s) => {
    const result = run(t, s);
    expect(result.verdict).toBe(verdict);
    expect(isSettling(result.verdict)).toBe(false);
    expect(result.surplusUnits).toBe(0n);
  });

  it('accepts a payment in the final instant', () => {
    expect(run({ ledgerClosedAt: expires }).verdict).toBe('VALID');
  });

  it('allows small clock drift before creation', () => {
    expect(run({ ledgerClosedAt: at('2026-12-01T09:59:00Z') }).verdict).toBe('VALID');
  });

  it('rejects a hash that already settled a sale', () => {
    expect(run({}, {}, { hashAlreadySettled: true }).verdict).toBe('DUPLICATE');
  });

  it('never matches on amount and address alone', () => {
    expect(run({ references: [] })).toMatchObject({ verdict: 'UNMATCHED', saleId: null });
    expect(run({ references: [{ source: 'muxed', value: 43n }] }).verdict).toBe('UNMATCHED');
  });

  it('refuses to choose when the references name two sales', () => {
    const result = verifyTransfer(
      transfer({
        references: [
          { source: 'muxed', value: 42n },
          { source: 'memo_id', value: 43n },
        ],
      }),
      { sales: [sale(), sale({ id: 'sale-2', paymentRef: 43n })], hashAlreadySettled: false },
    );
    expect(result).toMatchObject({ verdict: 'UNMATCHED', saleId: null });
  });

  it('ignores an unrelated memo beside a valid muxed reference', () => {
    expect(
      run({
        references: [
          { source: 'muxed', value: 42n },
          { source: 'memo_text', value: 7n },
        ],
      }),
    ).toMatchObject({ verdict: 'VALID', referenceSource: 'muxed' });
  });

  it('reports the first failure but records every check', () => {
    const result = run({ amountUnits: 1n, assetContract: 'C_FAKE' });
    expect(result.verdict).toBe('WRONG_ASSET');
    expect(result.checks.filter((c) => !c.passed).map((c) => c.id)).toEqual(['asset', 'amount']);
  });
});
