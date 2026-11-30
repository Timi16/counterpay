'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSWRConfig } from 'swr';
import { attentionText } from '@/components/attention-text';
import { Icon } from '@/components/icon';
import { Page, useMerchant } from '@/components/shell';
import { Empty, Notice, Tile, VERDICT_LOOK } from '@/components/ui';
import { api, messageOf, useApi } from '@/lib/api';
import { when } from '@/lib/format';
import type { Attention, ListedPayment, Verdict } from '@/lib/types';

const GROUPS: { title: string; note: string; verdicts: Verdict[] }[] = [
  { title: 'Money arrived, no sale paid', note: 'In your wallet, not in your sales', verdicts: ['UNMATCHED', 'LATE', 'DUPLICATE', 'SALE_CLOSED', 'BEFORE_SALE', 'NEEDS_REVIEW'] },
  { title: 'Wrong payment', note: 'Settled nothing', verdicts: ['UNDERPAID', 'WRONG_ASSET', 'WRONG_RECIPIENT'] },
  { title: 'Paid with extra', note: 'The sale is paid', verdicts: ['VALID_OVERPAID'] },
];

export default function AttentionPage() {
  const merchant = useMerchant();
  const { mutate } = useSWRConfig();
  const [tab, setTab] = useState<'open' | 'reviewed'>('open');
  const [problem, setProblem] = useState('');
  const { data, error } = useApi<Attention>(`/payments/needs-attention?limit=100${tab === 'reviewed' ? '&reviewed=true' : ''}`, { refreshInterval: 10_000 });

  async function review(p: ListedPayment) {
    setProblem('');
    try {
      await api(`/payments/${p.id}/review`, { method: tab === 'open' ? 'POST' : 'DELETE' });
      await mutate((key) => typeof key === 'string' && key.startsWith('/payments/needs-attention'));
    } catch (failure) {
      setProblem(messageOf(failure));
    }
  }

  return (
    <Page
      title={<h1>Needs attention</h1>}
      actions={
        <div className="segs" role="group" aria-label="Show">
          <button aria-pressed={tab === 'open'} onClick={() => setTab('open')}>Open<small>{data?.open ?? 0}</small></button>
          <button aria-pressed={tab === 'reviewed'} onClick={() => setTab('reviewed')}>Reviewed</button>
        </div>
      }
    >
      {(error || problem) && <Notice tone="bad">{problem || error?.message}</Notice>}
      {merchant.defaultAddress && !merchant.provenAddresses.includes(merchant.defaultAddress) && (
        <Notice tone="info" title="Payments with no sale are hidden until you prove this address is yours.">
          <Link href="/app/settings#proof">Prove it in settings</Link>
        </Notice>
      )}
      {data?.payments.length === 0 && (
        <section className="card"><Empty icon="check" title={tab === 'open' ? 'Nothing to sort out' : 'Nothing reviewed yet'} /></section>
      )}
      {GROUPS.map((group) => {
        const list = data?.payments.filter((p) => group.verdicts.includes(p.verdict)) ?? [];
        if (!list.length) return null;
        return (
          <section key={group.title} className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head"><h2>{group.title}</h2><span className="chip">{list.length}</span><span className="right">{group.note}</span></div>
            {list.map((p) => {
              const text = attentionText(p);
              return (
                <div key={p.id} className="item" style={{ flexWrap: 'wrap' }}>
                  <Tile look={VERDICT_LOOK[p.verdict]} />
                  <span style={{ flex: '2 1 220px', minWidth: 0 }}><b>{text.title}</b><span className="small muted">{text.reason}</span></span>
                  <span style={{ flex: '1 1 130px' }}>
                    {p.saleCode ? <Link className="code" href={`/app/sales/${p.saleCode}`}>{p.saleCode}</Link> : <span className="muted">No sale</span>}
                    <span className="small muted num" style={{ display: 'block' }}>{when(p.ledgerClosedAt, merchant.timezone)}</span>
                  </span>
                  <span style={{ flex: '1 1 170px' }}><b>{text.next}</b><span className="mono muted">{text.to}</span></span>
                  <a className="btn icon-btn" href={p.explorerUrl} target="_blank" rel="noreferrer" aria-label={`Transaction ${p.txHash.slice(0, 8)} on Stellar`}><Icon name="ext" size={16} /></a>
                  <button className="btn" onClick={() => void review(p)}><Icon name={tab === 'open' ? 'check' : 'return'} size={16} />{tab === 'open' ? 'Mark reviewed' : 'Put back'}</button>
                </div>
              );
            })}
          </section>
        );
      })}
      {!!data?.payments.length && <p className="small muted row"><Icon name="eyeoff" size={16} />Reviewing only hides a payment. It never changes a sale.</p>}
    </Page>
  );
}
