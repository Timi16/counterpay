import { Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import type { Env } from '../config/env.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

/** Injection token. */
export const MAILER = Symbol('MAILER');

const ATTEMPTS = 3;
const LOCAL = new Set(['localhost', '127.0.0.1']);

/** Sends over SMTP. Resend's server is the default. */
export function createMailer(env: Env): Mailer {
  const logger = new Logger('Mail');
  const local = LOCAL.has(env.SMTP_HOST);

  if (!env.SMTP_PASSWORD && !local) {
    if (env.NODE_ENV === 'production') {
      throw new Error('SMTP_PASSWORD is required. With Resend, it is an API key.');
    }
    // Development without a mail account: show the message instead of sending it.
    return {
      send: async (mail) => logger.warn(`Not sent, no SMTP_PASSWORD. To ${mail.to}: ${mail.subject}`),
    };
  }

  const transport = createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    // Never send a code or a password in the clear, except to this machine.
    requireTLS: !local,
    ignoreTLS: local,
    ...(env.SMTP_PASSWORD && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  return {
    async send(mail) {
      for (let attempt = 1; ; attempt++) {
        try {
          await transport.sendMail({ from: env.MAIL_FROM, ...mail });
          return;
        } catch (error) {
          const code = (error as { responseCode?: number }).responseCode;
          // A 5xx answer is final. Anything else may be a passing problem.
          if (attempt === ATTEMPTS || (code !== undefined && code >= 500)) throw error;
          logger.warn(`Mail attempt ${attempt} failed: ${String(error)}`);
          await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
        }
      }
    },
  };
}
