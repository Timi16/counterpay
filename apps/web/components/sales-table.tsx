'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { when } from '@/lib/format';
import type { ListedSale } from '@/lib/types';
import { HashLink, Pill, SALE_LOOK } from './ui';

export function SalesTable({ sales, timeZone }: { sales: ListedSale[]; timeZone: string }) {
  const router = useRouter();
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Sale</th>
            <th scope="col">Status</th>
            <th scope="col" className="hide-sm">Created</th>
            <th scope="col" className="hide-sm">Transaction</th>
            <th scope="col" className="r">USDC</th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => (
            <tr
              key={sale.saleCode}
              style={{ cursor: 'pointer' }}
              onClick={(event) => {
                if (!(event.target as HTMLElement).closest('a')) router.push(`/app/sales/${sale.saleCode}`);
              }}
            >
              <td>
                <Link className="code" href={`/app/sales/${sale.saleCode}`}>{sale.saleCode}</Link>
                {sale.merchantReference && <span className="small muted hide-sm" style={{ marginLeft: 10 }}>{sale.merchantReference}</span>}
              </td>
              <td>
                <span className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
                  <Pill look={SALE_LOOK[sale.status]} />
                  {sale.surplus && Number(sale.surplus) > 0 && <span className="chip hide-sm">{sale.surplus} extra</span>}
                  {sale.otherPayments > 0 && (
                    <span className="chip hide-sm">{sale.otherPayments} other {sale.otherPayments === 1 ? 'payment' : 'payments'}</span>
                  )}
                </span>
              </td>
              <td className="muted num hide-sm">{when(sale.createdAt, timeZone)}</td>
              <td className="hide-sm">
                {sale.txHash && sale.explorerUrl ? <HashLink hash={sale.txHash} url={sale.explorerUrl} /> : <span className="small muted">No payment counted</span>}
              </td>
              <td className="amt">{sale.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
