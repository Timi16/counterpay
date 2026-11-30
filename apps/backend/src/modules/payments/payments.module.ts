import { Controller, Delete, Get, HttpCode, Inject, Injectable, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { formatUnits } from '@counterpay/core';
import { IsIn, IsOptional } from 'class-validator';
import { and, count, desc, eq, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { auditLog, payments, provenAddresses, sales, type Merchant } from '../../database/schema.js';
import { RpcService } from '../../stellar/rpc.service.js';
import { CurrentMerchant } from '../auth/auth.module.js';
import { PageDto } from '../sales/sales.dto.js';
import { paymentView } from './payment-view.js';

const NEEDS_ATTENTION = [
  'VALID_OVERPAID',
  'UNDERPAID',
  'WRONG_RECIPIENT',
  'LATE',
  'SALE_CLOSED',
  'BEFORE_SALE',
  'DUPLICATE',
  'NEEDS_REVIEW',
  'WRONG_ASSET',
] as const;

export class AttentionDto extends PageDto {
  /** "true" lists reviewed payments instead of open ones. */
  @IsOptional() @IsIn(['true', 'false'])
  reviewed?: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly rpc: RpcService,
  ) {}

  /** Payments a merchant may need to act on. */
  async needsAttention(merchant: Merchant, query: AttentionDto) {
    const visible = this.visibleTo(merchant);
    const reviewed = query.reviewed === 'true' ? isNotNull(payments.reviewedAt) : isNull(payments.reviewedAt);
    const [rows, [open]] = await Promise.all([
      this.db
        .select({ payment: payments, saleCode: sales.saleCode, saleAmount: sales.amountUnits })
        .from(payments)
        .leftJoin(sales, eq(sales.id, payments.saleId))
        .where(and(visible, reviewed))
        .orderBy(desc(payments.ledgerClosedAt))
        .limit(query.limit)
        .offset(query.offset),
      this.db
        .select({ value: count() })
        .from(payments)
        .leftJoin(sales, eq(sales.id, payments.saleId))
        .where(and(visible, isNull(payments.reviewedAt))),
    ]);
    return {
      open: open!.value,
      payments: rows.map(({ payment, saleCode, saleAmount }) => ({
        saleCode,
        requested: saleAmount === null ? null : formatUnits(saleAmount),
        ...paymentView(payment, this.rpc.usdcContract, this.env.EXPLORER_URL),
      })),
    };
  }

  /** Hides a payment from the queue, or puts it back. Changes nothing else. */
  async setReviewed(merchant: Merchant, id: string, reviewed: boolean) {
    const [row] = await this.db
      .select({ id: payments.id })
      .from(payments)
      .leftJoin(sales, eq(sales.id, payments.saleId))
      .where(and(eq(payments.id, id), this.visibleTo(merchant)));
    if (!row) throw ApiError.notFound('Payment');
    await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(payments)
        .set({ reviewedAt: reviewed ? new Date() : null })
        .where(eq(payments.id, id))
        .returning({ saleId: payments.saleId });
      await tx.insert(auditLog).values({
        merchantId: merchant.id,
        saleId: updated!.saleId,
        actor: 'merchant',
        action: reviewed ? 'payment.reviewed' : 'payment.unreviewed',
        after: { paymentId: id },
      });
    });
    return { reviewed };
  }

  /**
   * Unmatched payments are visible only for addresses the merchant has proven
   * they control, because two merchants could enter the same address.
   */
  visibleTo(merchant: Merchant) {
    return or(
      and(eq(sales.merchantId, merchant.id), inArray(payments.verdict, [...NEEDS_ATTENTION])),
      and(
        eq(payments.verdict, 'UNMATCHED'),
        inArray(
          payments.toAddress,
          this.db
            .select({ address: provenAddresses.address })
            .from(provenAddresses)
            .where(eq(provenAddresses.merchantId, merchant.id)),
        ),
      ),
    );
  }
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('needs-attention')
  needsAttention(@CurrentMerchant() merchant: Merchant, @Query() query: AttentionDto) {
    return this.payments.needsAttention(merchant, query);
  }

  @Post(':id/review')
  @HttpCode(200)
  review(@CurrentMerchant() merchant: Merchant, @Param('id', ParseUUIDPipe) id: string) {
    return this.payments.setReviewed(merchant, id, true);
  }

  @Delete(':id/review')
  unreview(@CurrentMerchant() merchant: Merchant, @Param('id', ParseUUIDPipe) id: string) {
    return this.payments.setReviewed(merchant, id, false);
  }
}

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
