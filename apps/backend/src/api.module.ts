import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ErrorFilter } from './common/errors.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CheckoutModule } from './modules/checkout/checkout.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { MerchantsModule } from './modules/merchants/merchants.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ReceiptsModule } from './modules/receipts/receipts.module.js';
import { ReconciliationModule } from './modules/reconciliation/reconciliation.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { SalesModule } from './modules/sales/sales.module.js';
import { StellarModule } from './stellar/stellar.module.js';

// VerifierService must never be loaded here. Only the worker settles sales.
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    StellarModule,
    ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }]),
    AuthModule,
    MerchantsModule,
    SalesModule,
    CheckoutModule,
    PaymentsModule,
    ReceiptsModule,
    ReportsModule,
    ReconciliationModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class ApiModule {}
