import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Icon, Mark } from '@/components/icon';
import { CopyPageLink } from '@/components/receipt-actions';
import type { Receipt } from '@/lib/types';

export const metadata: Metadata = { title: 'Receipt', robots: { index: false, follow: false } };

async function load(token: string): Promise<Receipt> {
  const backend = process.env.BACKEND_URL ?? 'http://127.0.0.1:4000';
  const response = await fetch(`${backend}/api/receipts/${encodeURIComponent(token)}`, { cache: 'no-store' });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error('The receipt could not load.');
  return (await response.json()) as Receipt;
}

export default async function ReceiptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await load(token);
  const paid = new Date(r.paidAt);
  const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' }).format(paid);
  const lines: [string, string | null][] = [['For', r.description], ['Reference', r.merchantReference], ['Sale', r.saleCode], ['Receipt', r.receiptNumber]];
  const tech: [string, string][] = [['Payment reference', r.paymentReference], ['From', r.sender], ['To', r.recipient], ['USDC issuer', r.assetIssuer], ['Ledger', String(r.ledger)], ['Transaction', r.txHash]];
  return (
    <div className="receipt-page">
      <div className="receipt-top">
        <span className="brand"><Mark />CounterPay</span>
        <CopyPageLink />
        <a className="btn primary" href={`/api/receipts/${encodeURIComponent(token)}/pdf`}><Icon name="download" size={16} />Download PDF</a>
      </div>
      <main className="paper">
        <header>
          <span><Icon name="check" size={34} width={2.4} /></span>
          <strong style={{ color: 'var(--deep)' }}>Paid</strong>
          <h1 className="figure display">{r.amountReceived}<small>{r.assetCode}</small></h1>
          <strong>{r.businessName}</strong>
          <time className="muted" dateTime={r.paidAt}>{when} UTC</time>
        </header>
        <hr />
        <dl>{lines.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <hr />
        <dl>
          <div><dt>Requested</dt><dd className="num">{r.amountRequested} {r.assetCode}</dd></div>
          <div><dt>Received</dt><dd className="num"><b>{r.amountReceived} {r.assetCode}</b></dd></div>
          {Number(r.surplus) > 0 && <div><dt>Extra</dt><dd className="num">{r.surplus} {r.assetCode}</dd></div>}
        </dl>
        <hr />
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Payment details</h2>
        <dl className="tech">{tech.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <a className="more" href={r.explorerUrl} target="_blank" rel="noreferrer"><Icon name="ext" size={16} />See it on Stellar</a>
      </main>
    </div>
  );
}
