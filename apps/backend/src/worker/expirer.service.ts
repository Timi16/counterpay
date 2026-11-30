import { Inject, Injectable, Logger } from '@nestjs/common';
import { FAILED_ATTEMPT_VERDICTS } from '@counterpay/core';
import { sql } from 'drizzle-orm';
import { NETWORK } from '../config/env.js';
import { DB, type Db } from '../database/database.module.js';

/** Closes sales whose deadline has passed. */
@Injectable()
export class ExpirerService {
  private readonly logger = new Logger(ExpirerService.name);

  constructor(@Inject(DB) private readonly db: Db) {}

  async tick(): Promise<void> {
    const badAttempts = sql.join(
      FAILED_ATTEMPT_VERDICTS.map((verdict) => sql`${verdict}`),
      sql`, `,
    );
    // One statement, so the watcher position, the unjudged payments and the sale
    // are read together. A sale locked by a settlement is re-checked afterwards.
    const closed = await this.db.execute<{ sale_code: string; status: string }>(sql`
      with closed as (
        update sales s
        set closed_at = now(),
            status = (case when exists (
              select 1 from payments p
              where p.sale_id = s.id and p.verdict::text in (${badAttempts})
            ) then 'failed' else 'expired' end)::sale_status
        from watcher_state w
        where s.status = 'pending'
          and w.network = ${NETWORK}
          and s.network = w.network
          and w.halted_reason is null
          and w.processed_closed_at > s.expires_at
          and not exists (
            select 1 from payments p
            where p.verdict = 'PENDING'
              and (p.sale_id = s.id or p.to_address = s.destination)
              and p.ledger_closed_at <= s.expires_at
          )
        returning s.id, s.merchant_id, s.sale_code, s.status
      ), logged as (
        insert into audit_log (merchant_id, sale_id, actor, action, before, after)
        select merchant_id, id, 'expirer', 'sale.' || status::text,
               '{"status":"pending"}'::jsonb, jsonb_build_object('status', status)
        from closed
      )
      select sale_code, status from closed
    `);
    for (const sale of closed.rows) this.logger.log(`${sale.sale_code} → ${sale.status}`);
  }
}
