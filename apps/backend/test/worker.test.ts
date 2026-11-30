import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/database.module.js';
import {
  confirmedSales,
  payments,
  receipts,
  sales,
  watcherState,
  type Merchant,
} from '../src/database/schema.js';
import type { HorizonService } from '../src/stellar/horizon.service.js';
import { CursorOutOfRangeError, WrongNetworkError, type HorizonPayment } from '../src/stellar/types.js';
import { DiagnosticsService } from '../src/worker/diagnostics.service.js';
import { JobRunner } from '../src/worker/job-runner.js';
import { ExpirerService } from '../src/worker/expirer.service.js';
import { VerifierService } from '../src/worker/verifier.service.js';
import { WatcherService } from '../src/worker/watcher.service.js';
import { addMerchant, addSale, freshDatabase, MERCHANT_ADDRESS } from './support/database.js';
import { FakeRpc } from './support/fake-rpc.js';

let db: Db;
let close: () => Promise<void>;
let merchant: Merchant;
let rpc: FakeRpc;
let watcher: WatcherService;
let verifier: VerifierService;
let expirer: ExpirerService;

beforeAll(async () => {
  ({ db, close } = await freshDatabase());
  merchant = await addMerchant(db);
});
afterAll(() => close());

beforeEach(async () => {
  await db.execute(sql`truncate watcher_state, audit_log, reconciliation_results, receipts, sales, payments cascade`);
  rpc = new FakeRpc();
  rpc.advance('2026-12-01T10:05:00Z');
  watcher = new WatcherService(db, rpc.service);
  verifier = new VerifierService(db, rpc.service);
  expirer = new ExpirerService(db);
});

const run = async () => {
  await watcher.tick();
  await verifier.tick();
};
const saleNow = async (id: string) => (await db.select().from(sales).where(eq(sales.id, id)))[0]!;
const verdicts = async () =>
  (await db.select().from(payments).orderBy(payments.eventId)).map((p) => p.verdict);

describe('paying a sale', () => {
  it('marks the right sale Paid and issues a receipt', async () => {
    const other = await addSale(db, merchant.id);
    const sale = await addSale(db, merchant.id);
    const event = rpc.pay(sale);
    await run();

    expect(await saleNow(sale.id)).toMatchObject({
      status: 'paid',
      settledTxHash: event.txHash,
      receivedUnits: 100_000_000n,
      surplusUnits: 0n,
      paidAt: rpc.closedAt,
    });
    expect((await saleNow(other.id)).status).toBe('pending');
    const [receipt] = await db.select().from(receipts);
    expect(receipt!.snapshot).toMatchObject({
      saleCode: sale.saleCode,
      amountReceived: '10.00',
      txHash: event.txHash,
      businessName: 'Corner Shop',
    });
  });

  it.each([
    ['memo_id', { type: 'id' as const }],
    ['memo_text', { type: 'text' as const }],
  ])('accepts a reference in %s', async (source, { type }) => {
    const sale = await addSale(db, merchant.id);
    const value = sale.paymentRef.toString();
    rpc.pay(sale, { memo: { type, value }, toMuxedId: type === 'id' ? sale.paymentRef : value });
    await run();
    expect((await saleNow(sale.id)).status).toBe('paid');
    expect((await db.select().from(payments))[0]!.referenceSource).toBe(source);
  });

  it('records an overpayment as Paid with a surplus', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { amountUnits: 130_000_000n });
    await run();
    expect(await saleNow(sale.id)).toMatchObject({ status: 'paid', surplusUnits: 30_000_000n });
    expect((await db.select().from(confirmedSales))[0]!.amountUnits).toBe(100_000_000n);
  });

  it('does not settle until the transaction itself is available', async () => {
    const sale = await addSale(db, merchant.id);
    const event = rpc.pay(sale);
    const saved = rpc.transactions.get(event.txHash)!;
    rpc.transactions.delete(event.txHash);
    await run();
    expect((await saleNow(sale.id)).status).toBe('pending');
    expect(await verdicts()).toEqual(['PENDING']);

    rpc.transactions.set(event.txHash, saved);
    await verifier.tick(new Date(Date.now() + 120_000));
    expect((await saleNow(sale.id)).status).toBe('paid');
  });

  it('refuses to settle when the event and the transaction disagree', async () => {
    const sale = await addSale(db, merchant.id);
    const event = rpc.pay(sale);
    const tx = rpc.transactions.get(event.txHash)!;
    if (tx.status !== 'NOT_FOUND') tx.transfers = [{ ...event, amountUnits: 1n }];
    await run();
    expect((await saleNow(sale.id)).status).toBe('pending');
    expect(await verdicts()).toEqual(['NEEDS_REVIEW']);
  });
});

