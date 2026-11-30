import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Keypair } from '@stellar/stellar-sdk';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ThrottlerStorage } from '@nestjs/throttler';
import { ApiModule } from '../src/api.module.js';
import { ENV, parseEnv } from '../src/config/env.js';
import { configureApp } from '../src/configure-app.js';
import { DB, type Db } from '../src/database/database.module.js';
import { payments, sales } from '../src/database/schema.js';
import { MAILER, type Mail } from '../src/mail/mailer.js';
import { authUsers, codeRequests } from '../src/database/schema.js';
import { sep53Hash } from '../src/modules/merchants/merchants.module.js';
import { HorizonService } from '../src/stellar/horizon.service.js';
import { RpcService } from '../src/stellar/rpc.service.js';
import type { HorizonPayment } from '../src/stellar/types.js';
import { VerifierService } from '../src/worker/verifier.service.js';
import { WatcherService } from '../src/worker/watcher.service.js';
import { freshDatabase, MERCHANT_ADDRESS, USDC_CONTRACT } from './support/database.js';
import { FakeRpc } from './support/fake-rpc.js';

let app: NestExpressApplication;
let db: Db;
let close: () => Promise<void>;
let rpc: FakeRpc;
let horizonPayments: HorizonPayment[] | null | Error = null;
let users = 0;
const outbox: Mail[] = [];
/** The newest code sent to an address. Sending is not awaited, so wait for it. */
async function codeFor(email: string, after = 0): Promise<string> {
  for (let i = 0; i < 100; i++) {
    const mail = outbox.slice(after).findLast((m) => m.to === email);
    if (mail) return mail.subject.slice(0, 6);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`No code for ${email}`);
}

beforeAll(async () => {
  const database = await freshDatabase();
  close = database.close;
  rpc = new FakeRpc();
  const module = await Test.createTestingModule({ imports: [ApiModule] })
    .overrideProvider(ENV)
    .useValue(
      parseEnv({
        NODE_ENV: 'test',
        DATABASE_URL: database.url,
        BETTER_AUTH_SECRET: 'test-secret-that-is-long-enough-for-better-auth',
        APP_URL: 'http://localhost:3000',
      }),
    )
    .overrideProvider(RpcService)
    .useValue(rpc)
    .overrideProvider(HorizonService)
    .useValue({
      transactionPayments: async () => {
        if (horizonPayments instanceof Error) throw horizonPayments;
        return horizonPayments;
      },
    })
    .overrideProvider(MAILER)
    .useValue({ send: async (mail: Mail) => void outbox.push(mail) })
    .overrideProvider(ThrottlerStorage)
    .useValue({
      increment: async () => ({ totalHits: 1, timeToExpire: 1, isBlocked: false, timeToBlockExpire: 0 }),
    })
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ bodyParser: false });
  configureApp(app);
  await app.init();
  db = app.get<Db>(DB);
});
afterAll(async () => {
  await app.close();
  await close();
});
beforeEach(() => {
  rpc.receiver = 'ok';
  rpc.closedAt = new Date();
  horizonPayments = null;
});

const http = () => request(app.getHttpServer());

const PASSWORD = 'correct-horse-battery';
const auth = (path: string, body: object) =>
  http().post(`/api/auth${path}`).set('Origin', 'http://localhost:3000').send(body);
const register = (email: string, password = PASSWORD) =>
  auth('/sign-up/email', { name: 'Corner Shop', email, password });
const confirm = (email: string, otp: string, password = PASSWORD) =>
  auth('/email-otp/verify-email', { email, otp, password });

async function signUp(email = `m${++users}@example.test`) {
  const created = await register(email);
  expect(created.status).toBe(200);
  expect(created.headers['set-cookie']).toBeUndefined();
  const response = await confirm(email, await codeFor(email));
  expect(response.status).toBe(200);
  const cookie = response.headers['set-cookie'] as unknown as string[];
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string) =>
    http()[method](`/api${path}`).set('Cookie', cookie);
  return call;
}
type Call = Awaited<ReturnType<typeof signUp>>;

