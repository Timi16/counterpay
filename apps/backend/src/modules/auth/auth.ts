import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import { and, desc, eq, gt, lt, sql } from 'drizzle-orm';
import type { Env } from '../../config/env.js';
import type { Db } from '../../database/database.module.js';
import {
  authAccounts,
  authSessions,
  authUsers,
  authVerifications,
  codeRequests,
  merchants,
} from '../../database/schema.js';
import { CODE_MINUTES, codeMail } from '../../mail/code-mail.js';
import type { Mailer } from '../../mail/mailer.js';

/** Seconds between codes to one address. The website counts down the same time. */
export const RESEND_SECONDS = 60;
const CODES_PER_HOUR = 6;
const ASKS_FOR_CODE = new Set([
  '/sign-up/email',
  '/email-otp/send-verification-otp',
  '/email-otp/request-password-reset',
]);
const WRONG_CODE = { code: 'INVALID_OTP', message: 'Invalid OTP' };

export function createAuth(db: Db, env: Env, mailer: Mailer) {
  if (!env.BETTER_AUTH_SECRET) throw new Error('BETTER_AUTH_SECRET is required to run the API.');
  const logger = new Logger('Auth');
  const userBy = async (email: string) => {
    const [user] = await db.select().from(authUsers).where(eq(authUsers.email, email.trim().toLowerCase()));
    return user ?? null;
  };

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: authUsers,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
      },
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.APP_URL,
    basePath: '/api/auth',
    trustedOrigins: [env.APP_URL],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
    },
    emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true },
    // A code confirms an address or resets a password, and nothing else.
    disabledPaths: [
      '/sign-in/email-otp',
      '/email-otp/check-verification-otp',
      '/email-otp/request-email-change',
      '/email-otp/change-email',
      '/forget-password/email-otp',
      '/request-password-reset',
      '/reset-password',
      '/send-verification-email',
    ],
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: CODE_MINUTES * 60,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        disableSignUp: true,
        overrideDefaultEmailVerification: true,
        // Not awaited, so the response time does not reveal whether an account exists.
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== 'email-verification' && type !== 'forget-password') return;
          void (async () => {
            if (type === 'email-verification' && (await userBy(email))?.emailVerified) return;
            await mailer.send(codeMail(email, otp, type));
          })().catch((error: unknown) => logger.error(`A code could not be sent: ${String(error)}`));
        },
      }),
    ],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const body = (ctx.body ?? {}) as { email?: unknown; password?: unknown; type?: unknown };
        const email = typeof body.email === 'string' ? body.email : null;

        if (ASKS_FOR_CODE.has(ctx.path)) {
          if (ctx.path === '/email-otp/send-verification-otp' && body.type !== 'email-verification') {
            throw new APIError('BAD_REQUEST', { message: 'This kind of code is not available.' });
          }
          if (email) await limit(email, ctx.path !== '/sign-up/email');
        }

        // An unconfirmed account belongs to nobody yet. The newest sign-up replaces
        // it, so a stranger cannot hold an address by signing up with it first.
        if (ctx.path === '/sign-up/email' && email) {
          const user = await userBy(email);
          if (user && !user.emailVerified) {
            const [merchant] = await db.select({ id: merchants.id }).from(merchants).where(eq(merchants.userId, user.id));
            if (!merchant) await db.delete(authUsers).where(eq(authUsers.id, user.id));
          }
        }

        // Confirming needs the mailbox and the password. Otherwise, an owner could
        // confirm an account that a stranger opened with the owner's address.
        if (ctx.path === '/email-otp/verify-email') {
          const user = email ? await userBy(email) : null;
          const [account] = user
            ? await db
                .select({ hash: authAccounts.password })
                .from(authAccounts)
                .where(and(eq(authAccounts.userId, user.id), eq(authAccounts.providerId, 'credential')))
            : [];
          const right =
            !!user &&
            !user.emailVerified &&
            !!account?.hash &&
            typeof body.password === 'string' &&
            (await ctx.context.password.verify({ hash: account.hash, password: body.password }));
          // The same answer as a wrong code, so this is no way to test passwords.
          if (!right) throw new APIError('BAD_REQUEST', WRONG_CODE);
        }
      }),
    },
    telemetry: { enabled: false },
  });

  /**
   * Limits codes per address, the same way whether or not an account exists.
   * Counting and recording happen under one lock, so parallel requests cannot
   * slip past the limit.
   */
  async function limit(email: string, cooldown: boolean): Promise<void> {
    const addressHash = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
    const now = Date.now();
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${addressHash}, 1))`);
      const recent = await tx
        .select({ at: codeRequests.at })
        .from(codeRequests)
        .where(and(eq(codeRequests.addressHash, addressHash), gt(codeRequests.at, new Date(now - 3_600_000))))
        .orderBy(desc(codeRequests.at));
      const wait = recent[0] ? Math.ceil((recent[0].at.getTime() + RESEND_SECONDS * 1000 - now) / 1000) : 0;
      if (cooldown && wait > 0) {
        throw new APIError('TOO_MANY_REQUESTS', {
          code: 'CODE_TOO_SOON',
          message: `Wait ${wait} seconds before asking for another code.`,
        });
      }
      if (recent.length >= CODES_PER_HOUR) {
        throw new APIError('TOO_MANY_REQUESTS', {
          code: 'TOO_MANY_CODES',
          message: 'Too many codes for this address. Try again in an hour.',
        });
      }
      await tx.insert(codeRequests).values({ addressHash, at: new Date(now) });
      await tx.delete(codeRequests).where(lt(codeRequests.at, new Date(now - 86_400_000)));
    });
  }
}

export type Auth = ReturnType<typeof createAuth>;

/** Injection token. */
export const AUTH = Symbol('AUTH');