describe('payments that must not settle', () => {
  it('lets the customer retry after underpaying, and does not add payments up', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { amountUnits: 60_000_000n });
    rpc.pay(sale, { amountUnits: 40_000_000n });
    await run();
    expect((await saleNow(sale.id)).status).toBe('pending');
    expect(await verdicts()).toEqual(['UNDERPAID', 'UNDERPAID']);

    rpc.pay(sale);
    await run();
    expect((await saleNow(sale.id)).status).toBe('paid');
    expect(await db.select().from(confirmedSales)).toHaveLength(1);
  });

  it('lists a payment with no reference as unmatched', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { toMuxedId: null });
    await run();
    expect((await saleNow(sale.id)).status).toBe('pending');
    expect(await verdicts()).toEqual(['UNMATCHED']);
  });

  it('refuses a payment whose two references name different sales', async () => {
    const a = await addSale(db, merchant.id);
    const b = await addSale(db, merchant.id);
    rpc.pay(a, { memo: { type: 'id', value: b.paymentRef.toString() } });
    await run();
    expect(await verdicts()).toEqual(['UNMATCHED']);
    expect((await saleNow(a.id)).status).toBe('pending');
    expect((await saleNow(b.id)).status).toBe('pending');
  });

  it('refuses the right reference sent to another address', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { to: 'GSOMEONEELSE' });
    await run();
    expect(await verdicts()).toEqual(['WRONG_RECIPIENT']);
    expect((await saleNow(sale.id)).status).toBe('pending');
  });

  it('ignores transfers that concern no sale', async () => {
    rpc.pay({ paymentRef: 5n, destination: 'GSTRANGER', amountUnits: 1n });
    await run();
    expect(await verdicts()).toEqual([]);
  });

  it('flags a late payment and leaves the sale closed', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.advance('2026-12-01T10:15:01Z');
    await run();
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('expired');
    rpc.pay(sale);
    await run();
    expect(await verdicts()).toEqual(['LATE']);
    expect((await saleNow(sale.id)).status).toBe('expired');
  });
});

describe('duplicates', () => {
  it('counts a second payment for a paid sale once', async () => {
    const sale = await addSale(db, merchant.id);
    const first = rpc.pay(sale);
    rpc.pay(sale);
    await run();
    expect(await verdicts()).toEqual(['VALID', 'DUPLICATE']);
    expect((await saleNow(sale.id)).settledTxHash).toBe(first.txHash);
    expect(await db.select().from(confirmedSales)).toHaveLength(1);
    expect(await db.select().from(receipts)).toHaveLength(1);
  });

  it('ignores an event it has already stored', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale);
    await run();
    await db.update(watcherState).set({ cursor: '0|0' });
    await run();
    expect(await verdicts()).toEqual(['VALID']);
  });

  it('lets one transaction settle only one sale', async () => {
    const a = await addSale(db, merchant.id);
    const b = await addSale(db, merchant.id);
    const first = rpc.pay(a);
    rpc.pay(b, { txHash: first.txHash, operationIndex: 1 });
    await run();
    expect(await verdicts()).toEqual(['VALID', 'DUPLICATE']);
    expect((await saleNow(b.id)).status).toBe('pending');
  });

  it('settles once when many workers verify at the same moment', async () => {
    const sale = await addSale(db, merchant.id);
    for (let i = 0; i < 5; i++) rpc.pay(sale);
    await watcher.tick();
    const workers = Array.from({ length: 6 }, () => new VerifierService(db, rpc.service));
    await Promise.all(workers.map((worker) => worker.tick()));
    const result = await verdicts();
    expect(result.filter((v) => v === 'VALID')).toHaveLength(1);
    expect(result.filter((v) => v === 'DUPLICATE')).toHaveLength(4);
    expect(await db.select().from(receipts)).toHaveLength(1);
  });

  it('settles one sale when workers race on a shared transaction', async () => {
    const a = await addSale(db, merchant.id);
    const b = await addSale(db, merchant.id);
    const first = rpc.pay(a);
    rpc.pay(b, { txHash: first.txHash, operationIndex: 1 });
    await watcher.tick();
    const workers = Array.from({ length: 6 }, () => new VerifierService(db, rpc.service));
    await Promise.all(workers.map((worker) => worker.tick()));
    expect((await verdicts()).sort()).toEqual(['DUPLICATE', 'VALID']);
    expect(await db.select().from(confirmedSales)).toHaveLength(1);
  });

  it('stores nothing twice when two watchers run together', async () => {
    const sale = await addSale(db, merchant.id);
    await watcher.tick();
    rpc.pay(sale);
    await Promise.all(Array.from({ length: 5 }, () => new WatcherService(db, rpc.service).tick()));
    expect(await verdicts()).toEqual(['PENDING']);
  });
});

