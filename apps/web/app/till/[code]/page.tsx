'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon, type IconName } from '@/components/icon';
import { PaidMotion } from '@/components/motion';
import { SignedIn, useMerchant } from '@/components/shell';
import { Notice } from '@/components/ui';
import { useCheckout } from '@/components/use-checkout';
import { api, messageOf, useApi } from '@/lib/api';
import { countdown, day, time } from '@/lib/format';
import type { Checkout, SaleDetail } from '@/lib/types';

type Way = 'address' | 'sep7' | 'link';
const WAYS: [Way, string, IconName][] = [
  ['address', 'Scan address', 'qr'],
  ['link', 'Pay on your phone', 'phone'],
  ['sep7', 'Other wallets', 'wallet'],
];

function Steps({ way, amount }: { way: Way; amount: string }) {
  const steps: Record<Way, [string, string][]> = {
    address: [
      ['Open USDC in your wallet', 'Start from USDC, not the home screen.'],
      ['Tap Send, then scan this code', 'The code carries the address and this sale.'],
      [`Enter exactly ${amount}`, 'In one payment.'],
    ],
    link: [
      ['Scan with your phone camera', 'It opens this payment on your phone.'],
      ['Pay from your wallet there', 'This screen updates when the payment is verified.'],
    ],
    sep7: [
      ['Scan with a wallet that reads payment requests', 'The amount and this sale are filled in for you.'],
      [`Check it says ${amount} USDC, then confirm`, 'In one payment.'],
    ],
  };
  return (
    <>
      <ol className="steps">
        {steps[way].map(([title, text], i) => <li key={title}><i>{i + 1}</i><span><b>{title}</b>{text}</span></li>)}
      </ol>
      {way === 'address' && <p className="tip">Seeing XLM? Go back and choose USDC first.</p>}
    </>
  );
}

function note(view: Checkout): string {
  return [view.merchantReference, view.description].filter(Boolean).map((t) => ` · ${t}`).join('');
}

