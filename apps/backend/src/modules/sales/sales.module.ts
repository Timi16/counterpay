import { Body, Controller, Get, Headers, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiError } from '../../common/errors.js';
import type { Merchant } from '../../database/schema.js';
import { CurrentMerchant } from '../auth/auth.module.js';
import { MerchantsModule } from '../merchants/merchants.module.js';
import { CreateSaleDto, ListSalesDto } from './sales.dto.js';
import { SalesService } from './sales.service.js';

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Post()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  create(
    @CurrentMerchant() merchant: Merchant,
    @Body() body: CreateSaleDto,
    @Headers('idempotency-key') key?: string,
  ) {
    if (key !== undefined && !/^[\w-]{8,64}$/.test(key)) {
      throw ApiError.invalid('bad_key', 'The Idempotency-Key header must be 8 to 64 letters or digits.');
    }
    return this.sales.create(merchant, body, key);
  }

  @Get()
  list(@CurrentMerchant() merchant: Merchant, @Query() query: ListSalesDto) {
    return this.sales.list(merchant, query);
  }

  @Get(':saleCode')
  detail(@CurrentMerchant() merchant: Merchant, @Param('saleCode') saleCode: string) {
    return this.sales.detail(merchant, saleCode);
  }

  @Post(':saleCode/cancel')
  @HttpCode(200)
  cancel(@CurrentMerchant() merchant: Merchant, @Param('saleCode') saleCode: string) {
    return this.sales.cancel(merchant, saleCode);
  }
}

@Module({
  imports: [MerchantsModule],
  controllers: [SalesController],
  providers: [SalesService],
})
export class SalesModule {}