const createSale = async (call: Call, body: object = {}) => {
  const response = await call('post', '/sales').send({
    amount: '10.00',
    destination: MERCHANT_ADDRESS,
    ...body,
  });
  expect(response.status).toBe(201);
  return response.body as { saleCode: string; checkoutToken: string; paymentReference: string };
};
const pay = async (saleCode: string, over: Parameters<FakeRpc['pay']>[1] = {}) => {
  const [sale] = await db.select().from(sales).where(eq(sales.saleCode, saleCode));
  const event = rpc.pay(sale!, over);
  await new WatcherService(db, rpc.service).tick();
  await new VerifierService(db, rpc.service).tick();
  return event;
};

describe('access', () => {
  it('requires login everywhere except public routes', async () => {
    for (const path of ['/merchant', '/sales', '/payments/needs-attention', '/reports/summary', '/reports/sales.csv', '/reports/reconciliation']) {
      const response = await http().get(`/api${path}`);
      expect(response.status).toBe(401);
      expect(response.body.error).toMatchObject({ code: 'not_signed_in' });
    }
    expect((await http().get('/api/health')).status).toBe(200);
  });

  it("hides one merchant's sales from another", async () => {
    const [a, b] = [await signUp(), await signUp()];
    const sale = await createSale(a);
    expect((await b('get', `/sales/${sale.saleCode}`)).status).toBe(404);
    expect((await b('post', `/sales/${sale.saleCode}/cancel`)).status).toBe(404);
    expect((await b('post', `/reconciliation/sales/${sale.saleCode}`)).status).toBe(404);
    expect((await b('get', '/sales')).body.total).toBe(0);
  });

  it('has no way to settle a sale', () => {
    expect(() => app.get(VerifierService, { strict: false })).toThrow();
    expect(() => app.get(WatcherService, { strict: false })).toThrow();
  });

  it('does not let a request set protected fields', async () => {
    const call = await signUp();
    const response = await call('post', '/sales').send({
      amount: '1',
      destination: MERCHANT_ADDRESS,
      status: 'paid',
    });
    expect(response.status).toBe(400);
  });
});

