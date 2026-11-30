import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import type { Db } from '../../src/database/database.module.js';
import * as schema from '../../src/database/schema.js';

/** A fresh, migrated database. */
export async function freshDatabase() {
  const name = `t_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client(`${process.env.TEST_PG}/postgres`);
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = `${process.env.TEST_PG}/${name}`;
  const pool = new pg.Pool({ connectionString: url, max: 20 });
  const db: Db = drizzle(pool, { schema });
  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
  });
  return { db, url, close: () => pool.end() };
}

export const MERCHANT_ADDRESS = 'GAU7UDFTHLC666BEZXAVLPM3FICJPF3AZ2O37LTQD4VTBW3EHQJYSIPD';
export const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
export const USDC_CONTRACT = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';

let sequence = 0;

export async function addMerchant(db: Db, over: Partial<typeof schema.merchants.$inferInsert> = {}) {
  const id = `user-${++sequence}`;
  await db.insert(schema.authUsers).values({ id, name: 'Shop', email: `${id}@example.test` });
  const [merchant] = await db
    .insert(schema.merchants)
    .values({ userId: id, name: 'Corner Shop', ...over })
    .returning();
  return merchant!;
}

export async function addSale(
  db: Db,
  merchantId: string,
  over: Partial<typeof schema.sales.$inferInsert> = {},
) {
  const n = ++sequence;
  const createdAt = over.createdAt ?? new Date('2026-12-01T10:00:00Z');
  const [sale] = await db
    .insert(schema.sales)
    .values({
      merchantId,
      saleCode: `CP-${String(n).padStart(6, '0')}`,
      paymentRef: BigInt(1_000_000 + n),
      checkoutToken: `token-${n}`,
      network: 'testnet',
      amountUnits: 100_000_000n,
      assetCode: 'USDC',
      assetIssuer: USDC_ISSUER,
      assetContract: USDC_CONTRACT,
      destination: MERCHANT_ADDRESS,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + 15 * 60_000),
      ...over,
    })
    .returning();
  return sale!;
}
