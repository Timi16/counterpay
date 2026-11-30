'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Icon, type IconName } from '@/components/icon';
import { attentionText } from '@/components/attention-text';
import { Page, useMerchant } from '@/components/shell';
import { Empty, HashLink, Notice, Pill, RECONCILIATION_LOOK, SALE_LOOK, VERDICT_LOOK } from '@/components/ui';
import { api, messageOf, useApi } from '@/lib/api';
import { shortAddress, time, when } from '@/lib/format';
import type { Check, Payment, SaleDetail } from '@/lib/types';

const GROUPS: [string, string[]][] = [
  ['Transaction', ['status', 'hash_unused']],
  ['Match', ['asset', 'reference', 'recipient', 'amount']],
  ['Timing', ['before_expiry', 'after_creation']],
  ['Sale', ['sale_open', 'not_paid']],
];
const LABELS: Record<string, string> = {
  status: 'Transaction succeeded', hash_unused: 'Transaction not used before', asset: 'Asset is the requested USDC',
  reference: 'Reference names exactly one sale', recipient: 'Paid to the sale address', amount: 'Amount covers the sale',
  before_expiry: 'Closed before expiry', after_creation: 'Closed after the sale was created', sale_open: 'Sale is open', not_paid: 'Sale is not already paid',
};
const HEADLINE = {
  paid: 'Payment matches this sale', pending: 'Waiting for payment', expired: 'Time ran out',
  failed: 'A wrong payment, then time ran out', cancelled: 'Stopped by the shop',
} as const;

interface Event {
  at: string;
  icon: IconName;
  tone: string;
  title: string;
  text?: string;
  payment?: Payment;
}

function activity(sale: SaleDetail): Event[] {
  const events: Event[] = sale.attempts.map((p) => {
    const look = VERDICT_LOOK[p.verdict];
    const failed = p.checks.find((c) => !c.passed);
    const counted = p.id === sale.settledPayment?.id;
    return {
      at: p.ledgerClosedAt,
      icon: counted ? 'check' : look.icon,
      tone: counted ? 'good' : look.tone,
      title: p.verdict === 'TX_FAILED' ? 'Nothing arrived' : `${p.amount} ${p.asset}${counted ? ' received' : ''}`,
      text: counted
        ? 'Counted'
        : p.verdict === 'PENDING'
          ? 'Being checked'
          : `Not counted. ${failed ? `Failed check: ${LABELS[failed.id] ?? failed.label}` : attentionText({ ...p, saleCode: sale.saleCode, requested: sale.amount }).reason}`,
      payment: p,
    };
  });
  const named: Record<string, [string, IconName, string]> = {
    'sale.created': ['Sale created', 'plus', 'quiet'], 'sale.paid': ['Marked paid', 'shield', 'good'], 'sale.cancelled': ['Cancelled', 'minus', 'quiet'],
    'sale.expired': ['Expired', 'clock', 'quiet'], 'sale.failed': ['Closed unpaid', 'x', 'bad'],
  };
  for (const h of sale.history) {
    const n = named[h.action];
    if (n) events.push({ at: h.at, title: n[0], icon: n[1], tone: n[2], text: h.action === 'sale.paid' ? 'All 10 checks passed' : h.actor === 'merchant' ? 'By the shop' : undefined });
  }
  return events.sort((a, b) => a.at.localeCompare(b.at));
}