describe('expiry', () => {
  it('waits for the watcher to pass the deadline', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.advance('2026-12-01T10:15:00Z');
    await run();
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('pending');
    rpc.advance('2026-12-01T10:15:01Z');
    await run();
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('expired');
  });

  it('accepts a payment made in the last second but noticed after the deadline', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { ledgerClosedAt: new Date('2026-12-01T10:15:00Z') });
    rpc.advance('2026-12-01T10:16:00Z');
    await watcher.tick();
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('pending');
    await verifier.tick();
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('paid');
  });

  it('accepts a last-second payment while expiry and settlement race', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { ledgerClosedAt: new Date('2026-12-01T10:15:00Z') });
    rpc.advance('2026-12-01T10:16:00Z');
    await watcher.tick();
    await Promise.all([
      verifier.tick(),
      ...Array.from({ length: 10 }, () => expirer.tick()),
    ]);
    expect((await saleNow(sale.id)).status).toBe('paid');
  });

  it('ends as Failed when there was a bad attempt', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale, { amountUnits: 1n });
    await run();
    rpc.advance('2026-12-01T10:20:00Z');
    await run();
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('failed');
  });

  it('does not expire anything while the watcher is halted', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.advance('2026-12-01T10:20:00Z');
    await watcher.tick();
    await db.update(watcherState).set({ haltedReason: 'test' });
    await expirer.tick();
    expect((await saleNow(sale.id)).status).toBe('pending');
  });
});

describe('recovery', () => {
  it('continues from the saved cursor after a restart', async () => {
    await watcher.tick();
    const sale = await addSale(db, merchant.id);
    rpc.pay(sale);
    await new WatcherService(db, rpc.service).tick();
    await new VerifierService(db, rpc.service).tick();
    expect((await saleNow(sale.id)).status).toBe('paid');
  });

  it('halts when the network was reset', async () => {
    rpc.ledger = 5_000_000;
    await watcher.tick();
    rpc.ledger = 50;
    rpc.usdcTransfers = async () => {
      throw new CursorOutOfRangeError('startLedger must be within the ledger range');
    };
    await expect(watcher.tick()).rejects.toThrow(/reset/);
    await expect(watcher.tick()).rejects.toThrow(/halted/);
  });

  it('carries on past ledgers RPC no longer holds', async () => {
    await watcher.tick();
    rpc.ledger = 200_000;
    rpc.oldestLedger = 80_000;
    const read = rpc.usdcTransfers.bind(rpc);
    rpc.usdcTransfers = async (from) => {
      if ('cursor' in from) throw new CursorOutOfRangeError('must be within the ledger range');
      return read(from);
    };
    await watcher.tick();
    expect((await db.select().from(watcherState))[0]!.processedLedger).toBe(200_000);
  });

  it('keeps verifying others when one payment errors', async () => {
    const a = await addSale(db, merchant.id);
    const b = await addSale(db, merchant.id);
    const bad = rpc.pay(a);
    rpc.pay(b);
    rpc.onTransaction = async (hash) => {
      if (hash === bad.txHash) throw new Error('RPC timeout');
    };
    await run();
    expect((await saleNow(a.id)).status).toBe('pending');
    expect((await saleNow(b.id)).status).toBe('paid');
  });
});

