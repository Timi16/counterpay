'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useSWRConfig } from 'swr';
import { api, ApiFailure, messageOf } from '@/lib/api';
import { setPending } from '@/lib/pending';
import { AuthFrame } from './auth-frame';
import { Icon } from './icon';

/** Only ever go to a page inside the app. */
function destination(next: string | null): string {
  return next && /^\/(app|new|till)(\/|$|\?)/.test(next) ? next : '/app';
}

export function AuthForm({ mode }: { mode: 'in' | 'up' }) {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const { mutate } = useSWRConfig();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const up = mode === 'up';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    const name = String(form.get('name') ?? '').trim();
    if (up && !name) return setError('Enter your business name.');
    if (up && password.length < 10) return setError('Use at least 10 characters for the password.');
    setBusy(true);
    setError('');
    try {
      await api(up ? '/auth/sign-up/email' : '/auth/sign-in/email', {
        method: 'POST',
        body: up ? { name, email, password } : { email, password },
      });
      if (up) {
        setPending({ email, password, next: null });
        router.push('/verify');
        return;
      }
      // Drop anything cached for a previous account.
      await mutate(() => true, undefined, { revalidate: false });
      router.replace(destination(next));
      router.refresh();
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.code === 'EMAIL_NOT_VERIFIED') {
        setPending({ email, password, next: destination(next) });
        // One may be on its way already. The next screen can send another.
        await api('/auth/email-otp/send-verification-otp', { method: 'POST', body: { email, type: 'email-verification' } }).catch(() => {});
        router.push('/verify');
        return;
      }
      setError(
        !up && failure instanceof ApiFailure && failure.status === 401
          ? 'Email or password is wrong.'
          : messageOf(failure),
      );
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
        <form onSubmit={submit} noValidate>
          <h1>{up ? 'Create account' : 'Welcome back'}</h1>
          <div className="box">
            {up && (
              <label>
                Business name
                <span className="field">
                  <Icon name="shop" />
                  <input name="name" autoComplete="organization" maxLength={80} required />
                </span>
              </label>
            )}
            <label>
              Email
              <span className="field">
                <Icon name="mail" />
                <input name="email" type="email" autoComplete="email" required />
              </span>
            </label>
            <label>
              Password
              <span className="field">
                <Icon name="lock" />
                <input name="password" type={show ? 'text' : 'password'} autoComplete={up ? 'new-password' : 'current-password'} required />
                <button type="button" className="more" style={{ border: 0, background: 'none' }} onClick={() => setShow(!show)} aria-pressed={show}>
                  {show ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
            {up ? <span className="small muted">At least 10 characters</span> : <Link className="small" href="/forgot" style={{ alignSelf: 'flex-start' }}>Forgot your password?</Link>}
            {error && (
              <p role="alert" className="hint no" style={{ margin: 0 }}>
                <Icon name="attention" size={16} />
                {error}
              </p>
            )}
            <button className="btn primary big" disabled={busy}>
              {busy ? 'One moment…' : up ? 'Create account' : 'Sign in'}
            </button>
          </div>
          <p className="muted" style={{ fontSize: 14 }}>
            {up ? 'Already have an account? ' : 'New here? '}
            <Link href={up ? '/signin' : '/signup'}>{up ? 'Sign in' : 'Create account'}</Link>
          </p>
        </form>
    </AuthFrame>
  );
}
