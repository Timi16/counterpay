import { Controller, Get, Header, Inject, Injectable, Module, Query, StreamableFile } from '@nestjs/common';
import { SALE_STATUSES, formatUnits, toCsv, type SaleStatus } from '@counterpay/core';
import { IsOptional } from 'class-validator';
import { and, count, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import { today, withinDays } from '../../common/period.js';
import { IsDay } from '../../common/validation.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { confirmedSales, payments, sales, type Merchant } from '../../database/schema.js';
import { CurrentMerchant } from '../auth/auth.module.js';
import { RpcService } from '../../stellar/rpc.service.js';
import { paymentView } from '../payments/payment-view.js';
import { PaymentsModule, PaymentsService } from '../payments/payments.module.js';
import { PageDto } from '../sales/sales.dto.js';
import { ReconciliationService } from '../reconciliation/reconciliation.service.js';

const MAX_DAYS = 366;

export class PeriodDto {
  /** First day, in the merchant's timezone. Defaults to today. */
  @IsOptional() @IsDay()
  from?: string;

  /** Last day, included. Defaults to today. */
  @IsOptional() @IsDay()
  to?: string;
}

interface Totals {
  confirmedCount: number;
  confirmedVolume: string;
  surplus: string;
}

@Injectable()
export class ReportsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly rpc: RpcService,
    private readonly payments: PaymentsService,
  ) {}

  async summary(merchant: Merchant, query: PeriodDto) {
    const { from, to } = period(merchant, query);
    const [totals, byStatus] = await Promise.all([
      this.totals(merchant, from, to),
      this.statuses(merchant, from, to),
    ]);
    return { from, to, timezone: merchant.timezone, ...totals, salesByStatus: byStatus };
  }

  async daily(merchant: Merchant, query: PeriodDto) {
    const { from, to } = period(merchant, query);
    const day = sql<string>`to_char(${confirmedSales.paidAt} at time zone ${merchant.timezone}, 'YYYY-MM-DD')`;
    const createdDay = sql<string>`to_char(${sales.createdAt} at time zone ${merchant.timezone}, 'YYYY-MM-DD')`;

    const [paid, created] = await Promise.all([
      this.db
        .select({
          day: day.as('day'),
          count: count(),
          volume: sql<string>`sum(${confirmedSales.amountUnits})::text`,
          surplus: sql<string>`sum(${confirmedSales.surplusUnits})::text`,
          first: sql<string>`min(${confirmedSales.paidAt})`,
          last: sql<string>`max(${confirmedSales.paidAt})`,
        })
        .from(confirmedSales)
        .where(
          and(
            eq(confirmedSales.merchantId, merchant.id),
            ...withinDays(confirmedSales.paidAt, merchant.timezone, from, to),
          ),
        )
        .groupBy(sql`1`),
      this.db
        .select({ day: createdDay.as('day'), status: sales.status, count: count() })
        .from(sales)
        .where(
          and(
            eq(sales.merchantId, merchant.id),
            ...withinDays(sales.createdAt, merchant.timezone, from, to),
          ),
        )
        .groupBy(sql`1`, sales.status),
    ]);

    const days = [];
    for (let date = to; date >= from; date = addDays(date, -1)) {
      const confirmed = paid.find((row) => row.day === date);
      const volume = BigInt(confirmed?.volume ?? 0);
      const confirmedCount = confirmed?.count ?? 0;
      days.push({
        date,
        confirmedCount,
        confirmedVolume: formatUnits(volume),
        average: formatUnits(confirmedCount ? volume / BigInt(confirmedCount) : 0n),
        surplus: formatUnits(BigInt(confirmed?.surplus ?? 0)),
        firstPaymentAt: confirmed ? new Date(confirmed.first).toISOString() : null,
        lastPaymentAt: confirmed ? new Date(confirmed.last).toISOString() : null,
        salesCreatedByStatus: statusCounts(created.filter((row) => row.day === date)),
      });
    }
    return { from, to, timezone: merchant.timezone, days, ...(await this.totals(merchant, from, to)) };
  }

  /** Confirmed payments in order, for the chart. */
  async confirmed(merchant: Merchant, query: PeriodDto) {
    const { from, to } = period(merchant, query);
    const rows = await this.db
      .select()
      .from(confirmedSales)
      .where(
        and(
          eq(confirmedSales.merchantId, merchant.id),
          ...withinDays(confirmedSales.paidAt, merchant.timezone, from, to),
        ),
      )
      .orderBy(confirmedSales.paidAt)
      .limit(500);
    return rows.map((row) => ({
      saleCode: row.saleCode,
      amount: formatUnits(row.amountUnits),
      paidAt: row.paidAt!.toISOString(),
    }));
  }

  /** Payments in the period that are not part of confirmed volume, and why. */
  async notCounted(merchant: Merchant, query: PeriodDto) {
    const { from, to } = period(merchant, query);
    const rows = await this.db
      .select({ payment: payments, saleCode: sales.saleCode, saleAmount: sales.amountUnits })
      .from(payments)
      .leftJoin(sales, eq(sales.id, payments.saleId))
      .where(
        and(
          or(
            this.payments.visibleTo(merchant),
            and(eq(sales.merchantId, merchant.id), eq(payments.verdict, 'TX_FAILED')),
          ),
          ...withinDays(payments.ledgerClosedAt, merchant.timezone, from, to),
        ),
      )
      .orderBy(desc(payments.ledgerClosedAt))
      .limit(200);
    // Money that reached the address but is in no total. A failed transaction
    // moved nothing, a payment to another address never arrived, and an
    // overpaid sale leaves out only its surplus.
    let units = 0n;
    for (const { payment, saleAmount } of rows) {
      if (payment.assetContract !== this.rpc.usdcContract) continue;
      if (payment.verdict === 'TX_FAILED' || payment.verdict === 'WRONG_RECIPIENT') continue;
      units +=
        payment.verdict === 'VALID_OVERPAID'
          ? payment.amountUnits - (saleAmount ?? 0n)
          : payment.amountUnits;
    }
    return {
      from,
      to,
      usdcNotCounted: formatUnits(units),
      payments: rows.map(({ payment, saleCode, saleAmount }) => ({
        saleCode,
        requested: saleAmount === null ? null : formatUnits(saleAmount),
        ...paymentView(payment, this.rpc.usdcContract, this.env.EXPLORER_URL),
      })),
    };
  }

  /**
   * Paid sales appear by payment day and others by creation day. Only confirmed
   * sales fill `confirmed_amount`, so summing it equals confirmed volume.
   */
  async csv(merchant: Merchant, query: PeriodDto) {
    const { from, to } = period(merchant, query);
    const unconfirmed = SALE_STATUSES.filter((status) => status !== 'paid');
    const [confirmed, others] = await Promise.all([
      this.db
        .select({ sale: sales, txHash: confirmedSales.txHash })
        .from(confirmedSales)
        .innerJoin(sales, sql`${sales.id}::text = ${confirmedSales.saleId}::text`)
        .where(
          and(
            eq(confirmedSales.merchantId, merchant.id),
            ...withinDays(confirmedSales.paidAt, merchant.timezone, from, to),
          ),
        )
        .orderBy(desc(confirmedSales.paidAt)),
      this.db
        .select()
        .from(sales)
        .where(
          and(
            eq(sales.merchantId, merchant.id),
            inArray(sales.status, unconfirmed),
            ...withinDays(sales.createdAt, merchant.timezone, from, to),
          ),
        )
        .orderBy(desc(sales.createdAt)),
    ]);
    const row = (sale: typeof sales.$inferSelect, txHash: string | null) => [
      sale.saleCode,
      sale.merchantReference,
      sale.status,
      formatUnits(sale.amountUnits),
      txHash ? formatUnits(sale.amountUnits) : '',
      sale.receivedUnits === null ? '' : formatUnits(sale.receivedUnits),
      sale.assetCode,
      sale.createdAt.toISOString(),
      sale.expiresAt.toISOString(),
      sale.paidAt?.toISOString() ?? '',
      txHash,
      // Quoted as text by spreadsheets that would otherwise round 19 digits.
      `ref:${sale.paymentRef}`,
    ];
    const content = toCsv(
      [
        'sale_id',
        'merchant_reference',
        'status',
        'amount_requested',
        'confirmed_amount',
        'amount_received',
        'asset',
        'created_at_utc',
        'expires_at_utc',
        'paid_at_utc',
        'tx_hash',
        'payment_reference',
      ],
      [
        ...confirmed.map(({ sale, txHash }) => row(sale, txHash)),
        ...others.map((sale) => row(sale, null)),
      ],
    );
    return { name: `counterpay-sales-${from}-to-${to}.csv`, content };
  }

  private async totals(merchant: Merchant, from: string, to: string): Promise<Totals> {
    const [row] = await this.db
      .select({
        count: count(),
        volume: sql<string>`coalesce(sum(${confirmedSales.amountUnits}), 0)::text`,
        surplus: sql<string>`coalesce(sum(${confirmedSales.surplusUnits}), 0)::text`,
      })
      .from(confirmedSales)
      .where(
        and(
          eq(confirmedSales.merchantId, merchant.id),
          ...withinDays(confirmedSales.paidAt, merchant.timezone, from, to),
        ),
      );
    return {
      confirmedCount: row!.count,
      confirmedVolume: formatUnits(BigInt(row!.volume)),
      surplus: formatUnits(BigInt(row!.surplus)),
    };
  }

  private async statuses(merchant: Merchant, from: string, to: string) {
    const rows = await this.db
      .select({ status: sales.status, count: count() })
      .from(sales)
      .where(
        and(
          eq(sales.merchantId, merchant.id),
          ...withinDays(sales.createdAt, merchant.timezone, from, to),
        ),
      )
      .groupBy(sales.status);
    return statusCounts(rows);
  }
}

