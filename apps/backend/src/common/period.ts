import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

/**
 * Limits a time column to whole days in a timezone. The end day is included,
 * and the end instant is excluded so no row lands in two periods.
 */
export function withinDays(
  column: AnyColumn | SQL,
  timezone: string,
  from?: string,
  to?: string,
): SQL[] {
  const conditions: SQL[] = [];
  if (from) conditions.push(sql`${column} >= (${from}::date::timestamp at time zone ${timezone})`);
  if (to) conditions.push(sql`${column} < ((${to}::date + 1)::timestamp at time zone ${timezone})`);
  return conditions;
}

/** Today's date in a timezone, as YYYY-MM-DD. */
export function today(timezone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
