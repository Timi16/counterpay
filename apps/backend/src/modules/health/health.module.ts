import { Controller, Get, Inject, Module } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { eq } from 'drizzle-orm';
import { NETWORK } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { watcherState } from '../../database/schema.js';
import { Public } from '../auth/auth.module.js';

const STALE_MS = 60_000;

@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  async health() {
    const [state] = await this.db
      .select()
      .from(watcherState)
      .where(eq(watcherState.network, NETWORK));
    const now = Date.now();
    const heartbeatAge = state ? now - state.updatedAt.getTime() : null;
    return {
      api: 'ok',
      network: NETWORK,
      worker: !state
        ? 'never_started'
        : state.haltedReason
          ? 'halted'
          : heartbeatAge! > STALE_MS
            ? 'stale'
            : 'ok',
      haltedReason: state?.haltedReason ?? null,
      processedLedger: state?.processedLedger ?? null,
      ledgerLagSeconds: state?.processedClosedAt
        ? Math.max(0, Math.round((now - state.processedClosedAt.getTime()) / 1000))
        : null,
    };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
