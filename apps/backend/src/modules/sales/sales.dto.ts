import { SALE_STATUSES, type SaleStatus } from '@counterpay/core';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { IsDay, IsStellarAccount, Trimmed } from '../../common/validation.js';

export class CreateSaleDto {
  /** USDC amount as text, for example "12.50". */
  @Trimmed() @IsString() @MaxLength(24)
  amount: string;

  /** Receiving account. Defaults to the one in settings. */
  @IsOptional() @Trimmed() @IsStellarAccount()
  destination?: string;

  @IsOptional() @Trimmed() @IsString() @MaxLength(64)
  merchantReference?: string;

  @IsOptional() @Trimmed() @IsString() @MaxLength(200)
  description?: string;

  @IsOptional() @IsInt() @Min(2) @Max(1440)
  expiryMinutes?: number;
}

export class PageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 25;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000)
  offset = 0;
}

export class ListSalesDto extends PageDto {
  /** Matches a sale ID, merchant reference, payment reference or transaction hash. */
  @IsOptional() @Trimmed() @IsString() @MaxLength(80)
  search?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (Array.isArray(value) ? value : [value]))
  @IsIn(SALE_STATUSES, { each: true })
  status?: SaleStatus[];

  /** First creation day, in the merchant's timezone. */
  @IsOptional() @IsDay()
  from?: string;

  /** Last creation day, included. */
  @IsOptional() @IsDay()
  to?: string;

  @IsOptional() @Matches(/^\d{1,12}(\.\d{1,7})?$/)
  minAmount?: string;

  @IsOptional() @Matches(/^\d{1,12}(\.\d{1,7})?$/)
  maxAmount?: string;
}
