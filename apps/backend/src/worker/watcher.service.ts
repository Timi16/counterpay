import { Inject, Injectable, Logger } from '@nestjs/common';
import { parseReference } from '@counterpay/core';
import { and, eq, inArray } from 'drizzle-orm';
import { NETWORK } from '../config/env.js';
import { DB, type Db } from '../database/database.module.js';
import { payments, provenAddresses, sales, watcherState } from '../database/schema.js';
import { RpcService } from '../stellar/rpc.service.js';
import { CursorOutOfRangeError, type TransferEvent, type TransferPage } from '../stellar/types.js';

/** Where a first run starts, in ledgers before the newest (about 8 minutes). */
const FIRST_RUN_LOOKBACK = 100;
/** A cursor this far ahead of RPC means the network was reset, not that RPC lags. */
const RESET_THRESHOLD = 1000;
const MAX_PAGES_PER_TICK = 20;

/** Reads USDC transfers and stores those that may belong to a sale. */
@Injectable()
export class WatcherService {
  private readonly logger = new Logger(WatcherService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly rpc: RpcService,
  ) {}

  async tick(): Promise<void> {
    for (let page = 0; page < MAX_PAGES_PER_TICK; page++) {
      const state = await this.state();
      if (state?.haltedReason) throw new Error(`Watcher is halted: ${state.haltedReason}`);

      let result: TransferPage;
      try {
        result = await this.rpc.usdcTransfers(
          state ? { cursor: state.cursor } : { startLedger: await this.firstLedger() },
        );
      } catch (error) {
        if (!state || !(error instanceof CursorOutOfRangeError)) throw error;
        result = await this.recover(state);
      }
      if (state && state.processedLedger - result.latestLedger > RESET_THRESHOLD) {
        await this.halt(state.processedLedger, result.latestLedger);
      }

      const saved = await this.save(state?.cursor ?? null, result);
      if (!saved || result.caughtUp) return;
    }
  }

  private async state() {
    const [row] = await this.db
      .select()
      .from(watcherState)
      .where(eq(watcherState.network, NETWORK));
    return row ?? null;
  }

  private async firstLedger(): Promise<number> {
    const range = await this.rpc.ledgerRange();
    return Math.max(range.oldestLedger, range.latestLedger - FIRST_RUN_LOOKBACK);
  }

  /** The cursor is older or newer than anything RPC holds. */
  private async recover(state: { processedLedger: number }): Promise<TransferPage> {
    const range = await this.rpc.ledgerRange();
    if (state.processedLedger < range.oldestLedger) {
      // Ledgers were missed. Horizon diagnostics lists their payments for review.
      this.logger.error(
        `Missed ledgers ${state.processedLedger + 1} to ${range.oldestLedger - 1}. ` +
          'Payments in them cannot be settled and will be flagged for review.',
      );
      // The oldest ledger may be dropped between calls, so start a little later.
      return this.rpc.usdcTransfers({ startLedger: range.oldestLedger + 10 });
    }
    if (state.processedLedger - range.latestLedger > RESET_THRESHOLD) {
      await this.halt(state.processedLedger, range.latestLedger);
    }
    throw new Error('RPC is behind the saved cursor. Retrying.');
  }

  private async halt(saved: number, latest: number): Promise<never> {
    const reason = `The network looks reset: saved ledger ${saved}, newest ledger ${latest}.`;
    await this.db
      .update(watcherState)
      .set({ haltedReason: reason, updatedAt: new Date() })
      .where(eq(watcherState.network, NETWORK));
    throw new Error(reason);
  }

  /** Stores payments and the new cursor together. False if another worker moved first. */
  private async save(previousCursor: string | null, page: TransferPage): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(watcherState)
        .where(eq(watcherState.network, NETWORK))
        .for('update');
      if ((locked?.cursor ?? null) !== previousCursor) return false;

      const rows = await this.relevant(tx, page.events);
      if (rows.length > 0) {
        await tx
          .insert(payments)
          .values(rows)
          .onConflictDoNothing({ target: [payments.network, payments.eventId] });
      }

      const known = locked?.processedClosedAt ?? null;
      const next = page.processedClosedAt;
      const values = {
        cursor: page.cursor,
        processedLedger: page.cursorLedger,
        processedClosedAt: known && next ? (next > known ? next : known) : (next ?? known),
        updatedAt: new Date(),
      };
      if (locked) {
        await tx.update(watcherState).set(values).where(eq(watcherState.network, NETWORK));
        return true;
      }
      const inserted = await tx
        .insert(watcherState)
        .values({ network: NETWORK, ...values })
        .onConflictDoNothing()
        .returning();
      if (inserted.length === 0) tx.rollback();
      return true;
    });
  }

  private async relevant(
    tx: Pick<Db, 'select' | 'selectDistinct'>,
    events: TransferEvent[],
  ): Promise<(typeof payments.$inferInsert)[]> {
    if (events.length === 0) return [];
    const refOf = (event: TransferEvent) =>
      event.toMuxedId === null ? null : parseReference(event.toMuxedId.toString());
    const refs = [...new Set(events.map(refOf).filter((ref) => ref !== null))];
    const addresses = [...new Set(events.map((event) => event.to))];

    const byRef = refs.length
      ? await tx
          .select({ id: sales.id, ref: sales.paymentRef })
          .from(sales)
          .where(and(eq(sales.network, NETWORK), inArray(sales.paymentRef, refs)))
      : [];
    const known = await tx
      .selectDistinct({ address: sales.destination })
      .from(sales)
      .where(inArray(sales.destination, addresses));
    const proven = await tx
      .select({ address: provenAddresses.address })
      .from(provenAddresses)
      .where(inArray(provenAddresses.address, addresses));

    const saleByRef = new Map(byRef.map((row) => [row.ref, row.id]));
    const watched = new Set([...known, ...proven].map((row) => row.address));

    return events.flatMap((event) => {
      const ref = refOf(event);
      const saleId = ref === null ? undefined : saleByRef.get(ref);
      if (!saleId && !watched.has(event.to)) return [];
      return [
        {
          saleId: saleId ?? null,
          network: NETWORK,
          eventId: event.eventId,
          source: 'rpc' as const,
          txHash: event.txHash,
          operationIndex: event.operationIndex,
          ledger: event.ledger,
          ledgerClosedAt: event.ledgerClosedAt,
          fromAddress: event.from,
          toAddress: event.to,
          referenceValue: event.toMuxedId?.toString() ?? null,
          assetContract: event.assetContract,
          assetCode: this.rpc.usdc.code,
          amountUnits: event.amountUnits,
        },
      ];
    });
  }
}
