'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSWRConfig } from 'swr';
import { attentionText } from '@/components/attention-text';
import { Icon } from '@/components/icon';
import { PaymentChart } from '@/components/payment-chart';
import { Page, useMerchant } from '@/components/shell';
import { CardHead, Empty, HashLink, Notice, Pill, RECONCILIATION_LOOK, SALE_LOOK, VERDICT_LOOK } from '@/components/ui';
import { api, messageOf, useApi } from '@/lib/api';
import { day, isoDay, time, when } from '@/lib/format';
import type { Confirmed, Daily, NotCounted, Reconciled, SaleStatus, Summary } from '@/lib/types';

const ORDER: SaleStatus[] = ['paid', 'pending', 'failed', 'expired', 'cancelled'];
const COLOUR: Record<SaleStatus, string> = { paid: '#12906C', pending: '#5B6EE1', failed: '#D9583B', expired: '#B4BBD0', cancelled: '#B4BBD0' };

export default function ReportsPage() {
  const { timezone: zone } = useMerchant();
  const { mutate } = useSWRConfig();
  const [mode, setMode] = useState<'today' | 'week' | 'custom'>('today');
  const [custom, setCustom] = useState({ from: isoDay(zone, -6), to: isoDay(zone) });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const range = mode === 'custom' ? custom : { from: isoDay(zone, mode === 'week' ? -6 : 0), to: isoDay(zone) };
  const valid = range.from !== '' && range.to !== '' && range.from <= range.to;
  const q = valid ? `?from=${range.from}&to=${range.to}` : null;
  const live = { refreshInterval: 10_000, keepPreviousData: true };
  const { data: summary, error } = useApi<Summary>(q && `/reports/summary${q}`, live);
  const { data: daily } = useApi<Daily>(q && `/reports/daily${q}`, live);
  const { data: confirmed } = useApi<Confirmed[]>(q && `/reports/confirmed${q}`, live);
  const { data: left } = useApi<NotCounted>(q && `/reports/not-counted${q}`, live);
  const { data: recon } = useApi<Reconciled[]>('/reports/reconciliation?limit=50', live);
  const total = summary ? ORDER.reduce((n, s) => n + summary.salesByStatus[s], 0) : 0;
  const matched = recon?.filter((r) => r.result === 'matched').length ?? 0;

  async function check() {
    setBusy(true);
    setNote('');
    try {
      const { checked } = await api<{ checked: number }>('/reconciliation/run', { method: 'POST' });
      await mutate((key) => typeof key === 'string' && key.startsWith('/reports/reconciliation'));
      setNote(checked ? `Checked ${checked}.` : 'All checked in the last day.');
    } catch (failure) {
      setNote(messageOf(failure));
    }
    setBusy(false);
  }

  return (
    <Page
      title={<h1>Reports</h1>}
      actions={
        <>
          <div className="segs" role="group" aria-label="Period">
            <button aria-pressed={mode === 'today'} onClick={() => setMode('today')}>Today</button>
            <button aria-pressed={mode === 'week'} onClick={() => setMode('week')}>7 days</button>
            <button aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>Custom</button>
          </div>
          {q && <a className="btn primary" href={`/api/reports/sales.csv${q}`}><Icon name="download" size={16} />Download CSV</a>}
        </>
      }
    >
      <div className="row muted">
        <Icon name="cal" size={16} />
        {mode === 'custom' ? (
          <>
            <label className="field"><span className="sr">From</span><input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
            to
            <label className="field"><span className="sr">To</span><input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
          </>
        ) : range.from === range.to ? day(`${range.from}T12:00:00Z`, 'UTC') : `${day(`${range.from}T12:00:00Z`, 'UTC')} to ${day(`${range.to}T12:00:00Z`, 'UTC')}`}
        <span>{zone}</span>
      </div>
      {!valid && <Notice tone="bad">The first day must not be after the last.</Notice>}
      {error && <Notice tone="bad" title="This report could not load.">{error.message}</Notice>}
      <div className="cols even">
        <section className="card">
          <div className="headline">
            <div><p className="muted">Confirmed volume</p><p className="figure display">{summary?.confirmedVolume ?? '0.00'}<small>USDC</small></p></div>
            <dl className="row" style={{ gap: 28 }}>
              <div><dt className="small muted">Payments</dt><dd className="num"><b>{summary?.confirmedCount ?? 0}</b></dd></div>
              <div><dt className="small muted">Extra, not counted</dt><dd className="num"><b>{summary?.surplus ?? '0.00'}</b></dd></div>
            </dl>
          </div>
          {confirmed && <PaymentChart payments={confirmed} timeZone={zone} />}
        </section>
        <section className="card">
          <CardHead title={`${total} ${total === 1 ? 'sale' : 'sales'} created`} />
          {total > 0 && summary && <div className="seg" aria-hidden="true">{ORDER.filter((s) => summary.salesByStatus[s]).map((s) => <span key={s} style={{ flex: `${summary.salesByStatus[s]} 1 0`, background: COLOUR[s] }} />)}</div>}
          <ul className="legend">{ORDER.map((s) => <li key={s}><span style={{ color: COLOUR[s], display: 'inline-flex' }}><Icon name={SALE_LOOK[s].icon} size={16} width={2} /></span>{SALE_LOOK[s].label}<strong>{summary?.salesByStatus[s] ?? 0}</strong></li>)}</ul>
        </section>
      </div>
      <section className="card" style={{ overflow: 'hidden' }}>
        <CardHead title="By day"><span>USDC</span></CardHead>
        <div className="scroll"><table>
          <thead><tr><th scope="col">Day</th><th scope="col" className="r">Payments</th><th scope="col" className="r">Volume</th><th scope="col" className="r">Average</th><th scope="col" className="r">Extra</th><th scope="col" className="r hide-sm">First</th><th scope="col" className="r hide-sm">Last</th></tr></thead>
          <tbody>{daily?.days.map((d) => (
            <tr key={d.date}><td>{day(`${d.date}T12:00:00Z`, 'UTC')}</td><td className="r num">{d.confirmedCount}</td><td className="amt">{d.confirmedVolume}</td><td className="r num">{d.average}</td><td className="r num">{d.surplus}</td><td className="r num hide-sm">{d.firstPaymentAt ? time(d.firstPaymentAt, zone) : ''}</td><td className="r num hide-sm">{d.lastPaymentAt ? time(d.lastPaymentAt, zone) : ''}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="card" style={{ overflow: 'hidden' }}>
        <CardHead title="Not counted">{left && <span>{left.usdcNotCounted} USDC arrived but is not in your sales total</span>}</CardHead>
        {left?.payments.length === 0 && <Empty icon="check" title="Every payment counted" />}
        {!!left?.payments.length && (
          <div className="scroll"><table>
            <thead><tr><th scope="col">Reason</th><th scope="col">Sale</th><th scope="col" className="hide-sm">What happened</th><th scope="col" className="hide-sm">Transaction</th><th scope="col" className="r">Amount</th></tr></thead>
            <tbody>{left.payments.map((p) => (
              <tr key={p.id}><td><Pill look={VERDICT_LOOK[p.verdict]} /></td><td>{p.saleCode ? <Link className="code" href={`/app/sales/${p.saleCode}`}>{p.saleCode}</Link> : <span className="muted">No sale</span>}</td><td className="muted hide-sm">{p.verdict === 'TX_FAILED' ? 'No money moved' : attentionText(p).reason}</td><td className="hide-sm"><HashLink hash={p.txHash} url={p.explorerUrl} /></td><td className="amt">{p.verdict === 'TX_FAILED' ? 'None' : `${p.amount} ${p.asset}`}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head"><h2>Reconciliation</h2>{!!recon?.length && <span className={`pill ${matched === recon.length ? 'good' : 'quiet'}`}><Icon name={matched === recon.length ? 'check' : 'minus'} size={14} width={2} />{matched} of {recon.length} matched</span>}<span className="right">{note}<button className="btn" onClick={() => void check()} disabled={busy}><Icon name="refresh" size={16} />{busy ? 'Checking…' : 'Check again'}</button></span></div>
        {recon?.length === 0 && <Empty icon="shield" title="Nothing to compare yet">Each paid sale is compared with a second source.</Empty>}
        {!!recon?.length && (
          <div className="scroll"><table>
            <thead><tr><th scope="col">Sale</th><th scope="col">Result</th><th scope="col" className="hide-sm">Last checked</th><th scope="col" className="r">Received, USDC</th></tr></thead>
            <tbody>{recon.map((r) => (
              <tr key={r.saleCode}><td><Link className="code" href={`/app/sales/${r.saleCode}`}>{r.saleCode}</Link></td><td><Pill look={RECONCILIATION_LOOK[r.result]} /></td><td className="muted num hide-sm">{r.checkedAt ? when(r.checkedAt, zone) : 'Not yet'}</td><td className="amt">{r.amountReceived}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </Page>
  );
}
