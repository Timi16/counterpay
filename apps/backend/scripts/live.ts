/**
 * Runs the built API and worker against live Stellar Testnet.
 *
 * Creates throwaway accounts, pays real Testnet USDC, checks every outcome and
 * saves evidence to docs/evidence. Run with: pnpm build && pnpm live
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Asset,
  BASE_FEE,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
  rpc,
  type Transaction,
  type xdr,
} from '@stellar/stellar-sdk';
import EmbeddedPostgres from 'embedded-postgres';

const PORT = 4555;
const PG_PORT = 54555;
const API = `http://127.0.0.1:${PORT}/api`;
const HORIZON = 'https://horizon-testnet.stellar.org';
const USDC = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
const ORIGIN = 'http://localhost:3000';
const server = new rpc.Server('https://soroban-testnet.stellar.org');
const root = fileURLToPath(new URL('..', import.meta.url));
const evidence = fileURLToPath(
  new URL(`../../../docs/evidence/${new Date().toISOString().slice(0, 10)}/`, import.meta.url),
);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (text: string) => console.log(`${new Date().toISOString().slice(11, 19)}  ${text}`);

interface Result {
  scenario: string;
  passed: boolean;
  expected: string;
  actual: string;
  saleCode?: string;
  txHash?: string;
}
const results: Result[] = [];
/** Everything the processes print. In development the API prints email codes. */
let printed = '';