describe('starting up', () => {
  const runner = () => {
    const idle = { tick: async () => {}, runDue: async () => 0 };
    return new JobRunner(rpc.service, idle as never, idle as never, idle as never, idle as never, idle as never);
  };
  it('waits for an RPC that cannot be reached', async () => {
    let calls = 0;
    rpc.assertNetwork = async () => {
      if (++calls < 2) throw new Error('fetch failed');
    };
    const jobs = runner();
    await jobs.onApplicationBootstrap();
    expect(calls).toBe(2);
    await jobs.beforeApplicationShutdown();
  });
  it('refuses the wrong network at once', async () => {
    rpc.assertNetwork = async () => {
      throw new WrongNetworkError('wrong');
    };
    await expect(runner().onApplicationBootstrap()).rejects.toThrow('wrong');
  });
  it('can be stopped while it waits', async () => {
    rpc.assertNetwork = async () => {
      throw new Error('fetch failed');
    };
    const jobs = runner();
    const starting = jobs.onApplicationBootstrap();
    await jobs.beforeApplicationShutdown();
    await starting;
  });
});

describe('diagnostics', () => {
  const horizonPayment = (over: Partial<HorizonPayment>): HorizonPayment => ({
    operationId: '1',
    txHash: 'ff',
    succeeded: true,
    ledger: 1000,
    closedAt: new Date('2026-12-01T10:05:00Z'),
    assetContract: 'CNATIVE',
    assetCode: 'XLM',
    from: 'GCUSTOMER',
    to: MERCHANT_ADDRESS,
    amountUnits: 100_000_000n,
    toMuxedId: null,
    memo: { type: 'none', value: null },
    ...over,
  });
  const diagnose = async (found: HorizonPayment[]) => {
    const horizon = { accountPayments: async () => found } as unknown as HorizonService;
    const service = new DiagnosticsService(db, horizon, rpc.service);
    await service.tick();
    await service.tick();
  };

  it('records wrong-asset and failed attempts once, without settling', async () => {
    const sale = await addSale(db, merchant.id);
    await diagnose([
      horizonPayment({ operationId: '1', toMuxedId: sale.paymentRef }),
      horizonPayment({
        operationId: '2',
        succeeded: false,
        memo: { type: 'id', value: sale.paymentRef.toString() },
      }),
    ]);
    expect(await verdicts()).toEqual(['WRONG_ASSET', 'TX_FAILED']);
    expect((await db.select().from(payments))[0]!.assetCode).toBe('XLM');
    await verifier.tick();
    expect((await saleNow(sale.id)).status).toBe('pending');
  });

  it('never records a good USDC payment as its own', async () => {
    const sale = await addSale(db, merchant.id);
    await diagnose([
      horizonPayment({ assetContract: sale.assetContract, toMuxedId: sale.paymentRef }),
    ]);
    expect(await verdicts()).toEqual([]);
  });

  it('flags a good payment RPC can no longer prove', async () => {
    const sale = await addSale(db, merchant.id);
    rpc.oldestLedger = 5000;
    await diagnose([
      horizonPayment({ assetContract: sale.assetContract, toMuxedId: sale.paymentRef }),
    ]);
    expect(await verdicts()).toEqual(['NEEDS_REVIEW']);
    expect((await saleNow(sale.id)).status).toBe('pending');
  });
});

describe('database rules', () => {
  const violates = (promise: Promise<unknown>) =>
    expect(promise.then(() => null, (error: { cause?: { code?: string } }) => error.cause?.code)).resolves;

  it('refuses a Paid sale without evidence', async () => {
    const sale = await addSale(db, merchant.id);
    await violates(
      db.update(sales).set({ status: 'paid' }).where(eq(sales.id, sale.id)),
    ).toBe('23514');
  });

  it('refuses a settling verdict from Horizon', async () => {
    await violates(
      db.insert(payments).values({
        network: 'testnet',
        eventId: 'horizon:9',
        source: 'horizon_diagnostic',
        txHash: 'aa',
        operationIndex: 0,
        ledger: 1,
        ledgerClosedAt: new Date(),
        fromAddress: 'G',
        toAddress: 'G',
        amountUnits: 1n,
        verdict: 'VALID',
      }),
    ).toBe('23514');
  });
});
