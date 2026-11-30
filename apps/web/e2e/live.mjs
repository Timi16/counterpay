/**
 * Drives the real app in Chrome against live Stellar Testnet.
 * Starts Postgres, the API, the worker and the web app, signs up a merchant,
 * makes sales in the browser, pays them with Testnet USDC, and checks each screen.
 *
 *   pnpm -r build && node e2e/live.mjs
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { SMTPServer } from 'smtp-server';

const web = fileURLToPath(new URL('..', import.meta.url));
const backend = fileURLToPath(new URL('../../backend/', import.meta.url));
const need = createRequire(join(backend, 'package.json'));
const { Asset, Horizon, Keypair, Networks, Operation, TransactionBuilder, rpc } = need('@stellar/stellar-sdk');
const { default: EmbeddedPostgres } = await import(need.resolve('embedded-postgres'));
void Horizon;

const WEB = 'http://localhost:3400', API = 4400, PG = 54400;
const USDC = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
const server = new rpc.Server('https://soroban-testnet.stellar.org');
const shots = process.env.SHOTS ?? join(tmpdir(), 'counterpay-e2e');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
};

const dir = await mkdtemp(join(tmpdir(), 'cp-e2e-'));
const pg = new EmbeddedPostgres({ databaseDir: dir, port: PG, user: 'postgres', password: 'postgres', persistent: false, onLog: () => {} });
const children = [];
let browser;
// A real mail server, so the test reads the code from the email as a person would.
const inbox = [];
const smtp = new SMTPServer({
  authOptional: true,
  disabledCommands: ['STARTTLS', 'AUTH'],
  onData(stream, session, done) {
    let text = '';
    stream.on('data', (d) => (text += d));
    stream.on('end', () => { inbox.push({ to: session.envelope.rcptTo[0].address, text }); done(); });
  },
});
const codeFrom = async (to, after = 0) => {
  for (let i = 0; i < 60; i++) {
    const mail = inbox.slice(after).findLast((m) => m.to === to);
    const code = mail && /^Subject: (\d{6}) /m.exec(mail.text)?.[1];
    if (code) return code;
    await sleep(250);
  }
  throw new Error('no email arrived');
};
try {
  await mkdir(shots, { recursive: true });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('e2e');
  await new Promise((resolve) => smtp.listen(25250, '127.0.0.1', resolve));
  const env = { ...process.env, NODE_ENV: 'production', PORT: String(API), APP_URL: WEB, DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${PG}/e2e`, BETTER_AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-e2e', BACKEND_URL: `http://127.0.0.1:${API}`, SMTP_HOST: '127.0.0.1', SMTP_PORT: '25250', SMTP_PASSWORD: '', MAIL_FROM: 'CounterPay <hello@example.test>' };
  const run = (cwd, args) => {
    const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => process.env.VERBOSE && process.stdout.write(d));
    child.stderr.on('data', (d) => process.env.VERBOSE && process.stderr.write(d));
    children.push(child);
    return child;
  };
  await new Promise((r, x) => run(backend, ['dist/migrate.js']).once('exit', (c) => (c ? x(new Error('migration failed')) : r())));
  // The rewrite target is fixed at build time, so build for this API port.
  await new Promise((r, x) => run(web, ['node_modules/next/dist/bin/next', 'build']).once('exit', (c) => (c ? x(new Error('build failed')) : r())));
  run(backend, ['dist/main.js']);
  run(backend, ['dist/worker.js']);
  run(web, ['node_modules/next/dist/bin/next', 'start', '-p', '3400']);
  const until = async (what, test, ms = 60_000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) { try { if (await test()) return; } catch { /* not yet */ } await sleep(500); }
    throw new Error(`Timed out: ${what}`);
  };
  await until('stack', async () => (await (await fetch(`${WEB}/api/health`)).json()).worker === 'ok', 150_000);
  console.log('stack is up');

  // ---- Testnet accounts ----
  const merchant = Keypair.random(), customer = Keypair.random();
  for (const k of [merchant, customer]) {
    let ok = false;
    for (let i = 0; i < 12 && !ok; i++) { ok = await fetch(`https://friendbot.stellar.org?addr=${k.publicKey()}`).then((r) => r.ok).catch(() => false); if (!ok) await sleep(10000); }
    if (!ok) throw new Error('friendbot');
  }
  const submit = async (source, ops) => {
    const b = new TransactionBuilder(await server.getAccount(source.publicKey()), { fee: '10000', networkPassphrase: Networks.TESTNET }).setTimeout(120);
    ops.forEach((o) => b.addOperation(o));
    const tx = b.build();
    tx.sign(source);
    const { hash, status } = await server.sendTransaction(tx);
    if (status === 'ERROR') throw new Error('rejected');
    for (let i = 0; i < 40; i++) { const t = await server.getTransaction(hash); if (t.status === 'SUCCESS') return hash; if (t.status === 'FAILED') throw new Error('failed'); await sleep(1000); }
    throw new Error('did not close');
  };
  const pay = (to, amount, asset = USDC) => submit(customer, [Operation.payment({ destination: to, asset, amount })]);

  // ---- Browser ----
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', timezoneId: 'Africa/Lagos' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: WEB });
  const page = await context.newPage();
  const errors = [];
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(String(e))));
  page.on('pageerror', (e) => errors.push(String(e)));
  const shot = (p, name) => p.screenshot({ path: join(shots, `${name}.png`), fullPage: true });
  const sees = async (p, text, ms = 15_000) => { try { await p.getByText(text, { exact: false }).first().waitFor({ timeout: ms }); return true; } catch { return false; } };

  await page.goto(WEB);
  check('Landing page renders', await sees(page, 'Know you’ve been paid.'));
  await shot(page, '01-landing');
  await page.goto(`${WEB}/app`);
  await page.waitForURL(/signin/);
  check('Signed-out visitors are sent to sign in', page.url().includes('next=%2Fapp'));

  await page.getByRole('link', { name: 'Create account' }).click();
  await page.waitForURL(/signup/);
  await page.getByLabel('Business name').fill('Corner Shop');
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  check('Short passwords are refused', await sees(page, 'at least 10 characters for the password'));
  await page.getByLabel('Password').fill('a-long-test-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/verify/);
  check('Sign-up asks for a code', await sees(page, 'We sent a six-digit code to'));
  check('The email is not in the address', !page.url().includes('example'));
  const code = await codeFrom('owner@example.test');
  await page.goto(`${WEB}/app`);
  await page.waitForURL(/signin/);
  check('The app stays closed until the code is entered', true);
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill('a-long-test-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/verify/);
  check('Signing in early leads to the code screen', true);
  await shot(page, '01b-verify');
  await page.getByLabel('Six-digit code').pressSequentially(code === '000000' ? '111111' : '000000');
  check('A wrong code is refused', await sees(page, 'That code is not right'));
  await shot(page, '01c-verify-wrong');
  await page.reload();
  check('After a reload it asks for the password again', await page.getByLabel('Password').isVisible());
  await page.getByLabel('Password').fill('a-long-test-password');
  await page.getByLabel('Six-digit code').focus();
  await page.evaluate((text) => navigator.clipboard.writeText(text), `Your code: ${code.slice(0, 3)} ${code.slice(3)}`);
  await page.keyboard.press('ControlOrMeta+V');
  check('A pasted code is confirmed', await sees(page, 'You’re in.'));
  await shot(page, '01d-verify-right');
  await page.waitForURL(/settings/);
  check('Sign-up lands on settings', await sees(page, 'One step left'));
  check("Sign-up uses the shop's timezone", (await page.getByLabel('Timezone').inputValue()) === 'Africa/Lagos');

  const address = page.getByLabel(/Stellar address/);
  await address.fill(merchant.publicKey());
  // Public RPC nodes can be a few seconds behind each other, so try again as a person would.
  const save = async (text) => { for (let i = 0; i < 6; i++) { await page.getByRole('button', { name: 'Save changes' }).click(); if (await sees(page, text, 6000)) return true; } return false; };
  check('An address with no trustline is refused', await save('Add a USDC trustline'));
  await submit(merchant, [Operation.changeTrust({ asset: USDC })]);
  await submit(customer, [Operation.changeTrust({ asset: USDC }), Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: '1000', destination: customer.publicKey(), destAsset: USDC, destAmount: '30', path: [] })]);
  check('An address with a trustline is saved', await save('can receive USDC'));
  await page.getByRole('button', { name: 'Sign by hand' }).click();
  const message = await page.getByLabel('Message to sign').inputValue();
  const hash = need('node:crypto').createHash('sha256').update(`Stellar Signed Message:\n${message}`).digest();
  await page.getByPlaceholder('Paste the signature (base64)').fill(Buffer.from(merchant.sign(hash)).toString('base64'));
  await page.getByRole('button', { name: 'Check signature' }).click();
  check('Address control is proven', await sees(page, 'Proven'));
  await shot(page, '02-settings');

  const newSale = async (keys, ref) => {
    await page.goto(`${WEB}/new`);
    for (const k of keys) await page.getByRole('button', { name: k === '.' ? 'Decimal point' : k, exact: true }).click();
    if (ref) { await page.getByLabel('Your reference').fill(ref); }
    const typed = await page.getByLabel('Your reference').inputValue();
    await page.getByRole('button', { name: /^Charge/ }).click();
    await page.waitForURL(/\/till\/CP-/);
    const code = page.url().split('/').pop();
    const sale = await page.evaluate(async (c) => (await fetch(`/api/sales/${c}`)).json(), code);
    return { ...sale, code, typed };
  };

  // ---- A normal sale ----
  const a = await newSale('5.25', 'Table 4');
  check('Typing a reference keeps focus', a.typed === 'Table 4', a.typed);
  check('Till shows the amount and waits', (await sees(page, 'Waiting for payment')) && (await sees(page, '5.25')));
  check('QR image loads', await page.locator('img.qr').evaluate(async (i) => { await i.decode(); return i.naturalWidth > 0; }));
  await shot(page, '03-till');
  const phone = await context.newPage();
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.goto(`${WEB}/pay/${a.checkoutToken}`);
  check('Customer page shows the same request', (await sees(phone, 'Corner Shop')) && (await sees(phone, '5.25')));
  await phone.getByRole('button', { name: 'Copy' }).first().click();
  check('Copied address is the sale address', (await phone.evaluate(() => navigator.clipboard.readText())) === a.muxedAddress);
  check('Customer page has no sideways scroll', await phone.evaluate(() => document.documentElement.scrollWidth <= 390));
  await shot(phone, '04-phone');
  const tx = await pay(a.muxedAddress, '5.25');
  check('Till turns to Paid by itself', await sees(page, 'verified against this sale', 60_000));
  check('Customer phone turns to Paid by itself', await sees(phone, 'Open receipt', 30_000));
  await shot(page, '05-till-paid');
  await shot(phone, '06-phone-paid');
  await phone.getByRole('link', { name: 'Open receipt' }).click();
  check('Receipt carries the transaction', await sees(phone, tx));
  await shot(phone, '07-receipt');
  const pdf = await phone.request.get(`${WEB}${await phone.getByRole('link', { name: 'Download PDF' }).getAttribute('href')}`);
  check('Receipt PDF downloads through the site', pdf.headers()['content-type'] === 'application/pdf');

  // ---- Wrong payments, then right ----
  const b = await newSale('4', '');
  await pay(b.muxedAddress, '3.9999999');
  check('Underpayment is explained on the till', await sees(page, '3.9999999 USDC arrived', 60_000));
  await pay(b.muxedAddress, '4', Asset.native());
  check('XLM is named and explained', await sees(page, '4.00 XLM arrived', 60_000));
  check('Till still waits', await sees(page, 'Waiting for payment'));
  await shot(page, '08-till-problem');
  await pay(b.muxedAddress, '4.4');
  check('Correct retry settles, with the extra shown', await sees(page, '0.40 more than asked', 60_000));
  await pay(a.muxedAddress, '5.25');
  await pay(merchant.publicKey(), '1.75');

  // ---- Cancel ----
  await newSale('9.99', '');
  await page.getByRole('button', { name: 'Shop: cancel sale' }).click();
  // Refused while any payment to this shop is being checked, so try again as a cashier would.
  for (let i = 0; i < 10 && !page.url().endsWith('/new'); i++) {
    await page.getByRole('button', { name: 'Cancel sale', exact: true }).click();
    await page.waitForURL(/\/new$/, { timeout: 4000 }).catch(() => {});
  }
  check('A sale can be cancelled from the till', page.url().endsWith('/new'));

  // ---- Dashboard ----
  await page.goto(`${WEB}/app`);
  check('Home counts verified sales only', (await sees(page, '9.25')) && (await sees(page, '2 payments, plus 0.40 extra kept apart')));
  await until('5 to sort out', async () => (await page.evaluate(async () => (await (await fetch('/api/payments/needs-attention')).json()).open)) === 5, 60_000);
  await page.reload();
  check('Needs attention shows 5', (await page.locator('.badge').innerText()) === '5', await page.locator('.badge').innerText());
  await shot(page, '09-home');
  await page.goto(`${WEB}/app/sales`);
  await page.getByPlaceholder('Sale ID, reference or hash').fill(tx);
  await until('search', async () => (await page.locator('tbody tr').count()) === 1);
  check('Search by hash finds the sale', (await page.locator('tbody tr').first().innerText()).includes(a.code));
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: /^Cancelled/ }).click();
  await until('filter', async () => (await page.locator('tbody tr').count()) === 1);
  check('Status filter works and lives in the address', page.url().includes('status=cancelled'));
  await page.goto(`${WEB}/app/sales`);
  await sees(page, a.code);
  await shot(page, '10-sales');
  await page.goto(`${WEB}/app/sales/${b.code}`);
  check('Sale page shows all ten checks passed', await sees(page, 'All 10 checks passed'));
  check('Sale page names each failed check', (await sees(page, 'Failed check: Amount covers the sale')) && (await sees(page, 'Failed check: Asset is the requested USDC')));
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  check('Reconciliation matches', await sees(page, 'Matched', 30_000));
  await shot(page, '11-sale');
  await page.goto(`${WEB}/app/attention`);
  check('Attention groups the payments', (await sees(page, 'Money arrived, no sale paid')) && (await sees(page, '1.75 USDC, no sale')));
  await shot(page, '12-attention');
  await page.getByRole('button', { name: 'Mark reviewed' }).first().click();
  await until('reviewed', async () => (await page.locator('.badge').innerText()) === '4');
  check('Mark reviewed hides one and updates the count', true);
  await page.goto(`${WEB}/app/reports`);
  check('Reports: volume and what is left out', (await sees(page, '9.25')) && (await sees(page, '11.3999999 USDC arrived but is not in your sales total')), await page.locator('body').innerText());
  await page.getByRole('button', { name: 'Check again' }).click();
  check('Reports: all matched', await sees(page, '2 of 2 matched', 30_000));
  await shot(page, '13-reports');
  const csv = await (await page.request.get(`${WEB}${await page.getByRole('link', { name: 'Download CSV' }).getAttribute('href')}`)).text();
  const [head, ...lines] = csv.trim().split('\r\n').map((l) => l.split(','));
  check('CSV adds up to the same total', lines.reduce((t, l) => t + Number(l[head.indexOf('confirmed_amount')]), 0) === 9.25);
  const balance = (await (await fetch(`https://horizon-testnet.stellar.org/accounts/${merchant.publicKey()}`)).json()).balances.find((x) => x.asset_code === 'USDC').balance;
  check('Confirmed plus not counted equals the wallet on chain', balance === '20.6499999', balance);

  // ---- With animation on ----
  const moving = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: await context.storageState() });
  const show = await moving.newPage();
  show.on('pageerror', (e) => errors.push(`motion: ${e}`));
  await show.goto(WEB);
  await show.waitForTimeout(4500);
  const seen = (sel) => show.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return +c.opacity > 0.99 && c.visibility === 'visible'; });
  check('Landing settles fully visible after its entrance', (await seen('#hero-h')) && (await seen('[data-till]')) && (await seen('[data-phone]')));
  const first = await show.locator('[data-walk]').first().evaluate((e) => e.getBoundingClientRect().left);
  await show.waitForTimeout(1500);
  check('Landing is moving', first !== (await show.locator('[data-walk]').first().evaluate((e) => e.getBoundingClientRect().left)));
  await show.locator('#receipts').scrollIntoViewIfNeeded();
  await show.waitForTimeout(8000);
  check('Receipt section counts up to 19.10', (await show.locator('[data-total]').innerText()) === '19.10', await show.locator('[data-total]').innerText());
  await show.goto(`${WEB}/till/${a.code}`);
  await show.waitForTimeout(3000);
  check('Paid screen settles fully visible', await seen('.full.paid h1'));
  await show.goto(`${WEB}/`);
  await show.waitForTimeout(800);
  await show.goto(`${WEB}/signin`);
  check('Leaving mid-animation is clean', await sees(show, 'Welcome back'));
  await moving.close();

  // ---- Other people, phone layouts, sign out ----
  const other = await browser.newContext();
  const stranger = await other.newPage();
  await stranger.goto(`${WEB}/app/sales/${a.code}`);
  await stranger.waitForURL(/signin/);
  check("A stranger cannot open the merchant's sale", true);
  check('A wrong receipt link shows nothing', (await stranger.goto(`${WEB}/r/not-a-token`)).status() === 404);
  await other.close();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/app', '/app/sales', `/app/sales/${b.code}`, '/app/attention', '/app/reports', '/app/settings', '/new', '/signin', '/verify', '/forgot']) {
    await page.goto(WEB + path);
    await page.waitForLoadState('networkidle').catch(() => {});
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    check(`No sideways scroll on a phone: ${path.replace(b.code, '[sale]')}`, w <= 390, `${w}px ` + (w <= 390 ? '' : await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > 391 && !e.closest('.scroll')).slice(0, 6).map((e) => `${e.tagName}.${e.className}:${Math.round(e.getBoundingClientRect().right)}`).join(' '))));
  }
  await page.goto(`${WEB}/app`);
  await page.waitForTimeout(1500);
  await shot(page, '14-home-phone');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${WEB}/app/settings`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(/signin/);
  await page.goto(`${WEB}/app`);
  await page.waitForURL(/signin/);
  check('Sign out ends the session', true);
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  check('A wrong password is refused plainly', await sees(page, 'Email or password is wrong.'));
  const mails = inbox.length;
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await page.waitForURL(/forgot/);
  await sees(page, 'email you a code');
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  check('Forgot password asks for the code', await sees(page, 'Choose a new password'));
  const resetCode = await codeFrom('owner@example.test', mails);
  await page.getByLabel('Six-digit code').pressSequentially(resetCode);
  await page.getByLabel('New password').fill('a-second-test-password');
  await shot(page, '16-forgot');
  await page.getByRole('button', { name: 'Change password' }).click();
  await page.waitForURL(/signin/);
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill('a-second-test-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/app/);
  check('The new password works', await sees(page, 'Confirmed today'));
  const before = inbox.length;
  await page.goto(`${WEB}/forgot`);
  await page.getByLabel('Email').fill('nobody@example.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  check('An unknown address gets the same answer and no email', (await sees(page, 'Choose a new password')) && (await sleep(1500), inbox.length === before));
  await shot(page, '15-signin');
  check('No page errors', errors.length === 0, errors.join(' | ').slice(0, 400));
} catch (error) {
  results.push(false);
  if (browser) for (const c of browser.contexts()) for (const [i, p] of c.pages().entries()) await p.screenshot({ path: join(shots, `stopped-${i}.png`) }).catch(() => {});
  console.log('STOPPED', error);
} finally {
  await browser?.close();
  for (const c of children) c.kill('SIGTERM');
  await sleep(1500);
  smtp.close();
  await pg.stop().catch(() => {});
  await rm(dir, { recursive: true, force: true });
}
console.log(`\n${results.filter(Boolean).length} of ${results.length} checks passed. Screens: ${shots}`);
process.exit(results.every(Boolean) ? 0 : 1);
