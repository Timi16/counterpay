'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSWRConfig } from 'swr';
import { api, ApiFailure, messageOf } from '@/lib/api';
import { codeProblem } from '@/lib/codes';
import { clearPending, getPending, setPending } from '@/lib/pending';
import { AuthFrame } from './auth-frame';
import { CodeInput, type CodeState } from './code-input';
import { Icon } from './icon';
import { Resend } from './resend';

export function VerifyForm() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [next, setNext] = useState<string | null>(null);
  // After a reload the password is gone, so it is asked for again.
  const [ask, setAsk] = useState(false);
  const [code, setCode] = useState('');
  const [state, setState] = useState<CodeState>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    const pending = getPending();
    setEmail(pending.email);
    setPassword(pending.password);
    setNext(pending.next);
    setAsk(!pending.email || !pending.password);
    setReady(true);
  }, []);

  async function confirm(value = code) {
    if (value.length !== 6 || state === 'busy' || state === 'right') return;
    if (!email || !password) return setError('Enter your email and password too.');
    setState('busy');
    setError('');
    try {
      await api('/auth/email-otp/verify-email', { method: 'POST', body: { email, otp: value, password } });
    } catch (failure) {
      setState('wrong');
      setCode('');
      const failed = failure instanceof ApiFailure ? failure.code : '';
      setError(ask && failed === 'INVALID_OTP' ? 'The code, email or password is not right.' : codeProblem(failed, messageOf(failure)));
      return;
    }
    setState('right');
    // The shop's own days. Not worth failing over.
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const first = await api<{ defaultAddress: string | null; timezone: string }>('/merchant').catch(() => null);
    if (first && !first.defaultAddress && first.timezone === 'UTC') await api('/merchant', { method: 'PATCH', body: { timezone } }).catch(() => {});
    await mutate(() => true, undefined, { revalidate: false });
    clearPending();
    setTimeout(() => {
      router.replace(first?.defaultAddress ? (next ?? '/app') : '/app/settings?welcome=1');
      router.refresh();
    }, 1100);
  }

  return (
    <AuthFrame scene={<MailCard state={state} />}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void confirm();
        }}
        noValidate
      >
        <span className={`tile big ${state === 'right' ? 'good' : 'info'}`}><Icon name={state === 'right' ? 'check' : 'mail'} size={26} width={state === 'right' ? 2.4 : 1.7} /></span>
        <div>
          <h1>{state === 'right' ? 'You’re in.' : 'Check your email'}</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            {state === 'right' ? 'Email confirmed. Opening your shop…' : email && !ask ? <>We sent a six-digit code to <b style={{ color: 'var(--ink)' }}>{email}</b></> : 'Enter the six-digit code we sent you.'}
          </p>
        </div>
        {ready && (
          <div className="box">
            {ask && state !== 'right' && (
              <>
                <label>Email<span className="field"><Icon name="mail" /><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} /></span></label>
                <label>Password<span className="field"><Icon name="lock" /><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></span></label>
              </>
            )}
            <CodeInput value={code} state={state} onChange={(v) => { setCode(v); if (state === 'wrong') setState('idle'); if (v) setError(''); }} onDone={(v) => void confirm(v)} />
            <p role="alert" className="hint no" style={{ margin: 0, minHeight: 20 }}>{error && <><Icon name="attention" size={16} />{error}</>}</p>
            <button className="btn primary big" disabled={code.length !== 6 || state === 'busy' || state === 'right'}>{state === 'busy' ? 'Checking…' : state === 'right' ? 'Confirmed' : 'Confirm email'}</button>
            {email && state !== 'right' && (
              <Resend path="/auth/email-otp/send-verification-otp" body={{ email, type: 'email-verification' }} onSent={() => { setCode(''); setState('idle'); setError(''); setPending({ email, password, next }); }} />
            )}
          </div>
        )}
        {state !== 'right' && (
          <p className="muted" style={{ fontSize: 14 }}>
            Nothing there? Look in spam. If you already have an account, <Link href="/signin">sign in</Link>. Wrong address? <Link href="/signup">Start again</Link>
          </p>
        )}
      </form>
    </AuthFrame>
  );
}

/** A note over the market: the code is on its way, then it worked. */
function MailCard({ state }: { state: CodeState }) {
  const right = state === 'right';
  return (
    <div className="mailcard" aria-hidden="true" data-right={right || undefined}>
      <span className={`tile ${right ? 'good' : ''}`}><Icon name={right ? 'check' : 'mail'} width={right ? 2.4 : 1.7} /></span>
      <span className="grow"><b>CounterPay</b><span>{right ? 'Email confirmed' : 'Your code is on its way'}</span></span>
      <span className="dots">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</span>
    </div>
  );
}
