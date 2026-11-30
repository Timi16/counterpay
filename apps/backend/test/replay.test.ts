import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { FeeBumpTransaction, Keypair, MuxedAccount, TransactionBuilder, Networks } from '@stellar/stellar-sdk';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseEnv, type Env } from '../src/config/env.js';
import { HorizonService } from '../src/stellar/horizon.service.js';
import { muxedAddress, sep7Link } from '../src/stellar/payment-links.js';
import { RpcService } from '../src/stellar/rpc.service.js';
import { CursorOutOfRangeError } from '../src/stellar/types.js';
import { MERCHANT_ADDRESS, USDC_CONTRACT, USDC_ISSUER } from './support/database.js';

// Responses saved from Stellar Testnet on 2026-11-29.
const MEMO_TX = 'c2c90da16c7dae07016f15a08ceb28fbbfe52bd75ed66c51468e0b11f4db7401';
const MUXED_TX = '8c2049e4b120cdb6a3f29d1fbbfa587ec49d836aaa476672be209da4c949a9a5';
const FAILED_TX = 'f610f3e00ac3ddca289c252956eaffa4497419585b7a624eea1703fff5fce8a8';
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8');
const RPC_FILES: Record<string, string> = {
  [MEMO_TX]: 'tx-memo',
  [MUXED_TX]: 'tx-muxed-feebump-counterfeit',
  [FAILED_TX]: 'tx-failed',
};
const HORIZON_FILES: Record<string, string> = {
  [MEMO_TX]: 'horizon-memo',
  [MUXED_TX]: 'horizon-muxed',
  [FAILED_TX]: 'horizon-failed',
};

let server: Server;
let env: Env;
let rpc: RpcService;
let horizon: HorizonService;

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      response.setHeader('content-type', 'application/json');
      if (request.method === 'GET') {
        const file = HORIZON_FILES[request.url!.split('/')[2]!];
        response.statusCode = file ? 200 : 404;
        response.end(file ? fixture(file) : '{}');
        return;
      }
      const call = JSON.parse(body) as { method: string; params: { hash?: string; startLedger?: number } };
      if (call.method === 'getEvents' && call.params.startLedger === 1) {
        response.end(
          '{"jsonrpc":"2.0","id":1,"error":{"code":-32600,"message":"startLedger must be within the ledger range: 5870201 - 5991160"}}',
        );
        return;
      }
      response.end(fixture(call.method === 'getEvents' ? 'events-memo' : RPC_FILES[call.params.hash!]!));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  env = { ...parseEnv({ DATABASE_URL: 'unused' }), STELLAR_RPC_URL: url, HORIZON_URL: url };
  rpc = new RpcService(env);
  horizon = new HorizonService(env);
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

describe('RPC', () => {
  it("derives Circle's Testnet USDC contract", () => {
    expect(rpc.usdcContract).toBe(USDC_CONTRACT);
  });

  it('reads transfer events and the reference in a memo', async () => {
    const page = await rpc.usdcTransfers({ startLedger: 5986947 });
    expect(page.events).toHaveLength(5);
    expect(page.events.find((event) => event.txHash === MEMO_TX)).toMatchObject({
      assetContract: USDC_CONTRACT,
      to: MERCHANT_ADDRESS,
      amountUnits: 10_000_000n,
      toMuxedId: 'PB-FWXC4KAMNM',
      ledger: 5986947,
    });
    expect(page.cursorLedger).toBe(5986947);
    expect(page.caughtUp).toBe(false);
  });

  it('recognises a cursor outside the ledgers RPC holds', async () => {
    await expect(rpc.usdcTransfers({ startLedger: 1 })).rejects.toBeInstanceOf(
      CursorOutOfRangeError,
    );
  });

  it('reads a memo payment', async () => {
    const tx = await rpc.transaction(MEMO_TX);
    expect(tx).toMatchObject({
      status: 'SUCCESS',
      memo: { type: 'text', value: 'PB-FWXC4KAMNM' },
      transfers: [{ operationIndex: 0, amountUnits: 10_000_000n, assetContract: USDC_CONTRACT }],
    });
  });

  it('reads a muxed, fee-bumped payment and sees that its USDC is counterfeit', async () => {
    const tx = await rpc.transaction(MUXED_TX);
    if (tx.status !== 'SUCCESS') throw new Error('expected success');
    expect(tx.memo).toEqual({ type: 'none', value: null });
    expect(tx.transfers[0]).toMatchObject({ toMuxedId: 771110456n, amountUnits: 4_354_300_000n });
    expect(tx.transfers[0]!.to.startsWith('G')).toBe(true);
    expect(tx.transfers[0]!.assetContract).not.toBe(USDC_CONTRACT);
  });

  it('reads a failed transaction as carrying no transfers', async () => {
    expect(await rpc.transaction(FAILED_TX)).toMatchObject({ status: 'FAILED', transfers: [] });
  });
});

