import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { isSettling, referenceCandidates, verifyTransfer, type Verdict } from '@counterpay/core';
import { and, asc, eq, inArray, lte, sql } from 'drizzle-orm';
import { DB, type Db } from '../database/database.module.js';
import { auditLog, merchants, payments, receipts, sales, type Payment } from '../database/schema.js';
import { receiptSnapshot } from '../modules/receipts/receipt-snapshot.js';
import { RpcService } from '../stellar/rpc.service.js';
import type { ChainTransaction } from '../stellar/types.js';

const BATCH = 25;

/**
 * Judges stored payments against the chain and settles sales.
 * This is the only class that can mark a sale Paid, and only the worker loads it.
 */
@Injectable()
export class VerifierService {
  private readonly logger = new Logger(VerifierService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly rpc: RpcService,
  ) {}

  async tick(now = new Date()): Promise<void> {
    const waiting = await this.db
      .select()
      .from(payments)
      .where(and(eq(payments.verdict, 'PENDING'), lte(payments.nextAttemptAt, now)))
      .orderBy(asc(payments.ledger), asc(payments.eventId))
      .limit(BATCH);

    for (const payment of waiting) {
      try {
        await this.judge(payment);
      } catch (error) {
        // One bad payment must not hold up the rest.
        this.logger.error(`Could not verify ${payment.txHash}: ${String(error)}`);
        await this.retryLater(payment);
      }
    }
  }

  private async judge(payment: Payment): Promise<void> {
    const transaction = await this.rpc.transaction(payment.txHash);
    if (transaction.status === 'NOT_FOUND') {
      if (payment.ledger < transaction.oldestLedger) await this.needsReview(payment);
      else await this.retryLater(payment);
      return;
    }
    await this.settle(payment, transaction);
  }

  private async settle(
    seen: Payment,
    transaction: Exclude<ChainTransaction, { status: 'NOT_FOUND' }>,
  ): Promise<void> {
    const succeeded = transaction.status === 'SUCCESS';
    const transfer = transaction.transfers.find(
      (t) =>
        t.operationIndex === seen.operationIndex &&
        t.assetContract === seen.assetContract &&
        t.to === seen.toAddress &&
        t.amountUnits === seen.amountUnits,
    );
    if (succeeded && !transfer) {
      // The event and the transaction disagree. Never guess with money.
      await this.needsReview(seen);
      return;
    }
    const references = referenceCandidates(transfer?.toMuxedId ?? null, transaction.memo);

    const verdict = await this.db.transaction(async (tx): Promise<Verdict | null> => {
      // Serialise everything that concerns this transaction hash.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${seen.txHash}, 0))`);
      const [payment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.id, seen.id))
        .for('update');
      if (!payment || payment.verdict !== 'PENDING') return null;

      const candidates = references.length
        ? await tx
            .select()
            .from(sales)
            .where(
              and(
                eq(sales.network, payment.network),
                inArray(
                  sales.paymentRef,
                  references.map((ref) => ref.value),
                ),
              ),
            )
            .orderBy(sales.id)
            .for('update')
        : [];
      const settled = await tx
        .select({ id: sales.id })
        .from(sales)
        .where(and(eq(sales.network, payment.network), eq(sales.settledTxHash, payment.txHash)));

      const result = verifyTransfer(
        {
          txHash: payment.txHash,
          succeeded,
          assetContract: payment.assetContract,
          toAddress: payment.toAddress,
          amountUnits: payment.amountUnits,
          ledgerClosedAt: transaction.closedAt,
          references,
        },
        { sales: candidates, hashAlreadySettled: settled.length > 0 },
      );
      const reference = references.find((ref) => ref.source === result.referenceSource);
      const [judged] = await tx
        .update(payments)
        .set({
          verdict: result.verdict,
          checks: result.checks,
          saleId: result.saleId,
          referenceSource: result.referenceSource,
          ...(reference && { referenceValue: reference.value.toString() }),
          ledgerClosedAt: transaction.closedAt,
          verifiedAt: new Date(),
        })
        .where(eq(payments.id, payment.id))
        .returning();

      if (!isSettling(result.verdict)) return result.verdict;

      const sale = candidates.find((candidate) => candidate.id === result.saleId)!;
      const [paid] = await tx
        .update(sales)
        .set({
          status: 'paid',
          settledPaymentId: payment.id,
          settledTxHash: payment.txHash,
          receivedUnits: payment.amountUnits,
          surplusUnits: result.surplusUnits,
          paidAt: transaction.closedAt,
          closedAt: new Date(),
        })
        .where(eq(sales.id, sale.id))
        .returning();
      const [merchant] = await tx
        .select({ name: merchants.name })
        .from(merchants)
        .where(eq(merchants.id, sale.merchantId));
      const snapshot = receiptSnapshot(paid!, judged!, merchant!.name);
      await tx.insert(receipts).values({
        saleId: sale.id,
        receiptNumber: snapshot.receiptNumber,
        publicToken: randomBytes(16).toString('base64url'),
        snapshot,
      });
      await tx.insert(auditLog).values({
        merchantId: sale.merchantId,
        saleId: sale.id,
        actor: 'verifier',
        action: 'sale.paid',
        before: { status: sale.status },
        after: { status: 'paid', txHash: payment.txHash, verdict: result.verdict },
      });
      return result.verdict;
    });

    if (verdict) this.logger.log(`${seen.txHash} → ${verdict}`);
  }

  private async retryLater(payment: Payment): Promise<void> {
    const delay = Math.min(2 ** Math.min(payment.attempts, 6), 60) * 1000;
    await this.db
      .update(payments)
      .set({
        attempts: sql`${payments.attempts} + 1`,
        nextAttemptAt: new Date(Date.now() + delay),
      })
      .where(and(eq(payments.id, payment.id), eq(payments.verdict, 'PENDING')));
  }

  private async needsReview(payment: Payment): Promise<void> {
    this.logger.warn(`${payment.txHash} needs review`);
    await this.db
      .update(payments)
      .set({ verdict: 'NEEDS_REVIEW', verifiedAt: new Date() })
      .where(and(eq(payments.id, payment.id), eq(payments.verdict, 'PENDING')));
  }
}
