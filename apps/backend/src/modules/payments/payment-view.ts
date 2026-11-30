import { formatUnits } from '@counterpay/core';
import type { Payment } from '../../database/schema.js';

export function paymentView(payment: Payment, usdcContract: string, explorerUrl: string) {
  return {
    id: payment.id,
    txHash: payment.txHash,
    explorerUrl: `${explorerUrl}/tx/${payment.txHash}`,
    verdict: payment.verdict,
    amount: formatUnits(payment.amountUnits),
    asset: assetLabel(payment, usdcContract),
    isUsdc: payment.assetContract === usdcContract,
    assetContract: payment.assetContract,
    from: payment.fromAddress,
    to: payment.toAddress,
    referenceSource: payment.referenceSource,
    referenceValue: payment.referenceValue,
    ledger: payment.ledger,
    ledgerClosedAt: payment.ledgerClosedAt.toISOString(),
    source: payment.source,
    checks: payment.checks,
    reviewedAt: payment.reviewedAt?.toISOString() ?? null,
  };
}

/** A name a person can act on. Another issuer's "USDC" is never called USDC. */
export function assetLabel(payment: Payment, usdcContract: string): string {
  if (payment.assetContract === usdcContract) return 'USDC';
  if (payment.assetCode === 'USDC') return 'counterfeit USDC';
  return payment.assetCode ?? 'another asset';
}
