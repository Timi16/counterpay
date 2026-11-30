'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icon';
import { CopyButton, HashLink, Notice } from '@/components/ui';
import { useCheckout } from '@/components/use-checkout';
import { messageOf } from '@/lib/api';
import { countdown, shortAddress } from '@/lib/format';
import { hasFreighter, payWithFreighter } from '@/lib/freighter';

export default function PayPage() {
  const { token } = useParams<{ token: string }>();
  const { data: view, error, left, mutate } = useCheckout(token);
  const [freighter, setFreighter] = useState(false);
  const [sending, setSending] = useState<'' | 'busy' | 'sent'>('');
  const [problem, setProblem] = useState('');
  useEffect(() => void hasFreighter().then(setFreighter), []);

  async function pay() {
    setSending('busy');
    setProblem('');
    try {
      await payWithFreighter(token);
      setSending('sent');
      void mutate();
    } catch (failure) {
      setProblem(messageOf(failure));
      setSending('');
    }
  }

  if (!view) {
    return <div className="phone">{error && <Notice tone="bad" title={error.status === 404 ? 'This link is not right.' : 'This payment could not load.'}>{error.status === 404 ? 'Ask the shop for a new one.' : error.message}</Notice>}</div>;
  }
  const sub = <>{[view.merchantReference, view.description].filter(Boolean).map((t) => ` · ${t}`).join('')}</>;

  if (view.status === 'paid' && view.confirmation) {
    const c = view.confirmation;
    return (
      <div className="phone-paid" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <img src="/art/market-phone.png" alt="" />
        <div role="status" className="phone" style={{ flex: 1, minHeight: 0, gap: 6, paddingTop: 8 }}>
          <p className="row" style={{ fontSize: 20, fontWeight: 600, color: '#0B5E4E' }}><Icon name="check" size={24} width={2.4} />Paid</p>
          <h1 className="amount display"><span>{c.amountReceived}</span><small>USDC</small></h1>
          {Number(c.surplus) > 0 && <p className="muted">{c.surplus} more than asked. Speak to the shop.</p>}
          <p className="muted" style={{ fontSize: 15, marginTop: 8 }}>{view.merchantName}<br /><time dateTime={c.paidAt}>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'medium' }).format(new Date(c.paidAt))}</time></p>
          <HashLink hash={c.txHash} url={c.explorerUrl} />
          {c.receiptUrl && <Link className="btn primary big" style={{ marginTop: 'auto' }} href={new URL(c.receiptUrl).pathname}>Open receipt</Link>}
        </div>
      </div>
    );
  }
  if (view.status === 'verifying') {
    return <div className="phone-full" style={{ background: 'var(--sun)' }}><svg className="spin" width="110" height="110" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="#E5A522" strokeWidth="12" /><path d="M50 8a42 42 0 0 1 42 42" fill="none" stroke="#161B48" strokeWidth="12" strokeLinecap="round" /></svg><div role="status"><h1>Payment found. Checking it now.</h1><p style={{ marginTop: 14 }}>Don’t send it again. You can keep this page open.</p></div><p style={{ fontSize: 16 }}>{view.amount} USDC to {view.merchantName}<br /><span className="mono">{view.saleCode}</span></p></div>;
  }
  if (view.status !== 'waiting') {
    const final = view.status === 'checking_final';
    const last = view.attempts[0];
    return <div className="phone-full" style={{ background: final ? '#e3e9fb' : '#eceef4' }}><Icon name={final ? 'clock' : 'minus'} size={110} width={1.2} /><div role="status"><h1>{final ? 'Time is up. Checking for a last payment.' : view.status === 'cancelled' ? 'This sale was cancelled.' : 'This request has expired.'}</h1><p style={{ marginTop: 14 }}>{final ? 'Don’t pay now. If you already did, wait here.' : last ? last.message : 'Don’t pay it now. Ask the shop for a new code. If you already paid, show them your transaction.'}</p></div><p className="muted" style={{ fontSize: 16 }}>{view.amount} USDC to {view.merchantName}<br /><span className="mono">{view.saleCode}</span></p></div>;
  }

  const last = view.attempts[0];
  const p = view.payment;
  return (
    <div className="phone">
      <header className="shop" style={{ fontSize: 18 }}><Icon name="shop" size={20} />{view.merchantName}</header>
      {last && <Notice tone="bad" title={last.verdict === 'TX_FAILED' ? 'That payment failed.' : `${last.amount} ${last.asset} arrived.`}>{last.message}</Notice>}
      {view.confirmationDelayed && <Notice tone="warn" title="Confirmation is slow right now.">If you have paid, don’t pay again.</Notice>}
      <div><p className="muted">Pay</p><h1 className="amount display"><span>{view.amount}</span><small>USDC</small></h1><p className="muted" style={{ fontSize: 15, marginTop: 6 }}><span className="mono" style={{ color: 'var(--ink)' }}>{view.saleCode}</span>{sub}</p></div>
      {sending === 'sent' ? <Notice tone="info" title="Payment sent.">Waiting for it to arrive. Don’t send it again.</Notice> : p && (
        <>
          <div className="stack" style={{ gap: 8 }}>
            {freighter ? (
              <button className="btn primary big" disabled={sending === 'busy'} onClick={() => void pay()}><Icon name="wallet" size={20} />{sending === 'busy' ? 'Check Freighter…' : 'Pay with Freighter'}</button>
            ) : (
              <a className="btn primary big" href={p.sep7}><Icon name="wallet" size={20} />Open your wallet</a>
            )}
            <p className="muted" style={{ fontSize: 14, textAlign: 'center' }}>{freighter ? 'Amount, address and sale are filled in for you.' : 'If nothing opens, pay manually below.'}</p>
            {problem && <Notice tone="bad">{problem}</Notice>}
          </div>
          <section className="manual">
            <h2>Pay manually</h2>
            <p className="muted" style={{ fontSize: 15 }}>In your wallet: USDC, then Send. Paste these two.</p>
            <ol>
              <li><i>1</i><span className="grow"><span className="muted" style={{ display: 'block', fontSize: 14 }}>Address</span><span className="mono">{shortAddress(p.address)}</span></span><CopyButton value={p.address} /></li>
              <li><i>2</i><span className="grow"><span className="muted" style={{ display: 'block', fontSize: 14 }}>Amount</span><span className="display" style={{ fontSize: 20 }}>{view.amount}</span></span><CopyButton value={view.amount} /></li>
            </ol>
          </section>
          <details style={{ fontSize: 14 }} className="muted">
            <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>My wallet rejects that address</summary>
            <p>Send to <span className="mono" style={{ overflowWrap: 'anywhere', color: 'var(--ink)' }}>{p.destination}</span> with memo <span className="mono" style={{ color: 'var(--ink)' }}>{p.paymentReference}</span>. Without the memo it will not be matched.</p>
            <p className="row" style={{ marginTop: 10 }}><CopyButton value={p.destination} label="Copy address" /><CopyButton value={p.paymentReference} label="Copy memo" /></p>
          </details>
        </>
      )}
      <div className="phone-foot"><Icon name="clock" /><b role="status">Waiting for payment</b><span>{countdown(left)} left</span></div>
    </div>
  );
}