describe('confirming an email', () => {
  const fresh = () => `c${++users}@example.test`;
  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');
  const signIn = (email: string, password = PASSWORD) => auth('/sign-in/email', { email, password });

  it('needs the code before the first sign-in', async () => {
    const email = fresh();
    await register(email);
    const early = await signIn(email);
    expect(early.status).toBe(403);
    expect(early.body.code).toBe('EMAIL_NOT_VERIFIED');
    const code = await codeFor(email);
    expect((await confirm(email, wrong(code))).body.code).toBe('INVALID_OTP');
    expect((await confirm(email, code)).status).toBe(200);
    expect((await confirm(email, code)).body.code).toBe('INVALID_OTP');
    expect((await signIn(email)).status).toBe(200);
  });

  it('stores no readable code and puts none in the link or the response', async () => {
    const email = fresh();
    const response = await register(email);
    const code = await codeFor(email);
    expect(JSON.stringify(response.body)).not.toContain(code);
    const stored = await db.execute(sql`select value from auth_verifications where identifier like ${'%' + email}`);
    expect(stored.rows).toHaveLength(1);
    expect(JSON.stringify(stored.rows)).not.toContain(code);
    const mail = outbox.findLast((m) => m.to === email)!;
    expect(mail.html).not.toContain('http');
    expect(mail.text).toContain(code);
  });

  it('locks a code after five wrong tries', async () => {
    const email = fresh();
    await register(email);
    const code = await codeFor(email);
    for (let i = 0; i < 5; i++) expect((await confirm(email, wrong(code))).status).toBe(400);
    expect((await confirm(email, code)).body.code).toBe('TOO_MANY_ATTEMPTS');
  });

  it('refuses an old code', async () => {
    const email = fresh();
    await register(email);
    const code = await codeFor(email);
    await db.execute(sql`update auth_verifications set expires_at = now() - interval '1 second' where identifier like ${'%' + email}`);
    expect((await confirm(email, code)).body.code).toBe('OTP_EXPIRED');
  });

  it('never lets a stranger keep an account opened with your address', async () => {
    const email = fresh();
    await register(email, 'the-strangers-password');
    const first = await codeFor(email);
    // You have the mailbox and your own password, but this account is not yours.
    expect((await confirm(email, first, 'your-own-password')).body.code).toBe('INVALID_OTP');
    // Signing up yourself replaces it.
    const before = outbox.length;
    await register(email, 'your-own-password');
    const second = await codeFor(email, before);
    expect((await confirm(email, second, 'the-strangers-password')).body.code).toBe('INVALID_OTP');
    expect((await confirm(email, second, 'your-own-password')).status).toBe(200);
    expect((await signIn(email, 'the-strangers-password')).status).toBe(401);
    // Once confirmed, nobody can replace it.
    await register(email, 'the-strangers-password');
    expect((await signIn(email, 'your-own-password')).status).toBe(200);
    expect((await signIn(email, 'the-strangers-password')).status).toBe(401);
  });

  it('limits codes the same way whether or not an account exists', async () => {
    const known = fresh();
    await signUp(known);
    const unknown = fresh();
    const ask = (email: string) => auth('/email-otp/request-password-reset', { email });
    await db.delete(codeRequests);
    const answers = [];
    for (const email of [known, unknown]) {
      const one = await ask(email);
      const two = await ask(email);
      answers.push([one.status, one.body, two.status, two.body.code]);
    }
    expect(answers[0]).toEqual(answers[1]);
    expect(answers[0]).toEqual([200, { success: true }, 429, 'CODE_TOO_SOON']);
    for (let i = 0; i < 6; i++) await db.execute(sql`update code_requests set at = at - interval '2 minutes'`).then(() => ask(known));
    await db.execute(sql`update code_requests set at = at - interval '2 minutes'`);
    expect((await ask(known)).body.code).toBe('TOO_MANY_CODES');
  });

  it('holds the limit against requests at the same moment', async () => {
    const email = fresh();
    await signUp(email);
    await db.delete(codeRequests);
    const all = await Promise.all(Array.from({ length: 8 }, () => auth('/email-otp/request-password-reset', { email })));
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
  });

  it('resets a password with a code and ends other sessions', async () => {
    const email = fresh();
    const call = await signUp(email);
    expect((await call('get', '/merchant')).status).toBe(200);
    await db.delete(codeRequests);
    const before = outbox.length;
    await auth('/email-otp/request-password-reset', { email });
    const otp = await codeFor(email, before);
    const reset = (password: string, code = otp) => auth('/email-otp/reset-password', { email, otp: code, password });
    expect((await reset('short')).status).toBe(400);
    expect((await reset('a-brand-new-password', wrong(otp))).status).toBe(400);
    expect((await reset('a-brand-new-password')).status).toBe(200);
    expect((await reset('another-new-password')).status).toBe(400);
    expect((await call('get', '/merchant')).status).toBe(401);
    expect((await signIn(email)).status).toBe(401);
    expect((await signIn(email, 'a-brand-new-password')).status).toBe(200);
  });

  it('has no way to sign in with only a code', async () => {
    const email = fresh();
    await signUp(email);
    await db.delete(codeRequests);
    const before = outbox.length;
    expect((await auth('/sign-in/email-otp', { email, otp: '000000' })).status).toBe(404);
    expect((await auth('/email-otp/send-verification-otp', { email, type: 'sign-in' })).status).toBe(400);
    // A confirmed address gets no confirmation code at all.
    expect((await auth('/email-otp/send-verification-otp', { email, type: 'email-verification' })).status).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(outbox).toHaveLength(before);
  });

  it('blocks an unconfirmed session from the app', async () => {
    const email = fresh();
    const call = await signUp(email);
    await db.update(authUsers).set({ emailVerified: false }).where(eq(authUsers.email, email));
    const response = await call('get', '/merchant');
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('email_not_verified');
  });
});

