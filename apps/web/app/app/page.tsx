'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icon';
import { attentionText } from '@/components/attention-text';
import { PaymentChart } from '@/components/payment-chart';
import { SalesTable } from '@/components/sales-table';
import { Page, useMerchant } from '@/components/shell';
import { CardHead, Empty, Notice, SALE_LOOK, Tile, VERDICT_LOOK } from '@/components/ui';
import { useApi } from '@/lib/api';
import { day, isoDay } from '@/lib/format';
import type { Attention, Confirmed, SaleList, SaleStatus, Summary } from '@/lib/types';

const ORDER: SaleStatus[] = ['paid', 'pending', 'failed', 'expired', 'cancelled'];
const COLOUR: Record<SaleStatus, string> = { paid: '#12906C', pending: '#5B6EE1', failed: '#D9583B', expired: '#B4BBD0', cancelled: '#B4BBD0' };
const LIVE = { refreshInterval: 5_000 };

export default function Home() {
  const merchant = useMerchant();
  const router = useRouter();
  const zone = merchant.timezone;
  const today = isoDay(zone);
  const { data: summary } = useApi<Summary>(`/reports/summary?from=${today}&to=${today}`, LIVE);
  const { data: confirmed } = useApi<Confirmed[]>(`/reports/confirmed?from=${today}&to=${today}`, LIVE);
  const { data: attention } = useApi<Attention>('/payments/needs-attention?limit=4', LIVE);
  const { data: recent } = useApi<SaleList>('/sales?limit=8', LIVE);
  const total = summary ? ORDER.reduce((n, s) => n + summary.salesByStatus[s], 0) : 0;

  return (
    <Page
      title={<h1>Home</h1>}
      actions={
        <>
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const q = String(new FormData(event.currentTarget).get('q')).trim();
              if (q) router.push(`/app/sales?search=${encodeURIComponent(q)}`);
            }}
          >
            <label className="field search">
              <Icon name="search" size={16} />
              <span className="sr">Search sales</span>
              <input name="q" placeholder="Sale ID, reference or hash" />
            </label>
          </form>
          <Link className="btn" href="/app/reports">
            <Icon name="cal" size={16} />
            {day(new Date().toISOString(), zone)}
          </Link>
        </>
      }
    >
      {!merchant.defaultAddress && (
        <Notice tone="info" title="Add your receiving address to take your first payment.">
          <Link href="/app/settings">Open settings</Link>
        </Notice>
      )}
      <div className="cols even">
        <section className="card today">
          <img src="/art/market-strip.png" alt="" />
          <div>
            <p>Confirmed today</p>
            <p className="figure display">{summary?.confirmedVolume ?? '0.00'}<small>USDC</small></p>
            <p>
              {summary?.confirmedCount ?? 0} {summary?.confirmedCount === 1 ? 'payment' : 'payments'}
              {summary && Number(summary.surplus) > 0 && `, plus ${summary.surplus} extra kept apart`}
            </p>
          </div>
        </section>
        <section className="card">
          <CardHead title={`${total} ${total === 1 ? 'sale' : 'sales'} today`} href="/app/sales" linkText="All sales" />
          {total > 0 && summary && (
            <div className="seg" aria-hidden="true">
              {ORDER.filter((s) => summary.salesByStatus[s]).map((s) => (
                <span key={s} style={{ flex: `${summary.salesByStatus[s]} 1 0`, background: COLOUR[s] }} />
              ))}
            </div>
          )}
          <ul className="legend">
            {ORDER.map((s) => (
              <li key={s}>
                <span style={{ color: COLOUR[s], display: 'inline-flex' }}><Icon name={SALE_LOOK[s].icon} size={16} width={2} /></span>
                {SALE_LOOK[s].label}
                <strong>{summary?.salesByStatus[s] ?? 0}</strong>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <CardHead title="Payments"><span>USDC, by time paid</span></CardHead>
          {confirmed && <PaymentChart payments={confirmed} timeZone={zone} />}
        </section>
        <section className="card">
          <CardHead title="Needs attention" href="/app/attention" linkText={attention?.open ? `All ${attention.open}` : 'Open'} />
          {attention?.payments.length === 0 && <Empty icon="check" title="Nothing to sort out" />}
          {attention?.payments.map((p) => {
            const text = attentionText(p);
            return (
              <Link key={p.id} className="item" href="/app/attention">
                <Tile look={VERDICT_LOOK[p.verdict]} />
                <span className="grow"><b>{text.title}</b><span className="small muted">{text.reason}</span></span>
                <Icon name="chev" size={16} />
              </Link>
            );
          })}
        </section>
      </div>
      <section className="card" style={{ overflow: 'hidden' }}>
        <CardHead title="Recent sales" href="/app/sales" linkText="View all" />
        {recent?.sales.length === 0 && (
          <Empty icon="sales" title="No sales yet">
            <Link href="/new">Make your first sale</Link>
          </Empty>
        )}
        {!!recent?.sales.length && <SalesTable sales={recent.sales} timeZone={zone} />}
      </section>
    </Page>
  );
}