async function main() {
  await mkdir(evidence, { recursive: true });
  const dataDir = await mkdtemp(join(tmpdir(), 'counterpay-live-'));
  const postgres = new EmbeddedPostgres({
    databaseDir: dataDir,
    port: PG_PORT,
    user: 'postgres',
    password: 'postgres',
    persistent: false,
    onLog: () => {},
  });
  const children = new Set<ChildProcess>();
  try {
    await postgres.initialise();
    await postgres.start();
    await postgres.createDatabase('live');
    const env = {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(PORT),
      DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${PG_PORT}/live`,
      BETTER_AUTH_SECRET: 'live-test-secret-live-test-secret-live',
      APP_URL: ORIGIN,
      SMTP_HOST: 'smtp.resend.com',
      SMTP_PASSWORD: '',
      NO_COLOR: '1',
    };
    const start = (file: string, name: string) => {
      const child = spawn(process.execPath, ['--enable-source-maps', `dist/${file}`], {
        cwd: root,
        env,
      });
      const out = createWriteStream(join(evidence, `${name}.log`), { flags: 'a' });
      child.stdout.pipe(out);
      child.stdout.on('data', (data) => (printed += String(data)));
      child.stderr.pipe(out);
      children.add(child);
      return child;
    };
    const stop = async (child: ChildProcess) => {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exited;
      children.delete(child);
    };

    const migration = start('migrate.js', 'migrate');
    await new Promise<void>((resolve, reject) =>
      migration.once('exit', (code) => (code === 0 ? resolve() : reject(new Error('migration failed')))),
    );
    start('main.js', 'api');
    let worker = start('worker.js', 'worker');
    await until('API and worker are up', async () => {
      const health = await fetch(`${API}/health`).then((r) => r.json()).catch(() => null);
      return (health as { worker?: string } | null)?.worker === 'ok';
    });
    log('API and worker are running');
    await scenarios(async () => {
      await stop(worker);
      log('worker stopped');
      return () => {
        worker = start('worker.js', 'worker');
        log('worker restarted');
      };
    });
  } finally {
    for (const child of children) child.kill('SIGTERM');
    await sleep(1500);
    await postgres.stop().catch(() => {});
    await rm(dataDir, { recursive: true, force: true });
  }
}

async function scenarios(stopWorker: () => Promise<() => void>) {
  // ---- Accounts ----
  const merchant = Keypair.random();
  const customer = Keypair.random();
  const counterfeiter = Keypair.random();
  await Promise.all(
    [merchant, customer, counterfeiter].map(async (keys) => {
      const response = await fetch(`https://friendbot.stellar.org?addr=${keys.publicKey()}`);
      if (!response.ok) throw new Error(`Friendbot returned ${response.status}`);
    }),
  );
  log(`merchant ${merchant.publicKey()}`);
  log(`customer ${customer.publicKey()}`);
  const fakeUsdc = new Asset('USDC', counterfeiter.publicKey());

  // ---- Merchant account ----
  const signUp = await fetch(`${API}/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({
      name: 'CounterPay Demo Shop',
      email: 'merchant@example.test',
      password: 'demo-password-123',
    }),
  });
  if (!signUp.ok) throw new Error(`Sign-up failed: ${await signUp.text()}`);
  let code = '';
  await until('email code', async () => (code = /(\d{6}) is your CounterPay code/.exec(printed)?.[1] ?? '') !== '');
  const confirmed = await fetch(`${API}/auth/email-otp/verify-email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({ email: 'merchant@example.test', password: 'demo-password-123', otp: code }),
  });
  if (!confirmed.ok) throw new Error(`Confirming failed: ${await confirmed.text()}`);
  const cookie = confirmed.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const api = async <T = any>(method: string, path: string, body?: unknown): Promise<T> => {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const type = response.headers.get('content-type') ?? '';
    const data = type.includes('json') ? await response.json() : await response.text();
    return { status: response.status, ...(typeof data === 'object' ? data : { text: data }) } as T;
  };

  const before = await api('PATCH', '/merchant', { defaultAddress: merchant.publicKey() });
  record('Receiving account without a USDC trustline is refused', 'receiver_no_trustline', before.error?.code);

  await submit(merchant, [
    Operation.changeTrust({ asset: USDC }),
    Operation.changeTrust({ asset: fakeUsdc }),
  ]);
  await submit(customer, [
    Operation.changeTrust({ asset: USDC }),
    Operation.changeTrust({ asset: fakeUsdc }),
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: '1000',
      destination: customer.publicKey(),
      destAsset: USDC,
      destAmount: '60',
      path: [],
    }),
  ]);
  await submit(counterfeiter, [
    Operation.payment({ destination: customer.publicKey(), asset: fakeUsdc, amount: '1000' }),
  ]);
  log('customer holds 60 Testnet USDC');

  const saved = await api('PATCH', '/merchant', { defaultAddress: merchant.publicKey() });
  record('Receiving account with a trustline is accepted', merchant.publicKey(), saved.defaultAddress);
  const challenge = await api('POST', '/merchant/addresses/challenge', { address: merchant.publicKey() });
  const hash = createHash('sha256').update(`Stellar Signed Message:\n${challenge.message}`).digest();
  await api('POST', '/merchant/addresses/prove', {
    address: merchant.publicKey(),
    signature: Buffer.from(merchant.sign(hash)).toString('base64'),
  });

  // ---- Helpers that need the above ----
  const newSale = async (amount: string, extra: object = {}) => {
    const sale = await api('POST', '/sales', { amount, ...extra });
    if (sale.status !== 'pending') throw new Error(`Sale failed: ${JSON.stringify(sale)}`);
    return sale as {
      saleCode: string;
      checkoutToken: string;
      paymentReference: string;
      muxedAddress: string;
      expiresAt: string;
    };
  };
  const status = async (code: string) => (await api('GET', `/sales/${code}`)).status as string;
  const settles = async (code: string, wanted: string) => {
    await until(`${code} is ${wanted}`, async () => (await status(code)) === wanted, 60_000).catch(() => {});
    return status(code);
  };
  const attempt = async (code: string, txHash: string) => {
    let verdict = 'none';
    await until(`${code} has an attempt`, async () => {
      const detail = await api('GET', `/sales/${code}`);
      const found = detail.attempts.find((a: { txHash: string }) => a.txHash === txHash);
      verdict = found?.verdict ?? 'none';
      return verdict !== 'none' && verdict !== 'PENDING';
    }, 60_000).catch(() => {});
    return verdict;
  };
  const payTo = (destination: string, amount: string, asset = USDC, memo?: Memo) =>
    submit(customer, [Operation.payment({ destination, asset, amount })], memo);

  // ---- Successful payments ----
  const paid: { saleCode: string; txHash: string; checkoutToken: string }[] = [];
  const success = async (
    scenario: string,
    amount: string,
    send: (sale: Awaited<ReturnType<typeof newSale>>) => Promise<string>,
    extra: object = {},
  ) => {
    const sale = await newSale(amount, extra);
    const txHash = await send(sale);
    record(scenario, 'paid', await settles(sale.saleCode, 'paid'), sale.saleCode, txHash);
    paid.push({ saleCode: sale.saleCode, txHash, checkoutToken: sale.checkoutToken });
    await saveJson(`payment-${sale.saleCode}-horizon`, await horizon(`/transactions/${txHash}`));
    return sale;
  };

  const first = await success(
    'Success 1: payment to the M-address',
    '5.00',
    (sale) => payTo(sale.muxedAddress, '5'),
    { merchantReference: 'Table 4', description: 'Lunch' },
  );
  await success('Success 2: SEP-7 style, MEMO_ID', '3.50', (sale) =>
    payTo(merchant.publicKey(), '3.5', USDC, Memo.id(sale.paymentReference)),
  );
  await success('Success 3: wallet transaction built by CounterPay', '2.25', async (sale) => {
    const built = await api('POST', `/checkout/${sale.checkoutToken}/transaction`, {
      account: customer.publicKey(),
    });
    const tx = TransactionBuilder.fromXDR(built.transaction, Networks.TESTNET) as Transaction;
    tx.sign(customer);
    return send(tx);
  });
  await success('Success 4: fee paid by someone else (fee bump)', '1.10', async (sale) => {
    const inner = await build(customer, [
      Operation.payment({ destination: sale.muxedAddress, asset: USDC, amount: '1.1' }),
    ]);
    inner.sign(customer);
    const bump = TransactionBuilder.buildFeeBumpTransaction(
      counterfeiter,
      '20000',
      inner,
      Networks.TESTNET,
    );
    bump.sign(counterfeiter);
    return send(bump);
  });
  await success('Success 5: customer pays XLM, merchant receives USDC', '1.00', (sale) =>
    submit(customer, [
      Operation.pathPaymentStrictReceive({
        sendAsset: Asset.native(),
        sendMax: '100',
        destination: sale.muxedAddress,
        destAsset: USDC,
        destAmount: '1',
        path: [],
      }),
    ]),
  );
  const over = await success('Overpaid sale is Paid with a surplus', '1.00', (sale) =>
    payTo(sale.muxedAddress, '1.4'),
  );
  record('Surplus is recorded', '0.40', (await api('GET', `/sales/${over.saleCode}`)).surplus, over.saleCode);

  // ---- Worker restart during a payment ----
  const restartSale = await newSale('1.25');
  const restart = await stopWorker();
  const restartTx = await payTo(restartSale.muxedAddress, '1.25');
  await sleep(6000);
  record('Nothing settles while the worker is down', 'pending', await status(restartSale.saleCode), restartSale.saleCode, restartTx);
  restart();
  record('Payment settles after the worker restarts', 'paid', await settles(restartSale.saleCode, 'paid'), restartSale.saleCode, restartTx);
  paid.push({ saleCode: restartSale.saleCode, txHash: restartTx, checkoutToken: restartSale.checkoutToken });

  // ---- Duplicate ----
  const duplicateTx = await payTo(first.muxedAddress, '5');
  record('Second payment on a paid sale', 'DUPLICATE', await attempt(first.saleCode, duplicateTx), first.saleCode, duplicateTx);

  // ---- Bad attempts on one sale, then a good one ----
  const bad = await newSale('4.00');
  const underTx = await payTo(bad.muxedAddress, '3.9999999');
  record('Underpaid by the smallest unit', 'UNDERPAID', await attempt(bad.saleCode, underTx), bad.saleCode, underTx);
  const xlmTx = await payTo(bad.muxedAddress, '4', Asset.native());
  record('XLM instead of USDC', 'WRONG_ASSET', await attempt(bad.saleCode, xlmTx), bad.saleCode, xlmTx);
  const fakeTx = await payTo(bad.muxedAddress, '4', fakeUsdc);
  record('Counterfeit USDC', 'WRONG_ASSET', await attempt(bad.saleCode, fakeTx), bad.saleCode, fakeTx);
  const failedTx = await submit(
    customer,
    [Operation.payment({ destination: bad.muxedAddress, asset: USDC, amount: '1000000' })],
    undefined,
    true,
  );
  record('Failed transaction', 'TX_FAILED', await attempt(bad.saleCode, failedTx), bad.saleCode, failedTx);
  record('Sale stays open after bad attempts', 'pending', await status(bad.saleCode), bad.saleCode);
  const retryTx = await payTo(bad.muxedAddress, '4');
  record('Correct retry is accepted', 'paid', await settles(bad.saleCode, 'paid'), bad.saleCode, retryTx);
  paid.push({ saleCode: bad.saleCode, txHash: retryTx, checkoutToken: bad.checkoutToken });

  // ---- No reference ----
  const unmatched = await newSale('1.75');
  const unmatchedTx = await payTo(merchant.publicKey(), '1.75');
  let unmatchedVerdict = 'none';
  await until('unmatched payment is listed', async () => {
    const list = await fetch(`${API}/payments/needs-attention?limit=100`, { headers: { cookie } }).then((r) => r.json());
    unmatchedVerdict =
      (list as { payments: { txHash: string; verdict: string }[] }).payments.find((p) => p.txHash === unmatchedTx)?.verdict ?? 'none';
    return unmatchedVerdict !== 'none';
  }, 60_000).catch(() => {});
  record('Right amount and address but no reference', 'UNMATCHED', unmatchedVerdict, unmatched.saleCode, unmatchedTx);
  record('Its sale is not paid', 'pending', await status(unmatched.saleCode), unmatched.saleCode);
  await api('POST', `/sales/${unmatched.saleCode}/cancel`);

  // ---- Expired, failed and late ----
  const lateSale = await newSale('1.00', { expiryMinutes: 2 });
  const failedSale = await newSale('1.00', { expiryMinutes: 2 });
  const tooLittle = await payTo(failedSale.muxedAddress, '0.5');
  await attempt(failedSale.saleCode, tooLittle);
  log('waiting for two sales to expire');
  await until('sales expire', async () => (await status(lateSale.saleCode)) !== 'pending', 200_000).catch(() => {});
  record('Unpaid sale expires', 'expired', await status(lateSale.saleCode), lateSale.saleCode);
  record('Sale with a bad attempt ends as failed', 'failed', await settles(failedSale.saleCode, 'failed'), failedSale.saleCode, tooLittle);
  const lateTx = await payTo(lateSale.muxedAddress, '1');
  record('Payment after expiry', 'LATE', await attempt(lateSale.saleCode, lateTx), lateSale.saleCode, lateTx);
  record('Expired sale stays expired', 'expired', await status(lateSale.saleCode), lateSale.saleCode);

  // ---- Receipts, reports, reconciliation ----
  const checkout = await api('GET', `/checkout/${first.checkoutToken}`);
  const token = (checkout.confirmation?.receiptUrl as string).split('/r/')[1];
  const receipt = await api('GET', `/receipts/${token}`);
  await saveJson('receipt', receipt);
  record('Receipt carries the right transaction', paid[0]!.txHash, receipt.txHash, first.saleCode);
  const pdf = await fetch(`${API}/receipts/${token}/pdf`);
  await writeFile(join(evidence, 'receipt.pdf'), Buffer.from(await pdf.arrayBuffer()));
  const openSale = await newSale('9.99');
  for (const option of ['address', 'sep7']) {
    const qr = await fetch(`${API}/checkout/${openSale.checkoutToken}/qr.svg?option=${option}`);
    await writeFile(join(evidence, `qr-${option}.svg`), await qr.text());
  }

  const summary = await api('GET', '/reports/summary');
  const daily = await api('GET', '/reports/daily');
  const csv = (await api('GET', '/reports/sales.csv')).text as string;
  await saveJson('summary', summary);
  await saveJson('daily', daily);
  await writeFile(join(evidence, 'sales.csv'), csv);
  const expectedVolume = '19.10'; // 5 + 3.5 + 2.25 + 1.1 + 1 + 1 + 1.25 + 4
  record('Confirmed volume counts verified sales only', expectedVolume, summary.confirmedVolume);
  record('Confirmed count', String(paid.length), String(summary.confirmedCount));
  record('Daily summary agrees', expectedVolume, daily.confirmedVolume);
  const [header, ...rows] = csv.trim().split('\r\n').map((line) => line.split(','));
  const column = header!.indexOf('confirmed_amount');
  const units = rows.reduce((total, row) => total + Math.round(Number(row[column]) * 1e7), 0);
  record('CSV confirmed amounts add up', expectedVolume, (units / 1e7).toFixed(2));

  const reconciled = await api('POST', '/reconciliation/run');
  const matches = (await fetch(`${API}/reports/reconciliation?limit=100`, { headers: { cookie } }).then((r) =>
    r.json(),
  )) as { result: string }[];
  await saveJson('reconciliation', matches);
  record(
    'Every paid sale matches Horizon',
    `${paid.length} matched`,
    `${matches.filter((m) => m.result === 'matched').length} matched`,
  );
  log(`reconciled ${reconciled.checked} sales`);
  await saveJson('needs-attention', await fetch(`${API}/payments/needs-attention?limit=100`, { headers: { cookie } }).then((r) => r.json()));
  await saveJson('results', {
    runAt: new Date().toISOString(),
    merchant: merchant.publicKey(),
    customer: customer.publicKey(),
    results,
  });
}

