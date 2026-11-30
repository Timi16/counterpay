import type { TransactionMemo } from '@counterpay/core';

/** One asset transfer, as emitted by the network. */
export interface Transfer {
  operationIndex: number;
  assetContract: string;
  from: string;
  /** Base account or contract. Muxed IDs are in `toMuxedId`. */
  to: string;
  amountUnits: bigint;
  toMuxedId: bigint | string | null;
}

export interface TransferEvent extends Transfer {
  eventId: string;
  txHash: string;
  ledger: number;
  ledgerClosedAt: Date;
}

export interface TransferPage {
  events: TransferEvent[];
  cursor: string;
  /** Ledger the cursor points at. */
  cursorLedger: number;
  /** Every ledger that closed at or before this time has been read, if known. */
  processedClosedAt: Date | null;
  latestLedger: number;
  /** True when the cursor has reached the newest ledger. */
  caughtUp: boolean;
}

export type ChainTransaction =
  | { status: 'NOT_FOUND'; oldestLedger: number }
  | {
      status: 'SUCCESS' | 'FAILED';
      ledger: number;
      closedAt: Date;
      memo: TransactionMemo;
      transfers: Transfer[];
    };

export interface LedgerRange {
  latestLedger: number;
  oldestLedger: number;
}

export type ReceiverStatus = 'ok' | 'no_account' | 'no_trustline' | 'not_authorized';

/** The saved cursor is outside the ledgers RPC still holds. */
export class CursorOutOfRangeError extends Error {}

/** RPC answers, but for another network. Retrying cannot help. */
export class WrongNetworkError extends Error {}

/** A payment reported by Horizon. */
export interface HorizonPayment {
  operationId: string;
  txHash: string;
  succeeded: boolean;
  ledger: number;
  closedAt: Date;
  assetContract: string | null;
  assetCode: string | null;
  from: string;
  to: string;
  amountUnits: bigint;
  toMuxedId: bigint | null;
  memo: TransactionMemo;
}