describe('creating a sale', () => {
  it('returns a unique sale ID, reference and payment details', async () => {
    const call = await signUp();
    const [a, b] = [await createSale(call), await createSale(call)];
    expect(a.saleCode).toMatch(/^CP-[0-9A-Z]{6}$/);
    expect(a.saleCode).not.toBe(b.saleCode);
    expect(a.paymentReference).not.toBe(b.paymentReference);
    expect(a).toMatchObject({ status: 'pending', amount: '10.00', txHash: null });
  });

  it.each(['0', '-1', 'abc', '1.00000001', '1e5', ''])('rejects the amount %j', async (amount) => {
    const call = await signUp();
    const response = await call('post', '/sales').send({ amount, destination: MERCHANT_ADDRESS });
    expect([400, 422]).toContain(response.status);
  });

  it('rejects an account that cannot receive USDC', async () => {
    const call = await signUp();
    rpc.receiver = 'no_trustline';
    const response = await call('post', '/sales').send({ amount: '1', destination: MERCHANT_ADDRESS });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('receiver_no_trustline');
  });

  it('rejects an invalid address and a missing one', async () => {
    const call = await signUp();
    expect((await call('post', '/sales').send({ amount: '1', destination: 'GABC' })).status).toBe(400);
    expect((await call('post', '/sales').send({ amount: '1' })).body.error.code).toBe('no_address');
  });

  it('uses the default address and expiry from settings', async () => {
    const call = await signUp();
    await call('patch', '/merchant').send({ defaultAddress: MERCHANT_ADDRESS, defaultExpiryMinutes: 5 });
    const { body } = await call('post', '/sales').send({ amount: '1' });
    expect(body.destination).toBe(MERCHANT_ADDRESS);
    expect(Date.parse(body.expiresAt) - Date.parse(body.createdAt)).toBe(5 * 60_000);
  });

  it('creates one sale for a double tap', async () => {
    const call = await signUp();
    const send = () =>
      call('post', '/sales')
        .set('Idempotency-Key', 'till-1-sale-1')
        .send({ amount: '3', destination: MERCHANT_ADDRESS });
    const results = await Promise.all([send(), send(), send()]);
    expect(new Set(results.map((r) => r.body.saleCode)).size).toBe(1);
    const reused = await call('post', '/sales')
      .set('Idempotency-Key', 'till-1-sale-1')
      .send({ amount: '4', destination: MERCHANT_ADDRESS });
    expect(reused.status).toBe(409);
  });
});

