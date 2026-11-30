import { Inject, Injectable } from '@nestjs/common';
import {
  Account,
  Asset,
  FeeBumpTransaction,
  MuxedAccount,
  Operation,
  StrKey,
  TransactionBuilder,
  rpc,
  scValToNative,
  xdr,
  type Memo,
} from '@stellar/stellar-sdk';
import { formatUnits, type TransactionMemo } from '@counterpay/core';
import { ENV, type Env } from '../config/env.js';
import { muxedAddress } from './payment-links.js';
import {
  CursorOutOfRangeError,
  WrongNetworkError,
  type ChainTransaction,
  type LedgerRange,
  type ReceiverStatus,
  type Transfer,
  type TransferPage,
} from './types.js';

const TRANSFER_TOPIC = xdr.ScVal.scvSymbol('transfer').toXDR('base64');
/** Low 32 bits of a cursor that has passed the end of its ledger. */
const END_OF_LEDGER = 0xffff_ffffn;
const TRUSTLINE_AUTHORIZED = 1;

/** The only code that talks to Stellar RPC. Returns plain objects. */
@Injectable()
export class RpcService {
  readonly usdc: Asset;
  readonly usdcContract: string;
  private readonly server: rpc.Server;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.server = new rpc.Server(env.STELLAR_RPC_URL, {
      timeout: 15_000,
      // Plain HTTP is for a node on this machine only.
      allowHttp: ['localhost', '127.0.0.1'].includes(new URL(env.STELLAR_RPC_URL).hostname),
    });
    this.usdc = new Asset('USDC', env.USDC_ISSUER);
    this.usdcContract = this.usdc.contractId(env.STELLAR_NETWORK_PASSPHRASE);
  }

  async assertNetwork(): Promise<void> {
    const { passphrase } = await this.server.getNetwork();
    if (passphrase !== this.env.STELLAR_NETWORK_PASSPHRASE) {
      throw new WrongNetworkError(`RPC is on the wrong network: "${passphrase}"`);
    }
  }

  async ledgerRange(): Promise<LedgerRange> {
    const health = await this.server.getHealth();
    return { latestLedger: health.latestLedger, oldestLedger: health.oldestLedger };
  }

  /** Reads USDC transfers from a cursor, or from a ledger on first run. */
  async usdcTransfers(
    from: { cursor: string } | { startLedger: number },
    limit = 1000,
  ): Promise<TransferPage> {
    const filters: rpc.Api.EventFilter[] = [
      { type: 'contract', contractIds: [this.usdcContract], topics: [[TRANSFER_TOPIC, '**']] },
    ];
    let response: rpc.Api.GetEventsResponse;
    try {
      response = await this.server.getEvents({ ...from, filters, limit });
    } catch (error) {
      if (error instanceof Error || (typeof error === 'object' && error !== null)) {
        const message = String((error as { message?: unknown }).message ?? '');
        if (message.includes('must be within the ledger range')) {
          throw new CursorOutOfRangeError(message);
        }
      }
      throw error;
    }

    const events = response.events.flatMap((event) => {
      const transfer = readTransfer(
        event.contractId?.contractId() ?? '',
        event.topic,
        event.value,
        event.operationIndex,
      );
      if (!transfer) return [];
      return [
        {
          ...transfer,
          eventId: event.id,
          txHash: event.txHash,
          ledger: event.ledger,
          ledgerClosedAt: new Date(event.ledgerClosedAt),
        },
      ];
    });

    const position = BigInt(response.cursor.split('-')[0]!);
    const cursorLedger = Number(position >> 32n);
    const caughtUp =
      cursorLedger >= response.latestLedger &&
      BigInt(response.cursor.split('-')[1] ?? '0') === END_OF_LEDGER;

    let processedClosedAt: Date | null = null;
    if (caughtUp) {
      processedClosedAt = new Date(Number(response.latestLedgerCloseTime) * 1000);
    } else {
      // The page may stop inside this ledger, so only earlier ledgers are certain.
      const last = response.events.at(-1);
      if (last) processedClosedAt = new Date(new Date(last.ledgerClosedAt).getTime() - 1000);
    }

    return {
      events,
      cursor: response.cursor,
      cursorLedger,
      processedClosedAt,
      latestLedger: response.latestLedger,
      caughtUp,
    };
  }

  async transaction(hash: string): Promise<ChainTransaction> {
    const response = await this.server.getTransaction(hash);
    if (response.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
      return { status: 'NOT_FOUND', oldestLedger: response.oldestLedger };
    }
    const succeeded = response.status === rpc.Api.GetTransactionStatus.SUCCESS;
    const parsed = TransactionBuilder.fromXDR(
      response.envelopeXdr.toXDR('base64'),
      this.env.STELLAR_NETWORK_PASSPHRASE,
    );
    // Wallets often sponsor fees. The memo then sits on the inner transaction.
    const inner = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;

    const transfers: Transfer[] = [];
    response.events.contractEventsXdr.forEach((operationEvents, operationIndex) => {
      for (const event of operationEvents) {
        if (!event.contractId) continue;
        const transfer = readTransfer(
          StrKey.encodeContract(Buffer.from(event.contractId.value)),
          event.body.v0.topics,
          event.body.v0.data,
          operationIndex,
        );
        if (transfer) transfers.push(transfer);
      }
    });

    return {
      status: succeeded ? 'SUCCESS' : 'FAILED',
      ledger: response.ledger,
      closedAt: new Date(response.createdAt * 1000),
      memo: readMemo(inner.memo),
      transfers: succeeded ? transfers : [],
    };
  }

  /** Can this account receive USDC? */
  async receiverStatus(address: string): Promise<ReceiverStatus> {
    try {
      await this.server.getAccountEntry(address);
    } catch (error) {
      if (isMissing(error, /^Account not found: /)) return 'no_account';
      throw error;
    }
    try {
      const line = await this.server.getTrustline(address, this.usdc);
      return (line.flags & TRUSTLINE_AUTHORIZED) === TRUSTLINE_AUTHORIZED ? 'ok' : 'not_authorized';
    } catch (error) {
      if (isMissing(error, /^Trustline for .* not found for /)) return 'no_trustline';
      throw error;
    }
  }

  /** Builds an unsigned payment. Signing and submitting is the wallet's job. */
  async unsignedPayment(request: {
    payer: string;
    destination: string;
    paymentRef: bigint;
    amountUnits: bigint;
    expiresAt: Date;
  }): Promise<string> {
    const loaded = await this.server.getAccount(request.payer);
    const account = new Account(loaded.accountId(), loaded.sequenceNumber());
    return new TransactionBuilder(account, {
      fee: '10000',
      networkPassphrase: this.env.STELLAR_NETWORK_PASSPHRASE,
      // The network itself rejects this payment after the sale expires.
      timebounds: { minTime: 0, maxTime: Math.floor(request.expiresAt.getTime() / 1000) },
    })
      .addOperation(
        Operation.payment({
          destination: muxedAddress(request.destination, request.paymentRef),
          asset: this.usdc,
          amount: formatUnits(request.amountUnits),
        }),
      )
      .build()
      .toXDR();
  }
}