function record(scenario: string, expected: string, actual: unknown, saleCode?: string, txHash?: string) {
  const passed = String(actual) === expected;
  results.push({ scenario, passed, expected, actual: String(actual), saleCode, txHash });
  log(`${passed ? 'PASS' : 'FAIL'}  ${scenario}${passed ? '' : ` (expected ${expected}, got ${String(actual)})`}`);
}

async function saveJson(name: string, data: unknown) {
  await writeFile(join(evidence, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

async function horizon(path: string) {
  for (let i = 0; i < 10; i++) {
    const response = await fetch(`${HORIZON}${path}`);
    if (response.ok) return response.json();
    await sleep(2000);
  }
  throw new Error(`Horizon has no ${path}`);
}

async function until(what: string, test: () => Promise<boolean>, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await test()) return;
    await sleep(1000);
  }
  throw new Error(`Timed out: ${what}`);
}

async function build(source: Keypair, operations: xdr.Operation[], memo?: Memo): Promise<Transaction> {
  const account = await server.getAccount(source.publicKey());
  const builder = new TransactionBuilder(account, {
    fee: String(Number(BASE_FEE) * 100),
    networkPassphrase: Networks.TESTNET,
  }).setTimeout(120);
  operations.forEach((operation) => builder.addOperation(operation));
  if (memo) builder.addMemo(memo);
  return builder.build();
}

async function submit(source: Keypair, operations: xdr.Operation[], memo?: Memo, mayFail = false) {
  const tx = await build(source, operations, memo);
  tx.sign(source);
  return send(tx, mayFail);
}

async function send(tx: Parameters<typeof server.sendTransaction>[0], mayFail = false): Promise<string> {
  const sent = await server.sendTransaction(tx);
  if (sent.status === 'ERROR') throw new Error(`Rejected: ${JSON.stringify(sent)}`);
  for (let i = 0; i < 40; i++) {
    const found = await server.getTransaction(sent.hash);
    if (found.status === 'SUCCESS') return sent.hash;
    if (found.status === 'FAILED') {
      if (mayFail) return sent.hash;
      throw new Error(`Transaction ${sent.hash} failed`);
    }
    await sleep(1000);
  }
  throw new Error(`Transaction ${sent.hash} did not close`);
}

await main();
const failed = results.filter((result) => !result.passed);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed. Evidence: ${evidence}`);
process.exit(failed.length ? 1 : 0);
