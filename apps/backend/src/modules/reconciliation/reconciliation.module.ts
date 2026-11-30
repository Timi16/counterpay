import { Controller, HttpCode, Module, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiError } from '../../common/errors.js';
import type { Merchant } from '../../database/schema.js';
import { CurrentMerchant } from '../auth/auth.module.js';
import { ReconciliationService } from './reconciliation.service.js';

@Controller('reconciliation')
export class ReconciliationController {
  constructor(private readonly reconciliation: ReconciliationService) {}

  /** Checks paid sales that have no result from the last day. */
  @Post('run')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async run(@CurrentMerchant() merchant: Merchant) {
    return { checked: await this.reconciliation.runDue(merchant.id, 50) };
  }

  @Post('sales/:saleCode')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async one(@CurrentMerchant() merchant: Merchant, @Param('saleCode') saleCode: string) {
    const done = await this.reconciliation.runOne(merchant.id, saleCode.toUpperCase());
    if (!done) throw ApiError.notFound('Paid sale');
    return { checked: 1 };
  }
}

@Module({ controllers: [ReconciliationController], providers: [ReconciliationService] })
export class ReconciliationModule {}
