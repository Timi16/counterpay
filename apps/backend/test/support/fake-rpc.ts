import type { Sale } from '../../src/database/schema.js';
import type { RpcService } from '../../src/stellar/rpc.service.js';
import type { ChainTransaction, TransferEvent, TransferPage } from '../../src/stellar/types.js';
import { USDC_CONTRACT, USDC_ISSUER } from './database.js';

let counter = 0;

/** An in-memory chain with the same shape as RpcService. */
export class FakeRpc {
  usdc = { code: 'USDC', issuer: USDC_ISSUER };
  usdcContract = USDC_CONTRACT;
  ledger = 1000;
  closedAt = new Date('2026-12-01T10:00:00Z');
  oldestLedger = 1;
  receiver: 'ok' | 'no_account' | 'no_trustline' | 'not_authorized' = 'ok';
  events: TransferEvent[] = [];
  transactions = new Map<string, ChainTransaction>();
  onTransaction: ((hash: string) => Promise<void>) | null = null;

  /** Adds a USDC payment to the chain. */
  pay(
    sale: Pick<Sale, 'paymentRef' | 'destination' | 'amountUnits'>,
    over: Partial<TransferEvent> & { memo?: { type: 'id' | 'text'; value: string } } = {},
  ) {
    const n = ++counter;
    const { memo, ...rest } = over;
    const event: TransferEvent = {
      eventId: `event-${String(n).padStart(6, '0')}`,
      txHash: n.toString(16).padStart(64, '0'),
      ledger: this.ledger,
      ledgerClosedAt: this.closedAt,
      operationIndex: 0,
      assetContract: USDC_CONTRACT,
      from: 'GCUSTOMER',
      to: sale.destination,
      amountUnits: sale.amountUnits,
      toMuxedId: sale.paymentRef,
      ...rest,
    };
    this.events.push(event);
    const existing = this.transactions.get(event.txHash);
    this.transactions.set(event.txHash, {
      status: 'SUCCESS',
      ledger: event.ledger,
      closedAt: event.ledgerClosedAt,
      memo: memo ?? { type: 'none', value: null },
      transfers: [
        ...(existing && existing.status === 'SUCCESS' ? existing.transfers : []),
        event,
      ],
    });
    return event;
  }

  advance(to: string) {
    this.ledger += 1;
    this.closedAt = new Date(to);
  }

  async assertNetwork() {}
  async ledgerRange() {
    return { latestLedger: this.ledger, oldestLedger: this.oldestLedger };
  }
  async usdcTransfers(from: { cursor: string } | { startLedger: number }): Promise<TransferPage> {
    const seen = 'cursor' in from ? Number(from.cursor.split('|')[1]) : 0;
    return {
      events: this.events.slice(seen),
      cursor: `${this.ledger}|${this.events.length}`,
      cursorLedger: this.ledger,
      processedClosedAt: this.closedAt,
      latestLedger: this.ledger,
      caughtUp: true,
    };
  }
  async transaction(hash: string): Promise<ChainTransaction> {
    await this.onTransaction?.(hash);
    return (
      this.transactions.get(hash) ?? { status: 'NOT_FOUND', oldestLedger: this.oldestLedger }
    );
  }
  async receiverStatus() {
    return this.receiver;
  }
  async unsignedPayment() {
    return 'UNSIGNED_XDR';
  }

  get service(): RpcService {
    return this as unknown as RpcService;
  }
}
