'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Icon } from '@/components/icon';
import { SalesTable } from '@/components/sales-table';
import { Page, useMerchant } from '@/components/shell';
import { Empty, Notice, SALE_LOOK } from '@/components/ui';
import { useApi } from '@/lib/api';
import type { SaleList, SaleStatus } from '@/lib/types';

const TABS: SaleStatus[] = ['pending', 'paid', 'expired', 'failed', 'cancelled'];
const SIZE = 25;

/** Filters live in the address, so a view can be kept or shared. */
function Sales() {
  const merchant = useMerchant();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const get = (key: string) => params.get(key) ?? '';
  const [search, setSearch] = useState(get('search'));
  const offset = Number(get('offset')) || 0;

  function set(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    if (!('offset' in changes)) next.delete('offset');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`${pathname}?${next}`, { scroll: false });
  }
  // Search as you type, after a pause.
  useEffect(() => {
    if (search === get('search')) return;
    const timer = setTimeout(() => set({ search: search.trim() }), 300);
    return () => clearTimeout(timer);
  });

  const query = new URLSearchParams(params);
  query.set('limit', String(SIZE));
  const { data, error } = useApi<SaleList>(`/sales?${query}`, { refreshInterval: 5_000, keepPreviousData: true });
  const status = get('status');
  const all = data ? TABS.reduce((n, s) => n + data.counts[s], 0) : 0;
  const filtered = ['search', 'status', 'from', 'to', 'minAmount', 'maxAmount'].some((k) => get(k));

  return (
    <Page
      title={<h1>Sales</h1>}
      actions={
        <a className="btn" href={`/api/reports/sales.csv${get('from') || get('to') ? `?${new URLSearchParams({ ...(get('from') && { from: get('from') }), ...(get('to') && { to: get('to') }) })}` : ''}`}>
          <Icon name="download" size={16} />
          Export {get('from') ? 'period' : 'today'}
        </a>
      }
    >
      {error && <Notice tone="bad" title="Sales could not load.">{error.message}</Notice>}
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="filters">
          <div className="segs" role="group" aria-label="Status">
            <button aria-pressed={!status} onClick={() => set({ status: '' })}>All<small>{all}</small></button>
            {TABS.map((s) => (
              <button key={s} aria-pressed={status === s} onClick={() => set({ status: s })}>
                {SALE_LOOK[s].label}<small>{data?.counts[s] ?? 0}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="filters" style={{ paddingTop: 0 }}>
          <label className="field" style={{ flex: '1 1 260px' }}>
            <Icon name="search" size={16} />
            <span className="sr">Search</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} maxLength={80} placeholder="Sale ID, reference or hash" />
          </label>
          <label className="field">
            <Icon name="cal" size={16} /><span className="sr">From</span>
            <input type="date" value={get('from')} max={get('to') || undefined} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="field">
            to<span className="sr">To</span>
            <input type="date" value={get('to')} min={get('from') || undefined} onChange={(e) => set({ to: e.target.value })} />
          </label>
          <label className="field" style={{ width: 110 }}>
            <span className="sr">Smallest amount</span>
            <input inputMode="decimal" placeholder="Min" defaultValue={get('minAmount')} onBlur={(e) => /^(\d{1,12}(\.\d{1,7})?)?$/.test(e.target.value) && set({ minAmount: e.target.value })} />
          </label>
          <label className="field" style={{ width: 110 }}>
            <span className="sr">Largest amount</span>
            <input inputMode="decimal" placeholder="Max" defaultValue={get('maxAmount')} onBlur={(e) => /^(\d{1,12}(\.\d{1,7})?)?$/.test(e.target.value) && set({ maxAmount: e.target.value })} />
          </label>
          {filtered && (
            <button className="btn" onClick={() => { setSearch(''); router.replace(pathname); }}>Clear</button>
          )}
        </div>
        {data?.sales.length === 0 &&
          (filtered ? (
            <Empty icon="search" title="No sales match">
              A payment with no sale is under <Link href="/app/attention">Needs attention</Link>.
            </Empty>
          ) : (
            <Empty icon="sales" title="No sales yet"><Link href="/new">Make your first sale</Link></Empty>
          ))}
        {!!data?.sales.length && <SalesTable sales={data.sales} timeZone={merchant.timezone} />}
        {data && data.total > 0 && (
          <div className="pager">
            <span>{offset + 1} to {Math.min(offset + SIZE, data.total)} of {data.total}</span>
            <button className="btn" disabled={offset === 0} onClick={() => set({ offset: String(Math.max(0, offset - SIZE) || '') })}>Newer</button>
            <button className="btn" disabled={offset + SIZE >= data.total} onClick={() => set({ offset: String(offset + SIZE) })}>Older</button>
          </div>
        )}
      </section>
    </Page>
  );
}

export default function SalesPage() {
  return <Suspense><Sales /></Suspense>;
}
