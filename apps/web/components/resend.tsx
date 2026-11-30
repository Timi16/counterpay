'use client';

import { useEffect, useState } from 'react';
import { api, messageOf } from '@/lib/api';
import { RESEND_SECONDS } from '@/lib/codes';

/** Sends another code, once the wait is over. */
export function Resend({ path, body, onSent }: { path: string; body: object; onSent: () => void }) {
  const [left, setLeft] = useState(RESEND_SECONDS);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  async function send() {
    setBusy(true);
    setNote('');
    try {
      await api(path, { method: 'POST', body });
      setLeft(RESEND_SECONDS);
      setNote('New code sent. The old one no longer works.');
      onSent();
    } catch (failure) {
      const text = messageOf(failure);
      setNote(text);
      const wait = /Wait (\d+) seconds/.exec(text)?.[1];
      if (wait) setLeft(Number(wait));
    }
    setBusy(false);
  }

  return (
    <div className="resend">
      <button type="button" disabled={left > 0 || busy} onClick={() => void send()}>
        {left > 0 ? `Send again in ${left} s` : busy ? 'Sending…' : 'Send a new code'}
      </button>
      <span role="status">{note}</span>
    </div>
  );
}
