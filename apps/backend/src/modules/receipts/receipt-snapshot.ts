import { formatUnits } from '@counterpay/core';
import type { Payment, ReceiptSnapshot, Sale } from '../../database/schema.js';

export function receiptSnapshot(sale: Sale, payment: Payment, businessName: string): ReceiptSnapshot {
  return {
    receiptNumber: `RCT-${sale.saleCode.slice(3)}`,
    businessName,
    saleCode: sale.saleCode,
    merchantReference: sale.merchantReference,
    description: sale.description,
    amountRequested: formatUnits(sale.amountUnits),
    amountReceived: formatUnits(payment.amountUnits),
    surplus: formatUnits(payment.amountUnits - sale.amountUnits),
    assetCode: sale.assetCode,
    assetIssuer: sale.assetIssuer,
    paidAt: payment.ledgerClosedAt.toISOString(),
    paymentReference: sale.paymentRef.toString(),
    sender: payment.fromAddress,
    recipient: payment.toAddress,
    txHash: payment.txHash,
    ledger: payment.ledger,
    network: sale.network,
  };
}