function Checks({ checks }: { checks: Check[] }) {
  const of = (id: string) => checks.find((c) => c.id === id);
  const all = GROUPS.flatMap(([, ids]) => ids);
  const passed = all.filter((id) => of(id)?.passed).length;
  const good = passed === all.length;
  return (
    <details className="card checks">
      <summary>
        <span className={`tile ${good ? 'good' : checks.length ? 'bad' : 'quiet'}`}><Icon name={good ? 'shield' : checks.length ? 'x' : 'minus'} /></span>
        {good ? 'All 10 checks passed' : checks.length ? `${passed} of 10 checks passed` : '10 checks, not run yet'}
        <span>Details</span>
      </summary>
      {GROUPS.map(([name, ids]) => (
        <div key={name}>
          <p className="small muted" style={{ padding: '8px 20px 4px' }}>{name}</p>
          <ul className="checklist">
            {ids.map((id) => {
              const c = of(id);
              return (
                <li key={id}>
                  <span className={c ? (c.passed ? 'good' : 'bad') : 'quiet'}><Icon name={c ? (c.passed ? 'check' : 'x') : 'minus'} size={14} width={2.4} /></span>
                  {LABELS[id]}
                  <span className="small muted" style={{ marginLeft: 'auto' }}>{c ? (c.passed ? 'Pass' : 'Fail') : 'Not run'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </details>
  );
}

// Kept outside so that redrawing does not restart the timer.
const POLLING = {
  refreshInterval: (latest: SaleDetail | undefined) => (latest?.status === 'pending' ? 2_000 : 15_000),
};

export default function SalePage() {
  const { code } = useParams<{ code: string }>();
  const { timezone: zone } = useMerchant();
  const { data: sale, error, mutate } = useApi<SaleDetail>(`/sales/${code}`, POLLING);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setProblem('');
    try {
      await work();
      await mutate();
      setAsking(false);
    } catch (failure) {
      setProblem(messageOf(failure));
    }
    setBusy(false);
  }

  if (error?.status === 404) {
    return <Page title={<h1>Sale</h1>} back="/app/sales"><section className="card"><Empty icon="search" title="No such sale"><Link href="/app/sales">See all sales</Link></Empty></section></Page>;
  }
  if (!sale) return <Page title={<h1 className="mono">{code}</h1>} back="/app/sales">{error && <Notice tone="bad" title="This sale could not load.">{error.message}</Notice>}</Page>;

  const paid = sale.settledPayment;
  const failedAttempt = [...sale.attempts].reverse().find((p) => p.checks.length);
  const rows: [string, string, string | null, string | null][] = [
    ['Amount', `${sale.amount} USDC`, paid && `${paid.amount} USDC`, 'amount'],
    ['Asset', `USDC ${shortAddress(sale.assetIssuer)}`, paid && `USDC ${shortAddress(sale.assetIssuer)}`, 'asset'],
    ['Recipient', shortAddress(sale.destination), paid && shortAddress(paid.to), 'recipient'],
    ['Payment reference', sale.paymentReference, paid && paid.referenceValue, 'reference'],
    ['Time', `${time(sale.createdAt, zone)} to ${time(sale.expiresAt, zone)}`, paid && time(paid.ledgerClosedAt, zone), 'before_expiry'],
  ];
  const recon = sale.reconciliation;
  const look = RECONCILIATION_LOOK[recon?.result ?? 'not_checked'];
  const receiptPath = sale.receipt ? new URL(sale.receipt.url).pathname : null;

  return (
    <Page
      back="/app/sales"
      title={<><h1 className="mono" style={{ fontSize: 16 }}>{sale.saleCode}</h1><Pill look={SALE_LOOK[sale.status]} /></>}
      actions={
        sale.status === 'pending' ? (
          <>
            <button className="btn" onClick={() => setAsking(true)} disabled={asking}><Icon name="x" size={16} />Cancel sale</button>
            <Link className="btn primary" href={`/till/${sale.saleCode}`}><Icon name="qr" size={16} />Show code</Link>
          </>
        ) : receiptPath ? (
          <Link className="btn primary" href={receiptPath}><Icon name="sales" size={16} />Open receipt</Link>
        ) : null
      }
    >
      {asking && sale.status === 'pending' && (
        <div className="notice warn" role="alertdialog" aria-label="Cancel this sale?">
          <Icon name="attention" size={20} />
          <div className="grow"><strong>Cancel this sale?</strong>The code stops working.</div>
          <button className="btn" onClick={() => { setAsking(false); setProblem(''); }}>Keep sale</button>
          <button className="btn danger" disabled={busy} onClick={() => void run(() => api(`/sales/${sale.saleCode}/cancel`, { method: 'POST' }))}>Cancel sale</button>
        </div>
      )}
      {problem && <Notice tone="bad">{problem}</Notice>}
      <div className="cols">
        <div className="stack">
          <section className="card">
            <div className="headline">
              <p className="figure display">{sale.amount}<small>USDC</small></p>
              <span className="muted">{sale.surplus && Number(sale.surplus) > 0 ? `Paid, ${sale.surplus} extra received` : HEADLINE[sale.status]}</span>
            </div>
            <dl className="facts">
              {sale.merchantReference && <div><dt>Your reference</dt><dd>{sale.merchantReference}</dd></div>}
              {sale.description && <div><dt>Note</dt><dd>{sale.description}</dd></div>}
              <div><dt>Created</dt><dd className="num">{when(sale.createdAt, zone)}</dd></div>
              {sale.paidAt ? <div><dt>Paid</dt><dd className="num">{when(sale.paidAt, zone)}</dd></div> : <div><dt>Expires</dt><dd className="num">{when(sale.expiresAt, zone)}</dd></div>}
              {paid && <div><dt>From</dt><dd className="mono">{shortAddress(paid.from)}</dd></div>}
              {paid && <div><dt>Transaction</dt><dd><HashLink hash={paid.txHash} url={paid.explorerUrl} /></dd></div>}
            </dl>
          </section>
          <section className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head"><h2>Requested and received</h2></div>
            <div className="scroll">
              <table>
                <thead><tr><th scope="col">Field</th><th scope="col">Requested</th><th scope="col">On chain</th><th aria-label="Match" /></tr></thead>
                <tbody>
                  {rows.map(([field, want, got, id]) => {
                    const ok = paid?.checks.find((c) => c.id === id)?.passed;
                    return (
                      <tr key={field}>
                        <td className="muted">{field}</td><td className="num">{want}</td>
                        <td className={got ? 'num' : 'muted'}>{got ?? 'No payment'}</td>
                        <td className="r">{ok && <span style={{ color: '#0A6B50', display: 'inline-flex' }}><Icon name="check" width={2.2} /><span className="sr">Matches</span></span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <Checks checks={(paid ?? failedAttempt)?.checks ?? []} />
        </div>
        <div className="stack">
          <section className="card">
            <div className="card-head"><h2>Activity</h2></div>
            <ol className="timeline">
              {activity(sale).map((e, i) => (
                <li key={i}>
                  <span className={`tile ${e.tone}`}><Icon name={e.icon} size={16} width={1.9} /></span>
                  <span className="grow">
                    <b>{e.title}<time dateTime={e.at}>{time(e.at, zone)}</time></b>
                    {e.text && <span>{e.text}</span>}
                    {e.payment && <HashLink hash={e.payment.txHash} url={e.payment.explorerUrl} />}
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="card item" style={{ border: '1px solid var(--line)', padding: 16 }}>
            <span className={`tile ${look.tone}`}><Icon name={look.icon} /></span>
            <span className="grow">
              <b>Reconciliation</b>
              <span className="small muted">{sale.status !== 'paid' ? 'Runs after a sale is paid' : recon ? `${look.label} ${when(recon.checkedAt, zone)}` : 'Not checked yet'}</span>
              {recon?.differences.map((d) => <span key={d.field} className="small" style={{ display: 'block', color: '#b3371f' }}>{d.field}: {d.sale} here, {d.chain} on chain</span>)}
            </span>
            {sale.status === 'paid' && <button className="btn" disabled={busy} onClick={() => void run(() => api(`/reconciliation/sales/${sale.saleCode}`, { method: 'POST' }))}><Icon name="refresh" size={16} />Check</button>}
          </section>
        </div>
      </div>
    </Page>
  );
}
