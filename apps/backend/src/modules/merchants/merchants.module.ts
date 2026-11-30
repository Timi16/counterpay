import { createHash, randomBytes } from 'node:crypto';
import { Body, Controller, Get, HttpCode, Inject, Injectable, Module, Patch, Post } from '@nestjs/common';
import { Keypair } from '@stellar/stellar-sdk';
import { IsBase64, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { and, eq } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import { IsStellarAccount, IsTimezone, Trimmed } from '../../common/validation.js';
import { DB, type Db } from '../../database/database.module.js';
import { addressChallenges, merchants, provenAddresses, type Merchant } from '../../database/schema.js';
import { RpcService } from '../../stellar/rpc.service.js';
import { CurrentMerchant } from '../auth/auth.module.js';

const CHALLENGE_MINUTES = 10;

export class UpdateMerchantDto {
  @IsOptional() @Trimmed() @IsString() @MinLength(1) @MaxLength(80)
  name?: string;

  @IsOptional() @Trimmed() @IsStellarAccount()
  defaultAddress?: string;

  @IsOptional() @IsTimezone()
  timezone?: string;

  @IsOptional() @IsInt() @Min(2) @Max(1440)
  defaultExpiryMinutes?: number;
}

export class ChallengeDto {
  @Trimmed() @IsStellarAccount()
  address: string;
}

export class ProveAddressDto {
  @Trimmed() @IsStellarAccount()
  address: string;

  /** SEP-53 signature of the challenge message. */
  @IsString() @IsBase64()
  signature: string;
}

@Injectable()
export class MerchantsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly rpc: RpcService,
  ) {}

  async view(merchant: Merchant) {
    const proven = await this.db
      .select({ address: provenAddresses.address })
      .from(provenAddresses)
      .where(eq(provenAddresses.merchantId, merchant.id));
    return {
      name: merchant.name,
      defaultAddress: merchant.defaultAddress,
      timezone: merchant.timezone,
      defaultExpiryMinutes: merchant.defaultExpiryMinutes,
      provenAddresses: proven.map((row) => row.address),
    };
  }

  async update(merchant: Merchant, changes: UpdateMerchantDto) {
    if (changes.defaultAddress) await this.assertCanReceive(changes.defaultAddress);
    if (Object.values(changes).every((value) => value === undefined)) return this.view(merchant);
    const [updated] = await this.db
      .update(merchants)
      .set(changes)
      .where(eq(merchants.id, merchant.id))
      .returning();
    return this.view(updated!);
  }

  /** Without a USDC trustline every payment to the account would fail. */
  async assertCanReceive(address: string): Promise<void> {
    const status = await this.rpc.receiverStatus(address);
    if (status === 'ok') return;
    const message = {
      no_account: 'This account does not exist on Stellar yet. Fund it in your wallet first.',
      no_trustline: 'This account cannot receive USDC yet. Add a USDC trustline in your wallet.',
      not_authorized: "The USDC issuer has not authorised this account to receive USDC.",
    }[status];
    throw ApiError.invalid(`receiver_${status}`, message);
  }

  async challenge(merchant: Merchant, address: string) {
    const expiresAt = new Date(Date.now() + CHALLENGE_MINUTES * 60_000);
    const message = [
      'CounterPay: prove control of this address.',
      `Address: ${address}`,
      `Merchant: ${merchant.id}`,
      `Nonce: ${randomBytes(16).toString('hex')}`,
      `Expires: ${expiresAt.toISOString()}`,
    ].join('\n');
    await this.db
      .insert(addressChallenges)
      .values({ merchantId: merchant.id, address, message, expiresAt })
      .onConflictDoUpdate({
        target: [addressChallenges.merchantId, addressChallenges.address],
        set: { message, expiresAt },
      });
    return { message, expiresAt: expiresAt.toISOString() };
  }

  async prove(merchant: Merchant, { address, signature }: ProveAddressDto) {
    // Used once, whether or not the signature is right.
    const [challenge] = await this.db
      .delete(addressChallenges)
      .where(
        and(eq(addressChallenges.merchantId, merchant.id), eq(addressChallenges.address, address)),
      )
      .returning();
    if (!challenge || challenge.expiresAt < new Date()) {
      throw ApiError.invalid('challenge_expired', 'Request a new message to sign.');
    }
    if (!verifySep53(address, challenge.message, signature)) {
      throw ApiError.invalid('bad_signature', 'The signature does not match this address.');
    }
    await this.db
      .insert(provenAddresses)
      .values({ address, merchantId: merchant.id })
      .onConflictDoNothing();
    const [owner] = await this.db
      .select()
      .from(provenAddresses)
      .where(eq(provenAddresses.address, address));
    if (owner?.merchantId !== merchant.id) {
      throw ApiError.conflict('address_taken', 'Another merchant already proved this address.');
    }
    return this.view(merchant);
  }
}

/** SEP-53: sign the hash of a fixed prefix followed by the message. */
export function sep53Hash(message: string): Buffer {
  return createHash('sha256').update(`Stellar Signed Message:\n${message}`, 'utf8').digest();
}

function verifySep53(address: string, message: string, signature: string): boolean {
  try {
    return Keypair.fromPublicKey(address).verify(
      sep53Hash(message),
      Buffer.from(signature, 'base64'),
    );
  } catch {
    return false;
  }
}

@Controller('merchant')
export class MerchantsController {
  constructor(private readonly merchants: MerchantsService) {}

  @Get()
  view(@CurrentMerchant() merchant: Merchant) {
    return this.merchants.view(merchant);
  }

  @Patch()
  update(@CurrentMerchant() merchant: Merchant, @Body() body: UpdateMerchantDto) {
    return this.merchants.update(merchant, body);
  }

  @Post('addresses/challenge') @HttpCode(200)
  challenge(@CurrentMerchant() merchant: Merchant, @Body() body: ChallengeDto) {
    return this.merchants.challenge(merchant, body.address);
  }

  @Post('addresses/prove') @HttpCode(200)
  prove(@CurrentMerchant() merchant: Merchant, @Body() body: ProveAddressDto) {
    return this.merchants.prove(merchant, body);
  }
}

@Module({
  controllers: [MerchantsController],
  providers: [MerchantsService],
  exports: [MerchantsService],
})
export class MerchantsModule {}