function Till({ code, token }: { code: string; token: string }) {
  const { timezone: zone, name } = useMerchant();
  const router = useRouter();
  const { data: view, error, left, mutate } = useCheckout(token);
  const [way, setWay] = useState<Way>('address');
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState('');
  const shop = <header className="shop"><Icon name="shop" size={22} />{name}</header>;

  async function cancel() {
    setProblem('');
    try {
      await api(`/sales/${code}/cancel`, { method: 'POST' });
      router.push('/new');
    } catch (failure) {
      setProblem(messageOf(failure));
      void mutate();
    }
  }

  if (!view) return <div className="full closed">{shop}<div className="mid">{error && <Notice tone="bad" title="This payment could not load.">{error.message}</Notice>}</div></div>;

  if (view.status === 'paid' && view.confirmation) {
    const c = view.confirmation;
    return (
      <PaidMotion className="full paid">
        <svg className="bg" width="760" height="950" viewBox="0 0 32 40" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M16 0a16 16 0 0 1 0 32H8v8H0V16A16 16 0 0 1 16 0zM10.5 10.5v11h11v-11z" /></svg>
        <div style={{ position: 'relative' }}>{shop}</div>
        <div role="status" className="status">
          <p className="said"><svg width="52" height="52" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" /><path d="m7.600 12.400 3 3 5.800-6.400" fill="none" stroke="#0B5E4E" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></svg>Paid</p>
          <h1 className="display">{c.amountReceived}</h1>
          <p style={{ fontSize: 24 }}>USDC, verified against this sale</p>
          {Number(c.surplus) > 0 && <p>{c.surplus} more than asked. You may want to return it.</p>}
          <p style={{ marginTop: 16, color: '#d9f0e9', lineHeight: 1.7 }}><span className="mono" style={{ fontSize: 15 }}>{view.saleCode}</span>{note(view)}<br />{day(c.paidAt, zone)}, {time(c.paidAt, zone)}</p>
        </div>
        <div className="acts"><Link className="btn hero" href="/new">New sale</Link>{c.receiptUrl && <Link className="btn ghost" href={new URL(c.receiptUrl).pathname}>Show receipt</Link>}</div>
      </PaidMotion>
    );
  }
  if (view.status === 'verifying') {
    return (
      <div className="full verifying">
        {shop}
        <div className="mid" role="status">
          <svg className="spin" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="#E5A522" strokeWidth="12" /><path d="M50 8a42 42 0 0 1 42 42" fill="none" stroke="#161B48" strokeWidth="12" strokeLinecap="round" /></svg>
          <div><h1>Payment found.<br />Checking it now.</h1><p>Don’t send it again.</p></div>
        </div>
        <p className="row" style={{ gap: '8px 28px' }}><span>{view.amount} USDC</span><span className="mono">{view.saleCode}</span><span><b>Shop:</b> wait for the green screen before handing over goods.</span></p>
      </div>
    );
  }
  if (view.status === 'checking_final') {
    return <div className="full final">{shop}<div className="mid" role="status"><Icon name="clock" size={200} width={1.2} /><div><h1>Time is up.<br />Checking for a<br />last payment.</h1><p>Don’t pay now. If you already did, wait here.</p></div></div><p className="row"><span>{view.amount} USDC</span><span className="mono">{view.saleCode}</span></p></div>;
  }
  if (view.status !== 'waiting') {
    const last = view.attempts[0];
    return (
      <div className="full closed">
        {shop}
        <div className="mid"><Icon name="minus" size={200} width={1.2} /><div><h1>{view.status === 'cancelled' ? <>This sale was<br />cancelled.</> : <>This request<br />has expired.</>}</h1><p>{last ? last.message : 'Don’t pay it now. A payment sent after the deadline won’t mark this sale paid. If you already paid, tell the shop.'}</p></div></div>
        <div className="acts" style={{ alignItems: 'center' }}><Link className="btn primary hero" href="/new">New sale</Link><Link className="btn" href={`/app/sales/${code}`}>See this sale</Link><span className="mono muted">{view.saleCode}</span></div>
      </div>
    );
  }

  const last = view.attempts[0];
  return (
    <div className="till">
      <section className="a">
        {shop}
        <div>
          <p className="muted">Amount to pay</p>
          <h1 className="amount display"><span>{view.amount}</span><small>USDC</small></h1>
          <p className="muted" style={{ marginTop: 8 }}><span className="mono" style={{ fontSize: 14, color: 'var(--ink)' }}>{view.saleCode}</span>{note(view)}</p>
        </div>
        <div className="ways" role="group" aria-label="Way to pay">
          {WAYS.map(([id, label, icon]) => <button key={id} aria-pressed={way === id} onClick={() => setWay(id)}><Icon name={icon} />{label}</button>)}
        </div>
        <div className="stack"><Steps way={way} amount={view.amount} /></div>
      </section>
      <section className="b" aria-label="Payment code">
        {error ? <Notice tone="warn" title="No connection.">This screen may be out of date. Don’t hand over goods yet.</Notice>
          : view.confirmationDelayed && <Notice tone="warn" title="Confirmation is slow right now.">If you have paid, don’t pay again. Shop: don’t hand over goods yet.</Notice>}
        {last && <Notice tone="bad" title={last.verdict === 'TX_FAILED' ? 'That payment failed.' : `${last.amount} ${last.asset} arrived. This sale is ${view.amount} USDC.`}>{last.message}</Notice>}
        {problem && <Notice tone="bad">{problem}</Notice>}
        <img className="qr" src={`/api/checkout/${token}/qr.svg?option=${way}`} alt={way === 'link' ? 'QR code that opens this payment on a phone' : `QR code to pay ${view.amount} USDC`} />
        <div className="waiting"><b role="status"><Icon name="clock" />Waiting for payment</b><span className="muted num">{countdown(left)} left</span></div>
        <div className="till-foot">
          {asking ? <><span>Cancel this sale? The code stops working.</span><button className="btn" onClick={() => setAsking(false)}>Keep sale</button><button className="btn danger" onClick={() => void cancel()}>Cancel sale</button></> : <button className="btn" onClick={() => setAsking(true)}>Shop: cancel sale</button>}
        </div>
      </section>
    </div>
  );
}

function Load() {
  const { code } = useParams<{ code: string }>();
  const { data, error } = useApi<SaleDetail>(`/sales/${code}`, { revalidateOnFocus: false });
  if (data) return <Till code={data.saleCode} token={data.checkoutToken} />;
  return <div className="full closed"><div className="mid">{error && <Notice tone="bad" title={error.status === 404 ? 'No such sale.' : 'This sale could not load.'}><Link href="/new">New sale</Link></Notice>}</div></div>;
}

export default function TillPage() {
  return <SignedIn><Load /></SignedIn>;
}
