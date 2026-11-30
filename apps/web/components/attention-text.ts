import { shortAddress, units } from '@/lib/format';
import type { ListedPayment } from '@/lib/types';

/** What happened, why, and what to do, in shop words. */
export function attentionText(p: ListedPayment): { title: string; reason: string; next: string; to: string } {
  const sent = `${p.amount} ${p.asset}`;
  const from = shortAddress(p.from);
  const giveBack = { next: `Return ${sent}`, to: `to ${from}` };
  switch (p.verdict) {
    case 'UNMATCHED':
      return { title: `${sent}, no sale`, reason: 'Sent without a sale reference', next: 'Ask, then return it', to: `from ${from}` };
    case 'LATE':
      return { title: `${sent}, too late`, reason: 'The sale had already expired', ...giveBack };
    case 'DUPLICATE':
      return { title: `${sent}, paid twice`, reason: 'The sale was already paid', ...giveBack };
    case 'SALE_CLOSED':
      return { title: `${sent}, sale closed`, reason: 'The sale was cancelled or closed', ...giveBack };
    case 'BEFORE_SALE':
      return { title: `${sent}, too early`, reason: 'Sent before the sale existed', ...giveBack };
    case 'UNDERPAID':
      return { title: `${p.amount} of ${p.requested ?? '?'} USDC`, reason: 'Too little, so it did not count', ...giveBack };
    case 'WRONG_ASSET':
      return p.asset === 'counterfeit USDC'
        ? { title: sent, reason: 'From another issuer, so not real USDC', next: 'Don’t accept it', to: `from ${from}` }
        : { title: sent, reason: 'Not USDC, so it did not count', ...giveBack };
    case 'WRONG_RECIPIENT':
      return { title: `${sent}, other address`, reason: 'It went somewhere else', next: 'Tell the customer', to: `from ${from}` };
    case 'VALID_OVERPAID': {
      const extra = p.requested === null ? null : units(p.amount) - units(p.requested);
      const amount = extra === null ? p.amount : trim(extra);
      return { title: `${amount} USDC extra`, reason: `${p.amount} sent for a ${p.requested ?? ''} sale`, next: `Return ${amount} USDC`, to: `to ${from}` };
    }
    case 'NEEDS_REVIEW':
      return { title: sent, reason: 'It could not be proven automatically', next: 'Check it on Stellar', to: `from ${from}` };
    default:
      return { title: sent, reason: '', next: '', to: '' };
  }
}

function trim(value: bigint): string {
  const fraction = (value % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '').padEnd(2, '0');
  return `${value / 10_000_000n}.${fraction}`;
}
