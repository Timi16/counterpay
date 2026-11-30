import { Inject, Injectable, Logger } from '@nestjs/common';
import { isSettling, referenceCandidates, verifyTransfer } from '@counterpay/core';
import { and, desc, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { NETWORK } from '../config/env.js';
import { DB, type Db } from '../database/database.module.js';
import { payments, sales } from '../database/schema.js';
import { HorizonService } from '../stellar/horizon.service.js';
import { RpcService } from '../stellar/rpc.service.js';
import type { HorizonPayment } from '../stellar/types.js';

const MAX_ADDRESSES = 40;
const RECENTLY_CLOSED_MS = 48 * 60 * 60 * 1000;

/**
 * Finds attempts the watcher cannot see: failed transactions and other assets.
 * Also lists payments from ledgers the watcher missed. Never settles a sale.
 */
@Injectable()
export class DiagnosticsService {
  private readonly logger = new Logger(DiagnosticsService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly horizon: HorizonService,
    private readonly rpc: RpcService,
  ) {}

  async tick(now = new Date()): Promise<void> {
    const open = await this.db
      .select({ address: sales.destination })
      .from(sales)
      .where(
        or(
          eq(sales.status, 'pending'),
          gt(sales.closedAt, new Date(now.getTime() - RECENTLY_CLOSED_MS)),
        ),
      )
      .groupBy(sales.destination)
      .orderBy(desc(sql`max(${sales.createdAt})`))
      .limit(MAX_ADDRESSES);
    if (open.length === 0) return;

    const { oldestLedger } = await this.rpc.ledgerRange();
    for (const { address } of open) {
      try {
        const found = await this.horizon.accountPayments(address);
        for (const payment of found) await this.record(address, payment, oldestLedger);
      } catch (error) {
        this.logger.warn(`Could not check ${address}: ${String(error)}`);
      }
    }
  }

  private async record(address: string, payment: HorizonPayment, oldestLedger: number) {
    if (payment.to !== address) return;
    const references = referenceCandidates(payment.toMuxedId, payment.memo);
    if (references.length === 0) return;
    const matches = await this.db
      .select()
      .from(sales)
      .where(
        and(
          eq(sales.network, NETWORK),
          inArray(
            sales.paymentRef,
            references.map((ref) => ref.value),
          ),
        ),
      );
    if (matches.length === 0) return;

    const result = verifyTransfer(
      {
        txHash: payment.txHash,
        succeeded: payment.succeeded,
        assetContract: payment.assetContract,
        toAddress: payment.to,
        amountUnits: payment.amountUnits,
        ledgerClosedAt: payment.closedAt,
        references,
      },
      { sales: matches, hashAlreadySettled: false },
    );

    let verdict: 'TX_FAILED' | 'WRONG_ASSET' | 'NEEDS_REVIEW';
    if (result.verdict === 'TX_FAILED' || result.verdict === 'WRONG_ASSET') {
      verdict = result.verdict;
    } else if (payment.ledger < oldestLedger) {
      // RPC can no longer prove it. Skip if the watcher already judged it.
      const [known] = await this.db
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.txHash, payment.txHash), eq(payments.source, 'rpc')));
      if (known) return;
      verdict = 'NEEDS_REVIEW';
    } else {
      // A real USDC payment. The watcher and verifier handle it.
      return;
    }
    if (isSettling(verdict)) throw new Error('Diagnostics produced a settling verdict.');

    const reference = references.find((ref) => ref.source === result.referenceSource);
    await this.db
      .insert(payments)
      .values({
        saleId: result.saleId,
        network: NETWORK,
        eventId: `horizon:${payment.operationId}`,
        source: 'horizon_diagnostic',
        txHash: payment.txHash,
        operationIndex: 0,
        ledger: payment.ledger,
        ledgerClosedAt: payment.closedAt,
        fromAddress: payment.from,
        toAddress: payment.to,
        referenceSource: result.referenceSource,
        referenceValue: reference?.value.toString() ?? null,
        assetContract: payment.assetContract,
        assetCode: payment.assetCode,
        amountUnits: payment.amountUnits,
        verdict,
        checks: result.checks,
        verifiedAt: new Date(),
      })
      .onConflictDoNothing({ target: [payments.network, payments.eventId] });
  }
}
