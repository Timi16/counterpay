import type { AddressInfo } from 'node:net';
import { SMTPServer } from 'smtp-server';
import { afterEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';
import { codeMail } from '../src/mail/code-mail.js';
import { createMailer } from '../src/mail/mailer.js';

let server: SMTPServer | null = null;
afterEach(() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve())));

/** A real SMTP server that answers each message as told. */
async function smtp(answers: (number | null)[]) {
  const received: string[] = [];
  let calls = 0;
  server = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS', 'AUTH'],
    onData(stream, _session, done) {
      let text = '';
      stream.on('data', (chunk) => (text += chunk));
      stream.on('end', () => {
        const answer = answers[calls++] ?? null;
        if (answer === null) received.push(text);
        done(answer === null ? null : Object.assign(new Error('no'), { responseCode: answer }));
      });
    },
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const port = (server.server.address() as AddressInfo).port;
  const mailer = createMailer(parseEnv({ DATABASE_URL: 'x', NODE_ENV: 'production', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(port), MAIL_FROM: 'CounterPay <hello@example.test>' }));
  return { mailer, received, calls: () => calls };
}
const mail = codeMail('owner@example.test', '042917', 'email-verification');

describe('mailer', () => {
  it('delivers the code over SMTP, as text and HTML', async () => {
    const { mailer, received } = await smtp([]);
    await mailer.send(mail);
    expect(received[0]).toContain('To: owner@example.test');
    expect(received[0]).toContain('Subject: 042917 is your CounterPay code');
    expect(received[0]).toContain('text/plain');
    expect(received[0]).toContain('text/html');
  });
  it('tries again after a passing failure', async () => {
    const { mailer, received, calls } = await smtp([451, null]);
    await mailer.send(mail);
    expect(calls()).toBe(2);
    expect(received).toHaveLength(1);
  });
  it('does not repeat a final refusal', async () => {
    const { mailer, calls } = await smtp([550]);
    await expect(mailer.send(mail)).rejects.toThrow();
    expect(calls()).toBe(1);
  });
  it('will not start in production without a mail password', () => {
    expect(() => createMailer(parseEnv({ DATABASE_URL: 'x', NODE_ENV: 'production' }))).toThrow(/SMTP_PASSWORD/);
  });
  it('only ever puts six digits in the message', () => {
    expect(() => codeMail('a@example.test', '<b>1</b>', 'forget-password')).toThrow();
  });
});
