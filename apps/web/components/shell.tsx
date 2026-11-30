'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useApi } from '@/lib/api';
import { shortAddress } from '@/lib/format';
import type { Attention, Health, Merchant } from '@/lib/types';
import { Icon, Mark, type IconName } from './icon';
import { Notice } from './ui';

const NAV: [string, string, IconName][] = [
  ['Home', '/app', 'home'],
  ['Sales', '/app/sales', 'sales'],
  ['Needs attention', '/app/attention', 'attention'],
  ['Reports', '/app/reports', 'reports'],
  ['Settings', '/app/settings', 'settings'],
];

const MerchantContext = createContext<Merchant | null>(null);

/** The signed-in merchant. Only available inside SignedIn. */
export function useMerchant(): Merchant {
  const merchant = useContext(MerchantContext);
  if (!merchant) throw new Error('useMerchant needs SignedIn');
  return merchant;
}

/** Loads the merchant, and sends signed-out people to sign in. */
export function SignedIn({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data, error, mutate } = useApi<Merchant>('/merchant');
  const signedOut = error?.status === 401;
  const unconfirmed = error?.code === 'email_not_verified';
  useEffect(() => {
    if (unconfirmed) router.replace('/verify');
    else if (signedOut) router.replace(`/signin?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, unconfirmed, router, pathname]);
  if (data && !signedOut) return <MerchantContext value={data}>{children}</MerchantContext>;
  if (error && !signedOut && !unconfirmed) {
    return (
      <div style={{ padding: 40, maxWidth: 520, margin: '0 auto' }}>
        <Notice tone="bad" title="CounterPay could not load.">
          {error.message}{' '}
          <button className="btn" style={{ marginTop: 10 }} onClick={() => void mutate()}>
            Try again
          </button>
        </Notice>
      </div>
    );
  }
  return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
}

export type Watch = 'ok' | 'delayed' | 'stopped';

/** Is payment checking running? */
export function useWatch(): Watch {
  const { data, error } = useApi<Health>('/health', { refreshInterval: 15_000 });
  if (error) return 'delayed';
  if (!data) return 'ok';
  if (data.worker === 'halted' || data.worker === 'never_started') return 'stopped';
  return data.worker === 'stale' || (data.ledgerLagSeconds ?? 0) > 60 ? 'delayed' : 'ok';
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const merchant = useMerchant();
  const watch = useWatch();
  const { data: attention } = useApi<Attention>('/payments/needs-attention?limit=1', { refreshInterval: 15_000 });
  return (
    <div className="shell">
      <div className="side">
        <Link className="brand" href="/app">
          <Mark />
          CounterPay
        </Link>
        <Link className="btn primary" href="/new" style={{ height: 42 }}>
          <Icon name="qr" />
          New sale
        </Link>
        <nav aria-label="Main">
          {NAV.map(([name, href, icon]) => {
            const here = href === '/app' ? pathname === href : pathname.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={here ? 'page' : undefined}>
                <Icon name={icon} />
                {name}
                {name === 'Needs attention' && !!attention?.open && <span className="badge">{attention.open}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="foot">
          <div className="watch" data-state={watch === 'ok' ? 'ok' : watch === 'delayed' ? 'warn' : 'bad'} role="status">
            <i />
            {watch === 'ok' ? 'Watching for payments' : watch === 'delayed' ? 'Confirmations are delayed' : 'Payment checking stopped'}
          </div>
          <div className="who">
            <span className="tile">
              <Icon name="shop" />
            </span>
            <span style={{ minWidth: 0 }}>
              <b>{merchant.name}</b>
              <span className="mono muted">{merchant.defaultAddress ? shortAddress(merchant.defaultAddress) : 'No address yet'}</span>
            </span>
          </div>
        </div>
      </div>
      <main className="page">
        <div className="panel">{children}</div>
      </main>
    </div>
  );
}

export function Page({ title, back, actions, children }: { title: ReactNode; back?: string; actions?: ReactNode; children: ReactNode }) {
  const watch = useWatch();
  return (
    <>
      <header className="top">
        {back && (
          <Link className="btn icon-btn" href={back} aria-label="Back">
            <Icon name="back" />
          </Link>
        )}
        {title}
        <div className="acts">{actions}</div>
      </header>
      <div className="body">
        {watch !== 'ok' && (
          <Notice tone="warn" title={watch === 'stopped' ? 'Payment checking has stopped.' : 'Confirmations are delayed.'}>
            Don’t hand over goods on new payments yet.
          </Notice>
        )}
        {children}
      </div>
    </>
  );
}
