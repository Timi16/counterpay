import { time, units } from '@/lib/format';
import type { Confirmed } from '@/lib/types';
import { Empty } from './ui';

const SHOWN = 12;

export function PaymentChart({ payments, timeZone }: { payments: Confirmed[]; timeZone: string }) {
  if (!payments.length) return <Empty icon="reports" title="No payments yet">They appear here as they are verified.</Empty>;
  const shown = payments.slice(-SHOWN);
  const top = shown.reduce((max, p) => (units(p.amount) > max ? units(p.amount) : max), 1n);
  return (
    <div className="chart">
      <div className="plot" role="img" aria-label={shown.map((p) => `${p.amount} USDC at ${time(p.paidAt, timeZone)}`).join(', ')}>
        {shown.map((p) => (
          <span key={p.saleCode} title={`${p.saleCode}, ${p.amount} USDC`}>
            {p.amount}
            <i style={{ height: Math.max(3, Number((units(p.amount) * 168n) / top)) }} />
          </span>
        ))}
      </div>
      <div className="axis" aria-hidden="true">
        {shown.map((p) => <span key={p.saleCode}>{time(p.paidAt, timeZone).slice(0, 5)}</span>)}
      </div>
    </div>
  );
}
