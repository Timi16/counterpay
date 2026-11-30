import { Inject, Injectable } from '@nestjs/common';
import { Asset } from '@stellar/stellar-sdk';
import { parseAmount, type TransactionMemo } from '@counterpay/core';
import { ENV, type Env } from '../config/env.js';
import type { HorizonPayment } from './types.js';

type Json = Record<string, unknown>;

/**
 * The only code that talks to Horizon. Used to explain failures and to
 * cross-check settled sales. Nothing here can settle a sale.
 */
@Injectable()
export class HorizonService {
  constructor(@Inject(ENV) private readonly env: Env) {}

  /** Newest payments touching an account, including failed ones. */
  async accountPayments(address: string, limit = 100): Promise<HorizonPayment[]> {
    const page = await this.get(
      `/accounts/${address}/payments?include_failed=true&join=transactions&order=desc&limit=${limit}`,
    );
    return page ? this.records(page).flatMap((record) => this.toPayments(record)) : [];
  }

  /** Payments in one transaction. Null when Horizon has no such transaction. */
  async transactionPayments(hash: string): Promise<HorizonPayment[] | null> {
    const page = await this.get(
      `/transactions/${hash}/payments?include_failed=true&join=transactions&limit=200`,
    );
    return page ? this.records(page).flatMap((record) => this.toPayments(record)) : null;
  }

  private async get(path: string): Promise<Json | null> {
    const response = await fetch(new URL(path, this.env.HORIZON_URL), {
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Horizon returned ${response.status}`);
    return (await response.json()) as Json;
  }

  private records(page: Json): Json[] {
    return (page._embedded as { records: Json[] }).records;
  }

  private toPayments(record: Json): HorizonPayment[] {
    const transaction = (record.transaction ?? {}) as Json;
    const memo: TransactionMemo = {
      type: (transaction.memo_type as TransactionMemo['type']) ?? 'none',
      value: typeof transaction.memo === 'string' ? transaction.memo : null,
    };
    const common = {
      txHash: record.transaction_hash as string,
      succeeded: record.transaction_successful as boolean,
      ledger: Number(transaction.ledger ?? BigInt(record.id as string) >> 32n),
      closedAt: new Date(record.created_at as string),
      memo,
    };

    if (
      record.type === 'payment' ||
      record.type === 'path_payment_strict_receive' ||
      record.type === 'path_payment_strict_send'
    ) {
      const amountUnits = toUnits(record.amount);
      if (amountUnits === null) return [];
      return [
        {
          ...common,
          operationId: record.id as string,
          assetContract: this.contractOf(record),
          assetCode: codeOf(record),
          from: record.from as string,
          to: record.to as string,
          amountUnits,
          toMuxedId: toId(record.to_muxed_id),
        },
      ];
    }

    if (record.type === 'invoke_host_function') {
      const changes = (record.asset_balance_changes as Json[] | undefined) ?? [];
      return changes.flatMap((change, position) => {
        const amountUnits = toUnits(change.amount);
        if (change.type !== 'transfer' || amountUnits === null || !change.to) return [];
        return [
          {
            ...common,
            operationId: `${record.id as string}.${position}`,
            assetContract: this.contractOf(change),
            assetCode: codeOf(change),
            from: (change.from as string) ?? '',
            to: change.to as string,
            amountUnits,
            toMuxedId:
              change.destination_muxed_id_type === 'uint64' || !change.destination_muxed_id_type
                ? toId(change.destination_muxed_id)
                : null,
          },
        ];
      });
    }
    return [];
  }

  private contractOf(record: Json): string | null {
    try {
      const asset =
        record.asset_type === 'native'
          ? Asset.native()
          : new Asset(record.asset_code as string, record.asset_issuer as string);
      return asset.contractId(this.env.STELLAR_NETWORK_PASSPHRASE);
    } catch {
      return null;
    }
  }
}

function codeOf(record: Json): string | null {
  if (record.asset_type === 'native') return 'XLM';
  return typeof record.asset_code === 'string' ? record.asset_code : null;
}

function toUnits(amount: unknown): bigint | null {
  if (typeof amount !== 'string') return null;
  try {
    return parseAmount(amount);
  } catch {
    return null;
  }
}

function toId(value: unknown): bigint | null {
  return (typeof value === 'string' || typeof value === 'number') && /^\d+$/.test(String(value))
    ? BigInt(value)
    : null;
}
