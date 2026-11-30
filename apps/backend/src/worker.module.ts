import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { ReconciliationService } from './modules/reconciliation/reconciliation.service.js';
import { StellarModule } from './stellar/stellar.module.js';
import { DiagnosticsService } from './worker/diagnostics.service.js';
import { ExpirerService } from './worker/expirer.service.js';
import { JobRunner } from './worker/job-runner.js';
import { VerifierService } from './worker/verifier.service.js';
import { WatcherService } from './worker/watcher.service.js';

@Module({
  imports: [ConfigModule, DatabaseModule, StellarModule],
  providers: [
    WatcherService,
    VerifierService,
    ExpirerService,
    DiagnosticsService,
    ReconciliationService,
    JobRunner,
  ],
})
export class WorkerModule {}