function statusCounts(rows: { status: SaleStatus; count: number }[]): Record<SaleStatus, number> {
  return Object.fromEntries(
    SALE_STATUSES.map((status) => [status, rows.find((row) => row.status === status)?.count ?? 0]),
  ) as Record<SaleStatus, number>;
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function period(merchant: Merchant, query: PeriodDto): { from: string; to: string } {
  const to = query.to ?? (query.from ? maxDay(query.from, today(merchant.timezone)) : today(merchant.timezone));
  const from = query.from ?? to;
  if (from > to) throw ApiError.invalid('bad_period', 'The first day must not be after the last.');
  if (addDays(from, MAX_DAYS) <= to) {
    throw ApiError.invalid('period_too_long', 'Choose a period of one year or less.');
  }
  return { from, to };
}

const maxDay = (a: string, b: string) => (a > b ? a : b);

@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  @Get('summary')
  summary(@CurrentMerchant() merchant: Merchant, @Query() query: PeriodDto) {
    return this.reports.summary(merchant, query);
  }

  @Get('daily')
  daily(@CurrentMerchant() merchant: Merchant, @Query() query: PeriodDto) {
    return this.reports.daily(merchant, query);
  }

  @Get('confirmed')
  confirmed(@CurrentMerchant() merchant: Merchant, @Query() query: PeriodDto) {
    return this.reports.confirmed(merchant, query);
  }

  @Get('not-counted')
  notCounted(@CurrentMerchant() merchant: Merchant, @Query() query: PeriodDto) {
    return this.reports.notCounted(merchant, query);
  }

  @Get('sales.csv')
  @Header('Cache-Control', 'no-store')
  async csv(@CurrentMerchant() merchant: Merchant, @Query() query: PeriodDto) {
    const { name, content } = await this.reports.csv(merchant, query);
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${name}"`,
    });
  }

  @Get('reconciliation')
  latest(@CurrentMerchant() merchant: Merchant, @Query() page: PageDto) {
    return this.reconciliation.latest(merchant.id, page);
  }
}

@Module({ imports: [PaymentsModule], controllers: [ReportsController], providers: [ReportsService, ReconciliationService] })
export class ReportsModule {}
