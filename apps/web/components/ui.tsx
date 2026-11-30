'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './icon';
import { shortHash } from '@/lib/format';
import type { ReconciliationResult, SaleStatus, Verdict } from '@/lib/types';

type Tone = 'good' | 'info' | 'warn' | 'bad' | 'quiet';
interface Look {
  label: string;
  tone: Tone;
  icon: IconName;
}

export const SALE_LOOK: Record<SaleStatus, Look> = {
  pending: { label: 'Pending', tone: 'info', icon: 'clock' },
  paid: { label: 'Paid', tone: 'good', icon: 'check' },
  expired: { label: 'Expired', tone: 'quiet', icon: 'minus' },
  failed: { label: 'Failed', tone: 'bad', icon: 'x' },
  cancelled: { label: 'Cancelled', tone: 'quiet', icon: 'minus' },
};

export const VERDICT_LOOK: Record<Verdict, Look> = {
  PENDING: { label: 'Checking', tone: 'warn', icon: 'clock' },
  VALID: { label: 'Paid', tone: 'good', icon: 'check' },
  VALID_OVERPAID: { label: 'Extra received', tone: 'warn', icon: 'plusc' },
  UNDERPAID: { label: 'Underpaid', tone: 'bad', icon: 'x' },
  WRONG_ASSET: { label: 'Wrong asset', tone: 'bad', icon: 'x' },
  WRONG_RECIPIENT: { label: 'Wrong address', tone: 'bad', icon: 'x' },
  TX_FAILED: { label: 'Failed transaction', tone: 'bad', icon: 'x' },
  LATE: { label: 'Late', tone: 'quiet', icon: 'clock' },
  SALE_CLOSED: { label: 'Sale closed', tone: 'quiet', icon: 'minus' },
  BEFORE_SALE: { label: 'Too early', tone: 'quiet', icon: 'clock' },
  DUPLICATE: { label: 'Duplicate', tone: 'warn', icon: 'copy2' },
  UNMATCHED: { label: 'Unmatched', tone: 'warn', icon: 'question' },
  NEEDS_REVIEW: { label: 'Needs review', tone: 'warn', icon: 'question' },
};

export const RECONCILIATION_LOOK: Record<ReconciliationResult, Look> = {
  matched: { label: 'Matched', tone: 'good', icon: 'check' },
  mismatch: { label: 'Mismatch', tone: 'bad', icon: 'x' },
  not_found: { label: 'Not found', tone: 'bad', icon: 'x' },
  unavailable: { label: 'Try later', tone: 'quiet', icon: 'minus' },
  not_checked: { label: 'Not checked', tone: 'quiet', icon: 'minus' },
};

export function Pill({ look, children }: { look: Look; children?: ReactNode }) {
  return (
    <span className={`pill ${look.tone}`}>
      <Icon name={look.icon} size={14} width={2} />
      {children ?? look.label}
    </span>
  );
}

export function Tile({ look }: { look: Look }) {
  return (
    <span className={`tile ${look.tone}`}>
      <Icon name={look.icon} size={18} width={1.8} />
    </span>
  );
}

export function HashLink({ hash, url }: { hash: string; url: string }) {
  return (
    <a className="hash" href={url} target="_blank" rel="noreferrer" aria-label={`Transaction ${hash.slice(0, 8)} on Stellar`}>
      {shortHash(hash)}
      <Icon name="ext" size={14} />
    </a>
  );
}

export function CopyButton({ value, label = 'Copy', className = 'btn' }: { value: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className={className}
      data-copied={state === 'done' || undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState('done');
        } catch {
          setState('failed');
        }
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setState('idle'), 4000);
      }}
    >
      <Icon name={state === 'done' ? 'check' : 'copy2'} size={16} />
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}</span>
    </button>
  );
}

export function Notice({ tone, title, children }: { tone: Tone; title?: ReactNode; children?: ReactNode }) {
  return (
    <div role="status" className={`notice ${tone}`}>
      <Icon name={tone === 'good' ? 'check' : tone === 'info' ? 'clock' : 'attention'} size={20} />
      <div>
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="tile quiet">
        <Icon name={icon} size={20} />
      </span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function CardHead({ title, href, linkText, children }: { title: string; href?: string; linkText?: string; children?: ReactNode }) {
  return (
    <div className="card-head">
      <h2>{title}</h2>
      <span className="right">
        {children}
        {href && (
          <Link className="more" href={href}>
            {linkText}
            <Icon name="chev" size={14} />
          </Link>
        )}
      </span>
    </div>
  );
}
