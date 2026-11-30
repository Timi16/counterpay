import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  InvalidAmountError,
  SALE_STATUSES,
  UNITS_PER_USDC,
  formatUnits,
  parseAmount,
  parseReference,
  referenceFromBytes,
  saleCodeFromBytes,
} from '@counterpay/core';
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import { withinDays } from '../../common/period.js';
import { ENV, NETWORK, type Env } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { auditLog, payments, receipts, reconciliations, sales, type Merchant, type Sale } from '../../database/schema.js';
import { muxedAddress } from '../../stellar/payment-links.js';
import { RpcService } from '../../stellar/rpc.service.js';
import { MerchantsService } from '../merchants/merchants.module.js';
import { paymentView } from '../payments/payment-view.js';
import type { CreateSaleDto, ListSalesDto } from './sales.dto.js';

@Injectable()
export class SalesService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly rpc: RpcService,
    private readonly merchants: MerchantsService,
  ) {}

  async create(merchant: Merchant, request: CreateSaleDto, idempotencyKey: string | undefined) {
    let amountUnits: bigint;
    try {
      amountUnits = parseAmount(request.amount ?? '');
    } catch (error) {
      if (error instanceof InvalidAmountError) throw ApiError.invalid('bad_amount', error.message);
      throw error;
    }
    const destination = request.destination ?? merchant.defaultAddress;
    if (!destination) {
      throw ApiError.invalid('no_address', 'Add a receiving address in settings first.');
    }

    if (idempotencyKey) {
      const existing = await this.byIdempotencyKey(merchant, idempotencyKey);
      if (existing) return this.repeat(existing, { amountUnits, destination });
    }
    await this.merchants.assertCanReceive(destination);

    const createdAt = new Date();
    const minutes = request.expiryMinutes ?? merchant.defaultExpiryMinutes;
    // Random values can collide. Each attempt draws fresh ones.
    for (let attempt = 0; attempt < 5; attempt++) {
      const created = await this.db.transaction(async (tx) => {
        const [sale] = await tx
          .insert(sales)
          .values({
            merchantId: merchant.id,
            saleCode: saleCodeFromBytes(randomBytes(6)),
            paymentRef: referenceFromBytes(randomBytes(8)),
            checkoutToken: randomBytes(16).toString('base64url'),
            idempotencyKey: idempotencyKey ?? null,
            network: NETWORK,
            amountUnits,
            assetCode: this.rpc.usdc.code,
            assetIssuer: this.env.USDC_ISSUER,
            assetContract: this.rpc.usdcContract,
            destination,
            merchantReference: request.merchantReference ?? null,
            description: request.description ?? null,
            createdAt,
            expiresAt: new Date(createdAt.getTime() + minutes * 60_000),
          })
          .onConflictDoNothing()
          .returning();
        if (!sale) return null;
        await tx.insert(auditLog).values({
          merchantId: merchant.id,
          saleId: sale.id,
          actor: 'merchant',
          action: 'sale.created',
          after: { status: 'pending', amount: formatUnits(amountUnits), destination },
        });
        return sale;
      });
      if (created) return this.summary(created);
      if (idempotencyKey) {
        // The other half of a double tap won the race.
        const existing = await this.byIdempotencyKey(merchant, idempotencyKey);
        if (existing) return this.repeat(existing, { amountUnits, destination });
      }
    }
    throw new Error('Could not generate a unique sale.');
  }

  async list(merchant: Merchant, query: ListSalesDto) {
    const conditions: (SQL | undefined)[] = [
      eq(sales.merchantId, merchant.id),
      query.status?.length ? inArray(sales.status, query.status) : undefined,
      ...withinDays(sales.createdAt, merchant.timezone, query.from, query.to),
      query.minAmount ? gte(sales.amountUnits, toUnits(query.minAmount)) : undefined,
      query.maxAmount ? lte(sales.amountUnits, toUnits(query.maxAmount)) : undefined,
    ];
    if (query.search) {
      const like = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
      const reference = parseReference(query.search);
      conditions.push(
        or(
          ilike(sales.saleCode, like),
          ilike(sales.merchantReference, like),
          eq(sales.settledTxHash, query.search.toLowerCase()),
          reference === null ? undefined : eq(sales.paymentRef, reference),
        ),
      );
    }
    const where = and(...conditions);
    // Tab counts ignore the status filter itself.
    const anyStatus = and(...conditions.filter((_, i) => i !== 1));
    const [rows, [total], statuses] = await Promise.all([
      this.db
        .select({
          sale: sales,
          otherPayments: sql<number>`(
            select count(*)::int from payments p
            where p.sale_id = sales.id and p.id is distinct from sales.settled_payment_id
          )`,
        })
        .from(sales)
        .where(where)
        .orderBy(desc(sales.createdAt), desc(sales.id))
        .limit(query.limit)
        .offset(query.offset),
      this.db.select({ value: count() }).from(sales).where(where),
      this.db
        .select({ status: sales.status, value: count() })
        .from(sales)
        .where(anyStatus)
        .groupBy(sales.status),
    ]);
    return {
      total: total!.value,
      counts: Object.fromEntries(
        SALE_STATUSES.map((s) => [s, statuses.find((row) => row.status === s)?.value ?? 0]),
      ),
      sales: rows.map((row) => ({ ...this.summary(row.sale), otherPayments: row.otherPayments })),
    };
  }

  async detail(merchant: Merchant, saleCode: string) {
    const sale = await this.find(merchant, saleCode);
    const [attempts, history, [receipt], [checked]] = await Promise.all([
      this.db
        .select()
        .from(payments)
        .where(eq(payments.saleId, sale.id))
        .orderBy(asc(payments.ledgerClosedAt)),
      this.db.select().from(auditLog).where(eq(auditLog.saleId, sale.id)).orderBy(asc(auditLog.at)),
      this.db.select().from(receipts).where(eq(receipts.saleId, sale.id)),
      this.db
        .select()
        .from(reconciliations)
        .where(eq(reconciliations.saleId, sale.id))
        .orderBy(desc(reconciliations.runAt))
        .limit(1),
    ]);
    const view = (payment: (typeof attempts)[number]) =>
      paymentView(payment, this.rpc.usdcContract, this.env.EXPLORER_URL);
    const settled = attempts.find((payment) => payment.id === sale.settledPaymentId);
    return {
      ...this.summary(sale),
      settledPayment: settled ? view(settled) : null,
      attempts: attempts.map(view),
      receipt: receipt
        ? { number: receipt.receiptNumber, url: `${this.env.APP_URL}/r/${receipt.publicToken}` }
        : null,
      reconciliation: checked
        ? {
            result: checked.result,
            differences: checked.differences,
            checkedAt: checked.runAt.toISOString(),
          }
        : null,
      history: history.map((entry) => ({
        at: entry.at.toISOString(),
        actor: entry.actor,
        action: entry.action,
        before: entry.before,
        after: entry.after,
      })),
    };
  }

  async cancel(merchant: Merchant, saleCode: string) {
    const sale = await this.find(merchant, saleCode);
    const cancelled = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(sales)
        .set({ status: 'cancelled', closedAt: new Date() })
        .where(
          and(
            eq(sales.id, sale.id),
            eq(sales.status, 'pending'),
            // A payment is being checked. Let it finish first.
            sql`not exists (
              select 1 from ${payments}
              where ${payments.verdict} = 'PENDING'
                and (${payments.saleId} = ${sale.id} or ${payments.toAddress} = ${sale.destination})
            )`,
          ),
        )
        .returning();
      if (!row) return null;
      await tx.insert(auditLog).values({
        merchantId: merchant.id,
        saleId: row.id,
        actor: 'merchant',
        action: 'sale.cancelled',
        before: { status: 'pending' },
        after: { status: 'cancelled' },
      });
      return row;
    });
    if (cancelled) return this.summary(cancelled);

    const current = await this.find(merchant, saleCode);
    if (current.status === 'pending') {
      throw ApiError.conflict('payment_in_progress', 'A payment is being checked. Try again shortly.');
    }
    throw ApiError.conflict('sale_closed', `This sale is already ${current.status}.`);
  }

  private async find(merchant: Merchant, saleCode: string): Promise<Sale> {
    const [sale] = await this.db
      .select()
      .from(sales)
      .where(and(eq(sales.merchantId, merchant.id), eq(sales.saleCode, saleCode.toUpperCase())));
    if (!sale) throw ApiError.notFound('Sale');
    return sale;
  }

  private async byIdempotencyKey(merchant: Merchant, key: string): Promise<Sale | null> {
    const [sale] = await this.db
      .select()
      .from(sales)
      .where(and(eq(sales.merchantId, merchant.id), eq(sales.idempotencyKey, key)));
    return sale ?? null;
  }

  private repeat(sale: Sale, request: { amountUnits: bigint; destination: string }) {
    if (sale.amountUnits !== request.amountUnits || sale.destination !== request.destination) {
      throw ApiError.conflict('key_reused', 'This request key was used for a different sale.');
    }
    return this.summary(sale);
  }

  private summary(sale: Sale) {
    return {
      saleCode: sale.saleCode,
      status: sale.status,
      amount: formatUnits(sale.amountUnits),
      asset: sale.assetCode,
      assetIssuer: sale.assetIssuer,
      destination: sale.destination,
      paymentReference: sale.paymentRef.toString(),
      muxedAddress: muxedAddress(sale.destination, sale.paymentRef),
      merchantReference: sale.merchantReference,
      description: sale.description,
      checkoutToken: sale.checkoutToken,
      checkoutUrl: `${this.env.APP_URL}/pay/${sale.checkoutToken}`,
      createdAt: sale.createdAt.toISOString(),
      expiresAt: sale.expiresAt.toISOString(),
      closedAt: sale.closedAt?.toISOString() ?? null,
      paidAt: sale.paidAt?.toISOString() ?? null,
      amountReceived: sale.receivedUnits === null ? null : formatUnits(sale.receivedUnits),
      surplus: sale.surplusUnits === null ? null : formatUnits(sale.surplusUnits),
      txHash: sale.settledTxHash,
      explorerUrl: sale.settledTxHash ? `${this.env.EXPLORER_URL}/tx/${sale.settledTxHash}` : null,
    };
  }
}

/** Filter amounts may be zero, unlike sale amounts. */
function toUnits(amount: string): bigint {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole!) * UNITS_PER_USDC + BigInt(fraction.padEnd(7, '0'));
}
