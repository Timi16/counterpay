'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useSWRConfig } from 'swr';
import { api, ApiFailure, messageOf } from '@/lib/api';
import { codeProblem } from '@/lib/codes';
import { AuthFrame } from './auth-frame';
import { CodeInput, type CodeState } from './code-input';
import { Icon } from './icon';
import { Resend } from './resend';

export function ForgotForm() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [state, setState] = useState<CodeState>('idle');
  const [error, setError] = useState('');

  async function send(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your email address.');
    setState('busy');
    try {
      await api('/auth/email-otp/request-password-reset', { method: 'POST', body: { email } });
      setStep('code');
    } catch (failure) {
      // A code sent a moment ago still works, so carry on to it.
      if (failure instanceof ApiFailure && failure.code === 'CODE_TOO_SOON') setStep('code');
      else setError(messageOf(failure));
    }
    setState('idle');
  }

  async function reset(event: FormEvent) {
    event.preventDefault();
    if (password.length < 10) return setError('Use at least 10 characters for the password.');
    setState('busy');
    setError('');
    try {
      await api('/auth/email-otp/reset-password', { method: 'POST', body: { email, otp: code, password } });
      setState('right');
      setStep('done');
      await mutate(() => true, undefined, { revalidate: false });
      setTimeout(() => router.replace('/signin'), 1600);
    } catch (failure) {
      setState('wrong');
      setCode('');
      setError(codeProblem(failure instanceof ApiFailure ? failure.code : '', messageOf(failure)));
    }
  }

  const problem = <p role="alert" className="hint no" style={{ margin: 0, minHeight: 20 }}>{error && <><Icon name="attention" size={16} />{error}</>}</p>;
  return (
    <AuthFrame>
      <form onSubmit={step === 'email' ? send : reset} noValidate>
        <span className={`tile big ${step === 'done' ? 'good' : 'info'}`}><Icon name={step === 'done' ? 'check' : 'lock'} size={26} /></span>
        <div>
          <h1>{step === 'done' ? 'Password changed' : step === 'code' ? 'Choose a new password' : 'Forgot your password?'}</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            {step === 'done' ? 'You are signed out everywhere else. Sign in with the new one.' : step === 'code' ? <>If <b style={{ color: 'var(--ink)' }}>{email}</b> has an account, a code is on its way.</> : 'We’ll email you a code to choose a new one.'}
          </p>
        </div>
        {step === 'email' && (
          <div className="box">
            <label>Email<span className="field"><Icon name="mail" /><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} autoFocus /></span></label>
            {problem}
            <button className="btn primary big" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send code'}</button>
          </div>
        )}
        {step === 'code' && (
          <div className="box">
            <CodeInput value={code} state={state} onChange={(v) => { setCode(v); if (state === 'wrong') setState('idle'); if (v) setError(''); }} onDone={() => {}} />
            <label>New password<span className="field"><Icon name="lock" /><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></span></label>
            <span className="small muted">At least 10 characters</span>
            {problem}
            <button className="btn primary big" disabled={code.length !== 6 || !password || state === 'busy'}>{state === 'busy' ? 'Saving…' : 'Change password'}</button>
            <Resend path="/auth/email-otp/request-password-reset" body={{ email }} onSent={() => { setCode(''); setState('idle'); setError(''); }} />
          </div>
        )}
        {step !== 'done' && <p className="muted" style={{ fontSize: 14 }}><Link href="/signin">Back to sign in</Link></p>}
      </form>
    </AuthFrame>
  );
}
