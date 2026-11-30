import { Inject, Injectable } from '@nestjs/common';
import { formatUnits, referenceCandidates } from '@counterpay/core';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DB, type Db } from '../../database/database.module.js';
import { reconciliations, sales, type Sale } from '../../database/schema.js';
import { HorizonService } from '../../stellar/horizon.service.js';
import type { HorizonPayment } from '../../stellar/types.js';

type Difference = { field: string; sale: string; chain: string };
type Result = (typeof reconciliations.$inferSelect)['result'];

/** Compares settled sales with Horizon. Reports problems, never changes a sale. */
@Injectable()
export class ReconciliationService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly horizon: HorizonService,
  ) {}

  /** Paid sales with no conclusive result in the last day. */
  async runDue(merchantId?: string, limit = 200): Promise<number> {
    const due = await this.db
      .select()
      .from(sales)
      .where(
        and(
          eq(sales.status, 'paid'),
          merchantId ? eq(sales.merchantId, merchantId) : undefined,
          sql`not exists (
            select 1 from ${reconciliations} r
            where r.sale_id = ${sales.id} and r.result <> 'unavailable'
              and r.run_at > now() - interval '1 day'
          )`,
        ),
      )
      .orderBy(desc(sales.paidAt))
      .limit(limit);
    for (const sale of due) await this.reconcile(sale);
    return due.length;
  }

  async runOne(merchantId: string, saleCode: string): Promise<boolean> {
    const [sale] = await this.db
      .select()
      .from(sales)
      .where(
        and(
          eq(sales.merchantId, merchantId),
          eq(sales.saleCode, saleCode),
          eq(sales.status, 'paid'),
        ),
      );
    if (!sale) return false;
    await this.reconcile(sale);
    return true;
  }

  async latest(merchantId: string, page: { limit: number; offset: number }) {
    const newest = this.db
      .selectDistinctOn([reconciliations.saleId])
      .from(reconciliations)
      .orderBy(reconciliations.saleId, desc(reconciliations.runAt))
      .as('newest');
    const rows = await this.db
      .select({
        saleCode: sales.saleCode,
        amountUnits: sales.amountUnits,
        receivedUnits: sales.receivedUnits,
        paidAt: sales.paidAt,
        txHash: sales.settledTxHash,
        result: newest.result,
        differences: newest.differences,
        checkedAt: newest.runAt,
      })
      .from(sales)
      .leftJoin(newest, eq(newest.saleId, sales.id))
      .where(and(eq(sales.merchantId, merchantId), eq(sales.status, 'paid')))
      .orderBy(desc(sales.paidAt))
      .limit(page.limit)
      .offset(page.offset);
    return rows.map((row) => ({
      saleCode: row.saleCode,
      amountRequested: formatUnits(row.amountUnits),
      amountReceived: formatUnits(row.receivedUnits!),
      paidAt: row.paidAt!.toISOString(),
      txHash: row.txHash!,
      result: row.result ?? ('not_checked' as const),
      differences: row.differences ?? [],
      checkedAt: row.checkedAt?.toISOString() ?? null,
    }));
  }

  private async reconcile(sale: Sale): Promise<void> {
    let found: HorizonPayment[] | null;
    try {
      found = await this.horizon.transactionPayments(sale.settledTxHash!);
    } catch {
      await this.store(sale.id, 'unavailable', []);
      return;
    }
    if (!found) {
      await this.store(sale.id, 'not_found', []);
      return;
    }
    const differences = compare(sale, found);
    await this.store(sale.id, differences.length ? 'mismatch' : 'matched', differences);
  }

  private async store(saleId: string, result: Result, differences: Difference[]) {
    await this.db.insert(reconciliations).values({ saleId, result, differences });
  }
}

function compare(sale: Sale, payments: HorizonPayment[]): Difference[] {
  const names = (payment: HorizonPayment) =>
    referenceCandidates(payment.toMuxedId, payment.memo).some(
      (ref) => ref.value === sale.paymentRef,
    );
  const differencesFor = (payment: HorizonPayment): Difference[] => {
    const fields: [string, string, string][] = [
      ['status', 'successful', payment.succeeded ? 'successful' : 'failed'],
      ['asset', sale.assetContract, payment.assetContract ?? 'unknown'],
      ['recipient', sale.destination, payment.to],
      ['amount', formatUnits(sale.receivedUnits!), formatUnits(payment.amountUnits)],
      ['time', sale.paidAt!.toISOString(), payment.closedAt.toISOString()],
      ['reference', sale.paymentRef.toString(), names(payment) ? sale.paymentRef.toString() : 'absent'],
    ];
    return fields
      .filter(([, expected, actual]) => expected !== actual)
      .map(([field, expected, actual]) => ({ field, sale: expected, chain: actual }));
  };
  // A transaction may hold several payments. Compare with the closest one.
  return (
    payments.map(differencesFor).sort((a, b) => a.length - b.length)[0] ?? [
      { field: 'payment', sale: 'present', chain: 'absent' },
    ]
  );
}
