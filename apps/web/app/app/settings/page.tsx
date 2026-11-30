'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { useSWRConfig } from 'swr';
import { Icon } from '@/components/icon';
import { Page, useMerchant } from '@/components/shell';
import { CopyButton, Notice } from '@/components/ui';
import { api, messageOf } from '@/lib/api';
import type { Merchant } from '@/lib/types';

function Settings() {
  const merchant = useMerchant();
  const router = useRouter();
  const welcome = useSearchParams().get('welcome');
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState('');
  const [signature, setSignature] = useState('');
  const [proofProblem, setProofProblem] = useState('');
  const address = merchant.defaultAddress;
  const proven = !!address && merchant.provenAddresses.includes(address);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name)).trim();
    const changes: Record<string, unknown> = {};
    if (text('name') !== merchant.name) changes.name = text('name');
    if (text('timezone') !== merchant.timezone) changes.timezone = text('timezone');
    if (Number(text('expiry')) !== merchant.defaultExpiryMinutes) changes.defaultExpiryMinutes = Number(text('expiry'));
    if (text('address') !== (address ?? '')) changes.defaultAddress = text('address');
    setBusy(true);
    setSaved(false);
    setProblem('');
    try {
      await mutate('/merchant', await api<Merchant>('/merchant', { method: 'PATCH', body: changes }), { revalidate: false });
      setSaved(true);
      setMessage('');
    } catch (failure) {
      setProblem(messageOf(failure));
    }
    setBusy(false);
  }

  async function prove(work: () => Promise<void>) {
    setProofProblem('');
    setBusy(true);
    try {
      await work();
    } catch (failure) {
      setProofProblem(messageOf(failure));
    }
    setBusy(false);
  }
  const challenge = () => api<{ message: string }>('/merchant/addresses/challenge', { method: 'POST', body: { address } });
  async function submit(signed: string) {
    await mutate('/merchant', await api<Merchant>('/merchant/addresses/prove', { method: 'POST', body: { address, signature: signed.trim() } }), { revalidate: false });
    setMessage('');
    setSignature('');
  }
  async function withFreighter() {
    const freighter = await import('@stellar/freighter-api');
    if (!(await freighter.isConnected()).isConnected) throw new Error('Freighter is not installed in this browser. Sign the message by hand instead.');
    const access = await freighter.requestAccess();
    if (access.error) throw new Error('Freighter did not give access.');
    if (access.address !== address) throw new Error('Freighter is using a different account. Switch to your receiving account.');
    const { message: text } = await challenge();
    const signed = await freighter.signMessage(text, { address: address! });
    if (signed.error || !signed.signedMessage) throw new Error('The message was not signed.');
    const raw: unknown = signed.signedMessage;
    await submit(typeof raw === 'string' ? raw : btoa(String.fromCharCode(...new Uint8Array(raw as ArrayBufferLike))));
  }

  async function signOut() {
    await api('/auth/sign-out', { method: 'POST', body: {} }).catch(() => {});
    await mutate(() => true, undefined, { revalidate: false });
    router.replace('/signin');
  }

  return (
    <form onSubmit={save} style={{ display: 'contents' }}>
      <Page title={<h1>Settings</h1>} actions={<>{saved && <span className="hint ok" style={{ margin: 0 }} role="status"><Icon name="check" size={16} />Saved</span>}<button className="btn primary" disabled={busy}><Icon name="check" size={16} />Save changes</button></>}>
        {welcome && !address && <Notice tone="info" title="Welcome. One step left.">Add the Stellar address your customers will pay. It needs a USDC trustline.</Notice>}
        {problem && <Notice tone="bad">{problem}</Notice>}
        <section className="card">
          <div className="card-head"><span className="tile quiet"><Icon name="shop" /></span><h2>Shop</h2></div>
          <div className="form-row"><label htmlFor="name">Business name<small>Shown on receipts</small></label><span className="field"><input id="name" name="name" defaultValue={merchant.name} maxLength={80} required /></span></div>
          <div className="form-row"><label htmlFor="timezone">Timezone<small>Sets the days in reports</small></label><span className="field"><input id="timezone" name="timezone" list="zones" defaultValue={merchant.timezone} required /></span><datalist id="zones">{Intl.supportedValuesOf('timeZone').map((z) => <option key={z} value={z} />)}</datalist></div>
          <div className="form-row"><label htmlFor="expiry">Sales expire after<small>2 to 1440 minutes</small></label><span className="row"><span className="field" style={{ width: 100 }}><input id="expiry" name="expiry" type="number" min={2} max={1440} defaultValue={merchant.defaultExpiryMinutes} required /></span>minutes</span></div>
        </section>
        <section className="card">
          <div className="card-head"><span className="tile quiet"><Icon name="wallet" /></span><h2>Receiving address</h2></div>
          <div className="form-row"><label htmlFor="address">Stellar address<small>Customers pay it directly</small></label><div><span className="field"><input id="address" name="address" className="mono" defaultValue={address ?? ''} placeholder="G…" spellCheck={false} autoComplete="off" /></span>{address && <p className="hint ok"><Icon name="check" size={16} />Checked when you saved it: it can receive USDC</p>}</div></div>
          <div className="form-row" id="proof">
            <span className="lab">Proof of control<small>Only the owner can sign</small></span>
            <div className="stack" style={{ gap: 12 }}>
              {!address ? <span className="muted">Save an address first</span> : proven ? <span className="row"><span className="pill good"><Icon name="check" size={14} width={2} />Proven</span><span className="muted">Payments with no sale are shown to you</span></span> : (
                <>
                  <span className="muted">Until you prove it, payments with no sale stay hidden.</span>
                  <span className="row">
                    <button type="button" className="btn" disabled={busy} onClick={() => void prove(withFreighter)}><Icon name="wallet" size={16} />Sign with Freighter</button>
                    <button type="button" className="btn" disabled={busy} onClick={() => void prove(async () => setMessage((await challenge()).message))}><Icon name="pen" size={16} />Sign by hand</button>
                  </span>
                </>
              )}
              {message && (
                <>
                  <label htmlFor="msg" className="sr">Message to sign</label>
                  <textarea id="msg" className="msg" readOnly value={message} />
                  <span><CopyButton value={message} label="Copy message" /></span>
                  <label className="field" style={{ maxWidth: 560 }}><span className="sr">Signature</span><input className="mono" value={signature} onChange={(e) => setSignature(e.target.value)} placeholder="Paste the signature (base64)" spellCheck={false} /></label>
                  <span><button type="button" className="btn primary" disabled={busy || !signature.trim()} onClick={() => void prove(() => submit(signature))}>Check signature</button></span>
                </>
              )}
              {proofProblem && <p className="hint no" role="alert"><Icon name="attention" size={16} />{proofProblem}</p>}
            </div>
          </div>
        </section>
        <section className="card item" style={{ border: '1px solid var(--line)', padding: '14px 20px' }}><Icon name="logout" /><span className="grow">This device</span><button type="button" className="btn" onClick={() => void signOut()}>Sign out</button></section>
      </Page>
    </form>
  );
}

export default function SettingsPage() {
  return <Suspense><Settings /></Suspense>;
}