describe('checkout', () => {
  it('shows payment details, then verification, then confirmation', async () => {
    const call = await signUp();
    const sale = await createSale(call, { merchantReference: 'Table 4' });
    const view = () => http().get(`/api/checkout/${sale.checkoutToken}`);

    const waiting = (await view()).body;
    expect(waiting).toMatchObject({ status: 'waiting', amount: '10.00', asset: 'USDC' });
    expect(waiting.payment.address).toMatch(/^M/);
    expect(waiting.payment.sep7).toMatch(/^web\+stellar:pay\?/);

    const [row] = await db.select().from(sales).where(eq(sales.saleCode, sale.saleCode));
    const event = rpc.pay(row!);
    await new WatcherService(db, rpc.service).tick();
    expect((await view()).body).toMatchObject({ status: 'verifying', payment: null });

    await new VerifierService(db, rpc.service).tick();
    const paid = (await view()).body;
    expect(paid).toMatchObject({ status: 'paid', payment: null, confirmation: { txHash: event.txHash } });

    const token = paid.confirmation.receiptUrl.split('/r/')[1];
    const receipt = (await http().get(`/api/receipts/${token}`)).body;
    expect(receipt).toMatchObject({
      saleCode: sale.saleCode,
      amountReceived: '10.00',
      assetCode: 'USDC',
      merchantReference: 'Table 4',
      txHash: event.txHash,
    });
    const pdf = await http().get(`/api/receipts/${token}/pdf`).buffer(true);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(Buffer.from(pdf.body).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('serves QR images', async () => {
    const call = await signUp();
    const sale = await createSale(call);
    for (const option of ['address', 'sep7', 'link']) {
      const qr = await http().get(`/api/checkout/${sale.checkoutToken}/qr.svg?option=${option}`);
      expect(qr.status).toBe(200);
      expect(qr.headers['content-type']).toContain('image/svg+xml');
      expect(Buffer.from(qr.body).toString()).toContain('<svg');
    }
  });

  it('explains a bad attempt and stays open', async () => {
    const call = await signUp();
    const sale = await createSale(call);
    await pay(sale.saleCode, { amountUnits: 1n });
    const { body } = await http().get(`/api/checkout/${sale.checkoutToken}`);
    expect(body.status).toBe('waiting');
    expect(body.payment).not.toBeNull();
    expect(body.attempts[0]).toMatchObject({ verdict: 'UNDERPAID' });
  });

  it('stops inviting payment once the countdown ends', async () => {
    const call = await signUp();
    const sale = await createSale(call);
    await db.execute(sql`update sales set created_at = now() - interval '1 hour', expires_at = now() - interval '1 second' where sale_code = ${sale.saleCode}`);
    const { body } = await http().get(`/api/checkout/${sale.checkoutToken}`);
    expect(body).toMatchObject({ status: 'checking_final', payment: null });
    expect((await http().get(`/api/checkout/${sale.checkoutToken}/qr.svg`)).status).toBe(409);
  });

  it('builds an unsigned payment for a connected wallet', async () => {
    const call = await signUp();
    const sale = await createSale(call);
    const response = await http()
      .post(`/api/checkout/${sale.checkoutToken}/transaction`)
      .send({ account: Keypair.random().publicKey() });
    expect(response.body.transaction).toBe('UNSIGNED_XDR');
  });

  it('reveals nothing for a wrong link', async () => {
    expect((await http().get('/api/checkout/nope')).status).toBe(404);
    expect((await http().get('/api/receipts/nope')).status).toBe(404);
  });
});

describe('managing sales', () => {
  it('searches, filters and shows the verified transaction', async () => {
    const call = await signUp();
    const a = await createSale(call, { merchantReference: 'INV_100%' });
    await createSale(call, { amount: '25', merchantReference: 'INV200' });
    const event = await pay(a.saleCode);
    const found = async (query: string) =>
      (await call('get', `/sales?${query}`)).body.sales.map((s: { saleCode: string }) => s.saleCode);

    expect(await found(`search=${event.txHash}`)).toEqual([a.saleCode]);
    expect(await found(`search=${a.paymentReference}`)).toEqual([a.saleCode]);
    expect(await found('search=100%25')).toEqual([a.saleCode]);
    expect(await found('search=%25')).toEqual([a.saleCode]);
    expect(await found('status=paid')).toEqual([a.saleCode]);
    expect(await found('status=paid&status=pending')).toHaveLength(2);
    expect(await found('minAmount=20')).not.toContain(a.saleCode);
    expect((await call('get', '/sales?status=bogus')).status).toBe(400);

    const { body } = await call('get', `/sales/${a.saleCode.toLowerCase()}`);
    expect(body.settledPayment).toMatchObject({ txHash: event.txHash, verdict: 'VALID' });
    expect(body.settledPayment.checks).toHaveLength(10);
    expect(body.history.map((h: { action: string }) => h.action)).toEqual(['sale.created', 'sale.paid']);
  });

  it('cancels only a pending sale with no payment in progress', async () => {
    const call = await signUp();
    const a = await createSale(call);
    expect((await call('post', `/sales/${a.saleCode}/cancel`)).body.status).toBe('cancelled');
    expect((await call('post', `/sales/${a.saleCode}/cancel`)).status).toBe(409);

    const b = await createSale(call);
    const [row] = await db.select().from(sales).where(eq(sales.saleCode, b.saleCode));
    rpc.pay(row!);
    await new WatcherService(db, rpc.service).tick();
    const busy = await call('post', `/sales/${b.saleCode}/cancel`);
    expect(busy.body.error.code).toBe('payment_in_progress');
    await new VerifierService(db, rpc.service).tick();
    expect((await call('get', `/sales/${b.saleCode}`)).body.status).toBe('paid');
  });
});

describe('proving an address', () => {
  it('shows unmatched payments only after proof', async () => {
    const [owner, other] = [await signUp(), await signUp()];
    const keys = Keypair.random();
    const address = keys.publicKey();
    const sale = await createSale(owner, { destination: address });
    await createSale(other, { destination: address });
    await pay(sale.saleCode, { toMuxedId: null });
    const attention = async (call: Call) =>
      (await call('get', '/payments/needs-attention')).body.payments;
    expect(await attention(owner)).toEqual([]);

    const prove = async (call: Call, signer: Keypair) => {
      const { body } = await call('post', '/merchant/addresses/challenge').send({ address });
      const signature = Buffer.from(signer.sign(sep53Hash(body.message))).toString('base64');
      return call('post', '/merchant/addresses/prove').send({ address, signature });
    };
    expect((await prove(owner, Keypair.random())).body.error.code).toBe('bad_signature');
    expect((await prove(owner, keys)).body.provenAddresses).toEqual([address]);
    expect((await prove(other, keys)).body.error.code).toBe('address_taken');

    expect(await attention(owner)).toMatchObject([{ verdict: 'UNMATCHED', asset: 'USDC' }]);
    expect(await attention(other)).toEqual([]);
  });
});

describe('needs attention', () => {
  it('hides a reviewed payment, and only that', async () => {
    const [call, stranger] = [await signUp(), await signUp()];
    const sale = await createSale(call);
    await pay(sale.saleCode, { amountUnits: 1n });
    const open = async () => (await call('get', '/payments/needs-attention')).body;
    const before = await open();
    expect(before).toMatchObject({ open: 1, payments: [{ verdict: 'UNDERPAID', saleCode: sale.saleCode, requested: '10.00' }] });
    const id = before.payments[0].id;

    expect((await stranger('post', `/payments/${id}/review`)).status).toBe(404);
    expect((await call('post', '/payments/not-an-id/review')).status).toBe(400);
    expect((await call('post', `/payments/${id}/review`)).body).toEqual({ reviewed: true });
    expect(await open()).toMatchObject({ open: 0, payments: [] });
    expect((await call('get', '/payments/needs-attention?reviewed=true')).body.payments).toHaveLength(1);
    expect((await call('get', `/sales/${sale.saleCode}`)).body.status).toBe('pending');

    expect((await call('delete', `/payments/${id}/review`)).body).toEqual({ reviewed: false });
    expect((await open()).open).toBe(1);
  });

  it('names the asset, and never calls a counterfeit USDC', async () => {
    const call = await signUp();
    const sale = await createSale(call);
    const [row] = await db.select().from(sales).where(eq(sales.saleCode, sale.saleCode));
    const add = (eventId: string, assetCode: string) =>
      db.insert(payments).values({
        saleId: row!.id, network: 'testnet', eventId, source: 'horizon_diagnostic', txHash: eventId,
        operationIndex: 0, ledger: 1, ledgerClosedAt: new Date(), fromAddress: 'G', toAddress: MERCHANT_ADDRESS,
        assetContract: `C_${assetCode}`, assetCode, amountUnits: 1n, verdict: 'WRONG_ASSET',
      });
    await add('horizon:a1', 'XLM');
    await add('horizon:a2', 'USDC');
    const { body } = await http().get(`/api/checkout/${sale.checkoutToken}`);
    expect(body.attempts.map((a: { asset: string }) => a.asset).sort()).toEqual(['XLM', 'counterfeit USDC']);
  });
});

describe('reports', () => {
  it('counts only verified payments, and every report agrees', async () => {
    const call = await signUp();
    const make = async (amount: string, over?: Parameters<FakeRpc['pay']>[1]) => {
      const sale = await createSale(call, { amount });
      if (over) await pay(sale.saleCode, over);
      return sale;
    };
    const paid = await make('10.00', {});
    await pay(paid.saleCode); // Duplicate payment.
    await make('5.25', { amountUnits: 60_000_000n }); // Overpaid.
    await make('7.00', { amountUnits: 1n }); // Underpaid.
    await make('100.00'); // Never paid.
    const cancelled = await make('50.00');
    await call('post', `/sales/${cancelled.saleCode}/cancel`);

    const { body: summary } = await call('get', '/reports/summary');
    expect(summary).toMatchObject({
      confirmedCount: 2,
      confirmedVolume: '15.25',
      surplus: '0.75',
      salesByStatus: { paid: 2, pending: 2, cancelled: 1, expired: 0, failed: 0 },
    });
    const { body: daily } = await call('get', '/reports/daily');
    expect(daily.days).toHaveLength(1);
    expect(daily.days[0]).toMatchObject({ confirmedCount: 2, confirmedVolume: '15.25', average: '7.625' });

    const csv = await call('get', '/reports/sales.csv').buffer(true).parse((response, done) => {
      let text = '';
      response.on('data', (chunk) => (text += chunk));
      response.on('end', () => done(null, text));
    });
    const [header, ...rows] = (csv.body as string).trim().split('\r\n').map((line) => line.split(','));
    expect(rows).toHaveLength(5);
    const column = header!.indexOf('confirmed_amount');
    expect(rows.reduce((total, row) => total + Number(row[column]), 0)).toBe(15.25);
  });

  it('lists what is not counted, and adds up with the wallet', async () => {
    const call = await signUp();
    const paid = await createSale(call, { amount: '5.00' });
    await pay(paid.saleCode, { amountUnits: 54_000_000n }); // 0.40 extra
    await pay(paid.saleCode, { amountUnits: 50_000_000n }); // Duplicate
    const short = await createSale(call, { amount: '4.00' });
    await pay(short.saleCode, { amountUnits: 39_999_999n });
    const { body } = await call('get', '/reports/not-counted');
    expect(body.usdcNotCounted).toBe('9.3999999');
    expect(body.payments.map((p: { verdict: string }) => p.verdict).sort()).toEqual(['DUPLICATE', 'UNDERPAID', 'VALID_OVERPAID']);
    const { body: confirmed } = await call('get', '/reports/confirmed');
    expect(confirmed).toMatchObject([{ saleCode: paid.saleCode, amount: '5.00' }]);
    const { body: list } = await call('get', '/sales?status=paid');
    expect(list.counts).toMatchObject({ paid: 1, pending: 1 });
    expect(list.sales[0].otherPayments).toBe(1);
  });

  it("splits days by the merchant's timezone", async () => {
    const call = await signUp();
    await call('patch', '/merchant').send({ timezone: 'Africa/Lagos' });
    const sale = await createSale(call);
    await pay(sale.saleCode);
    // 23:30 UTC is already the next day in Lagos.
    await db.execute(sql`update sales set created_at = '2026-11-10T23:00:00Z', expires_at = '2026-11-10T23:59:00Z', paid_at = '2026-11-10T23:30:00Z' where sale_code = ${sale.saleCode}`);
    const volume = async (day: string) =>
      (await call('get', `/reports/summary?from=${day}&to=${day}`)).body.confirmedVolume;
    expect(await volume('2026-11-10')).toBe('0.00');
    expect(await volume('2026-11-11')).toBe('10.00');
  });

  it('rejects bad periods and timezones', async () => {
    const call = await signUp();
    expect((await call('get', '/reports/summary?from=2026-02-30')).status).toBe(400);
    expect((await call('get', '/reports/summary?from=2026-03-02&to=2026-03-01')).status).toBe(422);
    expect((await call('get', '/reports/daily?from=2020-01-01&to=2026-01-01')).status).toBe(422);
    expect((await call('patch', '/merchant').send({ timezone: "UTC'; drop table sales" })).status).toBe(400);
  });

  it('reconciles a sale with Horizon and reports differences', async () => {
    const call = await signUp();
    const sale = await createSale(call);
    const event = await pay(sale.saleCode);
    const [row] = await db.select().from(sales).where(eq(sales.saleCode, sale.saleCode));
    const good: HorizonPayment = {
      operationId: '1',
      txHash: event.txHash,
      succeeded: true,
      ledger: event.ledger,
      closedAt: row!.paidAt!,
      assetContract: USDC_CONTRACT,
      assetCode: 'USDC',
      from: 'G',
      to: MERCHANT_ADDRESS,
      amountUnits: 100_000_000n,
      toMuxedId: BigInt(sale.paymentReference),
      memo: { type: 'none', value: null },
    };
    const check = async (found: typeof horizonPayments) => {
      horizonPayments = found;
      await call('post', `/reconciliation/sales/${sale.saleCode}`);
      return (await call('get', '/reports/reconciliation')).body[0];
    };
    expect((await call('get', '/reports/reconciliation')).body[0].result).toBe('not_checked');
    expect((await check([good])).result).toBe('matched');
    expect(await check([{ ...good, amountUnits: 1n }])).toMatchObject({
      result: 'mismatch',
      differences: [{ field: 'amount', sale: '10.00', chain: '0.0000001' }],
    });
    expect((await check(null)).result).toBe('not_found');
    expect((await check(new Error('down'))).result).toBe('unavailable');

    horizonPayments = [good];
    expect((await call('post', '/reconciliation/run')).body.checked).toBe(0);
    const [settled] = await db.select().from(payments).where(eq(payments.id, row!.settledPaymentId!));
    expect(settled!.verdict).toBe('VALID');
  });
});

describe('errors', () => {
  it('share one shape and carry a request ID', async () => {
    const response = await http().get('/api/nothing-here');
    expect(response.body.error).toMatchObject({ code: 'not_found', requestId: expect.any(String) });
    expect(response.headers['x-request-id']).toBe(response.body.error.requestId);
  });
});
