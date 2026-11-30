import { Networks } from '@stellar/stellar-sdk';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  /** Required by the API only. */
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  /** Public address of the frontend. Receipt and checkout links use it. */
  APP_URL: z.url().default('http://localhost:3000'),
  /** SMTP. The defaults are for Resend, where the password is an API key. */
  SMTP_HOST: z.string().min(1).default('smtp.resend.com'),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().default('resend'),
  SMTP_PASSWORD: z
    .string()
    .optional()
    .transform((value) => value || undefined),
  MAIL_FROM: z.string().min(3).default('CounterPay <onboarding@resend.dev>'),
  /** Number of trusted proxies in front of the API. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  // Version 1 runs on Testnet only, so mainnet cannot be configured by accident.
  STELLAR_NETWORK_PASSPHRASE: z.literal(Networks.TESTNET).default(Networks.TESTNET),
  STELLAR_RPC_URL: z.url().default('https://soroban-testnet.stellar.org'),
  HORIZON_URL: z.url().default('https://horizon-testnet.stellar.org'),
  EXPLORER_URL: z.url().default('https://stellar.expert/explorer/testnet'),
  USDC_ISSUER: z
    .string()
    .regex(/^G[A-Z2-7]{55}$/)
    .default('GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'),
});

export type Env = z.infer<typeof schema>;

/** Injection token for the validated environment. */
export const ENV = Symbol('ENV');

export const NETWORK = 'testnet';

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export function loadEnv(): Env {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file. Hosted environments set variables directly.
  }
  return parseEnv(process.env);
}