/** Only the SDK's own answer counts. A 404 from the network proves nothing. */
function isMissing(error: unknown, answer: RegExp): boolean {
  return error instanceof Error && answer.test(error.message);
}

/** Reads a CAP-67 transfer. Returns null for anything else. */
function readTransfer(
  contract: string,
  topics: xdr.ScVal[],
  value: xdr.ScVal,
  operationIndex: number,
): Transfer | null {
  if (topics.length < 3) return null;
  const [name, from, to] = topics.slice(0, 3).map((topic) => scValToNative(topic) as unknown);
  if (name !== 'transfer' || typeof from !== 'string' || typeof to !== 'string') return null;

  const data = scValToNative(value) as unknown;
  let amount: unknown = data;
  let muxed: unknown = null;
  if (typeof data === 'object' && data !== null && 'amount' in data) {
    amount = data.amount;
    muxed = 'to_muxed_id' in data ? data.to_muxed_id : null;
  }
  if (typeof amount !== 'bigint') return null;

  const base = splitMuxed(to);
  return {
    operationIndex,
    assetContract: contract,
    from: splitMuxed(from).account,
    to: base.account,
    amountUnits: amount,
    toMuxedId: typeof muxed === 'bigint' || typeof muxed === 'string' ? muxed : base.id,
  };
}

function splitMuxed(address: string): { account: string; id: bigint | null } {
  if (!StrKey.isValidMed25519PublicKey(address)) return { account: address, id: null };
  const muxed = MuxedAccount.fromAddress(address, '0');
  return { account: muxed.baseAccount().accountId(), id: BigInt(muxed.id()) };
}

function readMemo(memo: Memo): TransactionMemo {
  const type = memo.type as TransactionMemo['type'];
  const value = memo.value as unknown;
  if (value === null || value === undefined) return { type, value: null };
  if (typeof value === 'string') return { type, value };
  return {
    type,
    value: Buffer.from(value as Uint8Array).toString(type === 'text' ? 'utf8' : 'hex'),
  };
}