describe('Horizon', () => {
  it('agrees with RPC about the memo payment', async () => {
    const [payment] = (await horizon.transactionPayments(MEMO_TX))!;
    const tx = await rpc.transaction(MEMO_TX);
    if (tx.status !== 'SUCCESS') throw new Error('expected success');
    expect(payment).toMatchObject({
      succeeded: true,
      assetContract: USDC_CONTRACT,
      amountUnits: tx.transfers[0]!.amountUnits,
      to: tx.transfers[0]!.to,
      closedAt: tx.closedAt,
      ledger: tx.ledger,
      memo: tx.memo,
    });
  });

  it('agrees with RPC about the muxed payment', async () => {
    const [payment] = (await horizon.transactionPayments(MUXED_TX))!;
    const tx = await rpc.transaction(MUXED_TX);
    if (tx.status !== 'SUCCESS') throw new Error('expected success');
    expect(payment).toMatchObject({
      toMuxedId: 771110456n,
      assetContract: tx.transfers[0]!.assetContract,
    });
  });

  it('reports failed payments', async () => {
    const found = (await horizon.transactionPayments(FAILED_TX))!;
    expect(found.every((payment) => !payment.succeeded)).toBe(true);
  });

  it('returns null for an unknown transaction', async () => {
    expect(await horizon.transactionPayments('00')).toBeNull();
  });
});

describe('receiving accounts', () => {
  const status = async (account: () => unknown, line: () => unknown) => {
    const local = new RpcService(env);
    Object.assign(local, { server: { getAccountEntry: async () => account(), getTrustline: async () => line() } });
    return local.receiverStatus(MERCHANT_ADDRESS);
  };
  const fail = (message: string) => () => {
    throw new Error(message);
  };
  it('tells a missing account or trustline from a network problem', async () => {
    expect(await status(() => ({}), () => ({ flags: 1 }))).toBe('ok');
    expect(await status(() => ({}), () => ({ flags: 0 }))).toBe('not_authorized');
    expect(await status(fail(`Account not found: ${MERCHANT_ADDRESS}`), () => ({}))).toBe('no_account');
    expect(await status(() => ({}), fail(`Trustline for USDC:${USDC_ISSUER} not found for ${MERCHANT_ADDRESS}`))).toBe('no_trustline');
    await expect(status(fail('404 Not Found'), () => ({}))).rejects.toThrow('404');
    await expect(status(() => ({}), fail('Not Found'))).rejects.toThrow('Not Found');
  });
});

describe('payment links', () => {
  it('hides the reference inside the muxed address without losing digits', () => {
    const ref = 9_223_372_036_854_775_807n;
    const muxed = MuxedAccount.fromAddress(muxedAddress(MERCHANT_ADDRESS, ref), '0');
    expect(BigInt(muxed.id())).toBe(ref);
    expect(muxed.baseAccount().accountId()).toBe(MERCHANT_ADDRESS);
  });

  it('builds a SEP-7 link', () => {
    const link = sep7Link({
      destination: MERCHANT_ADDRESS,
      amountUnits: 125_000_000n,
      assetCode: 'USDC',
      assetIssuer: USDC_ISSUER,
      paymentRef: 42n,
      networkPassphrase: Networks.TESTNET,
      message: 'Corner Shop CP-7F3K2Q',
    });
    expect(link).toMatch(/^web\+stellar:pay\?destination=G/);
    expect(link).not.toContain('+S');
    const params = new URLSearchParams(link.split('?')[1]);
    expect(Object.fromEntries(params)).toMatchObject({
      amount: '12.50',
      asset_issuer: USDC_ISSUER,
      memo: '42',
      memo_type: 'MEMO_ID',
      msg: 'Corner Shop CP-7F3K2Q',
      network_passphrase: Networks.TESTNET,
    });
  });

  it('builds an unsigned payment the network rejects after expiry', async () => {
    const payer = Keypair.random().publicKey();
    const local = new RpcService(env);
    // Only the account lookup needs the network.
    Object.assign(local, {
      server: { getAccount: async () => ({ accountId: () => payer, sequenceNumber: () => '5' }) },
    });
    const tx = TransactionBuilder.fromXDR(
      await local.unsignedPayment({
        payer,
        destination: MERCHANT_ADDRESS,
        paymentRef: 42n,
        amountUnits: 15_000_000n,
        expiresAt: new Date('2026-12-01T10:15:00Z'),
      }),
      Networks.TESTNET,
    );
    if (tx instanceof FeeBumpTransaction) throw new Error('unexpected fee bump');
    expect(tx.signatures).toHaveLength(0);
    expect(tx.timeBounds?.maxTime).toBe(String(Date.parse('2026-12-01T10:15:00Z') / 1000));
    expect(tx.operations[0]).toMatchObject({
      type: 'payment',
      amount: '1.5000000',
      destination: muxedAddress(MERCHANT_ADDRESS, 42n),
    });
  });
});

describe('environment', () => {
  it('cannot be pointed at mainnet', () => {
    expect(() =>
      parseEnv({ DATABASE_URL: 'x', STELLAR_NETWORK_PASSPHRASE: Networks.PUBLIC }),
    ).toThrow(/STELLAR_NETWORK_PASSPHRASE/);
  });
});
