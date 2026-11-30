'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon, Mark } from '@/components/icon';
import { SignedIn, useMerchant } from '@/components/shell';
import { Notice } from '@/components/ui';
import { api, ApiFailure, messageOf } from '@/lib/api';
import { payable, pressKey, shortAddress } from '@/lib/format';
import type { Sale } from '@/lib/types';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

function NewSale() {
  const merchant = useMerchant();
  const router = useRouter();
  const [input, setInput] = useState('');
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; settings: boolean } | null>(null);
  // One key per intended sale, so a double tap or a retry makes one sale.
  const attempt = useRef<{ key: string; body: string } | null>(null);
  const amount = payable(input);
  // Lets a keyboard or barcode-style keypad type the amount straight away.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  async function charge() {
    if (!amount || busy) return;
    const body = {
      amount,
      ...(reference.trim() && { merchantReference: reference.trim() }),
      ...(description.trim() && { description: description.trim() }),
    };
    const text = JSON.stringify(body);
    if (attempt.current?.body !== text) attempt.current = { key: crypto.randomUUID(), body: text };
    setBusy(true);
    setProblem(null);
    try {
      const sale = await api<Sale>('/sales', { method: 'POST', body, headers: { 'Idempotency-Key': attempt.current.key } });
      router.push(`/till/${sale.saleCode}`);
    } catch (failure) {
      setProblem({
        text: messageOf(failure),
        settings: failure instanceof ApiFailure && /^(no_address|receiver_)/.test(failure.code),
      });
      setBusy(false);
    }
  }

  return (
    <div
      className="newsale"
      onKeyDown={(event) => {
        if ((event.target as HTMLElement).tagName === 'INPUT' || event.metaKey || event.ctrlKey) return;
        if (/^[0-9.]$/.test(event.key)) setInput((v) => pressKey(v, event.key));
        else if (event.key === 'Backspace') setInput((v) => pressKey(v, 'back'));
        else if (event.key === 'Enter' && (event.target as HTMLElement).tagName !== 'BUTTON' && (event.target as HTMLElement).tagName !== 'A') void charge();
      }}
      tabIndex={-1}
      ref={root}
      style={{ outline: 'none' }}
    >
      <section className="l">
        <header className="row">
          <Link className="brand" href="/app"><Mark />CounterPay</Link>
          <Link className="more" href="/app" style={{ marginLeft: 'auto', minHeight: 44, fontSize: 15 }}><Icon name="back" />Home</Link>
        </header>
        <div className="mid">
          <h1 className="muted" style={{ fontSize: 16, fontWeight: 500 }}>New sale</h1>
          <p className="amount display" aria-live="polite"><span>{input || '0'}</span><small>USDC</small></p>
          <p className="muted" style={{ marginTop: 14, maxWidth: '46ch', fontSize: 15 }}>The customer pays this exact amount in one payment. It goes straight to your address.</p>
        </div>
        <div className="stack" style={{ borderTop: '1px solid #dde1ec', paddingTop: 20 }}>
          <div className="row" style={{ gap: 16 }}>
            <label style={{ flex: '1 1 180px', fontSize: 14 }} className="muted">Your reference (optional)<span className="field" style={{ height: 46, marginTop: 6 }}><input value={reference} maxLength={64} onChange={(e) => setReference(e.target.value)} placeholder="Table 4" /></span></label>
            <label style={{ flex: '1 1 180px', fontSize: 14 }} className="muted">Description (optional)<span className="field" style={{ height: 46, marginTop: 6 }}><input value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} placeholder="Lunch" /></span></label>
          </div>
          <div className="row muted" style={{ fontSize: 14, gap: '10px 28px' }}>
            {merchant.defaultAddress ? <span>Paying to <span className="mono" style={{ color: 'var(--ink)' }}>{shortAddress(merchant.defaultAddress)}</span></span> : <span>No receiving address yet</span>}
            <span>Expires {merchant.defaultExpiryMinutes} minutes after you charge</span>
            <Link href="/app/settings" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>Change</Link>
          </div>
        </div>
      </section>
      <section className="r" aria-label="Amount keypad">
        <div className="keys">
          {KEYS.map((key) => (
            <button key={key} type="button" aria-label={key === 'back' ? 'Delete last digit' : key === '.' ? 'Decimal point' : key} onClick={() => setInput((v) => pressKey(v, key))}>
              {key === 'back' ? <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5" /></svg> : key}
            </button>
          ))}
        </div>
        <div className="charge">
          {problem && <Notice tone="bad">{problem.text}{problem.settings && <> <Link href="/app/settings">Open settings</Link></>}</Notice>}
          <button className="btn primary" disabled={!amount || busy} onClick={() => void charge()}>{busy ? 'One moment…' : amount ? `Charge ${amount} USDC` : 'Enter an amount'}</button>
        </div>
      </section>
    </div>
  );
}

export default function NewSalePage() {
  return <SignedIn><NewSale /></SignedIn>;
}
