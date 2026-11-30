import { Body, Controller, Get, Header, HttpCode, Inject, Injectable, Module, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { formatUnits, type Verdict } from '@counterpay/core';
import { IsIn, IsOptional } from 'class-validator';
import { and, desc, eq } from 'drizzle-orm';
import QRCode from 'qrcode';
import { ApiError } from '../../common/errors.js';
import { IsStellarAccount, Trimmed } from '../../common/validation.js';
import { ENV, NETWORK, type Env } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { merchants, payments, receipts, sales, watcherState, type Sale } from '../../database/schema.js';
import { muxedAddress, sep7Link } from '../../stellar/payment-links.js';
import { RpcService } from '../../stellar/rpc.service.js';
import { Public } from '../auth/auth.module.js';
import { assetLabel } from '../payments/payment-view.js';

const QR_OPTIONS = ['address', 'sep7', 'link'] as const;

export class QrDto {
  @IsOptional() @IsIn(QR_OPTIONS)
  option: (typeof QR_OPTIONS)[number] = 'address';
}

export class BuildPaymentDto {
  /** The customer's account. */
  @Trimmed() @IsStellarAccount()
  account: string;
}

/** What the customer should know about an attempt that did not pay the sale. */
const ATTEMPT_MESSAGES: Partial<Record<Verdict, string>> = {
  UNDERPAID: 'The amount sent was too small. Send the full amount in one payment.',
  WRONG_ASSET: "That payment was not Circle's USDC. Choose USDC and try again.",
  WRONG_RECIPIENT: 'That payment went to a different address.',
  TX_FAILED: 'That payment failed on the network. No money moved. Try again.',
  LATE: 'That payment arrived after this request expired. Contact the merchant.',
  SALE_CLOSED: 'That payment arrived after this sale was closed. Contact the merchant.',
  BEFORE_SALE: 'That payment was made before this sale was created. Contact the merchant.',
  DUPLICATE: 'This sale was already paid. Contact the merchant about the extra payment.',
  NEEDS_REVIEW: 'That payment could not be confirmed automatically. Contact the merchant.',
};

@Injectable()
export class CheckoutService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly rpc: RpcService,
  ) {}

  async view(token: string, now = new Date()) {
    const { sale, merchantName } = await this.find(token);
    const [attempts, [receipt], [watcher]] = await Promise.all([
      this.db
        .select()
        .from(payments)
        .where(eq(payments.saleId, sale.id))
        .orderBy(desc(payments.ledgerClosedAt))
        .limit(10),
      this.db.select().from(receipts).where(eq(receipts.saleId, sale.id)),
      this.db.select().from(watcherState).where(eq(watcherState.network, NETWORK)),
    ]);

    const beingChecked = attempts.some((payment) => payment.verdict === 'PENDING');
    let display: string = sale.status;
    if (sale.status === 'pending') {
      display = beingChecked ? 'verifying' : sale.expiresAt <= now ? 'checking_final' : 'waiting';
    }
    // Once the countdown ends, nothing may invite another payment.
    const payable = sale.status === 'pending' && sale.expiresAt > now && !beingChecked;

    return {
      saleCode: sale.saleCode,
      merchantName,
      amount: formatUnits(sale.amountUnits),
      asset: sale.assetCode,
      assetIssuer: sale.assetIssuer,
      network: sale.network,
      description: sale.description,
      merchantReference: sale.merchantReference,
      status: display,
      expiresAt: sale.expiresAt.toISOString(),
      serverTime: now.toISOString(),
      confirmationDelayed: !watcher || now.getTime() - watcher.updatedAt.getTime() > 60_000,
      payment: payable
        ? {
            destination: sale.destination,
            paymentReference: sale.paymentRef.toString(),
            address: muxedAddress(sale.destination, sale.paymentRef),
            sep7: this.sep7(sale, merchantName),
            instructions: [
              `Send exactly ${formatUnits(sale.amountUnits)} USDC in one payment.`,
              'Choose USDC, not XLM.',
              'Use the full address from the QR code. It identifies this sale.',
            ],
          }
        : null,
      attempts: attempts
        .filter((payment) => payment.id !== sale.settledPaymentId)
        .flatMap((payment) => {
          const message = ATTEMPT_MESSAGES[payment.verdict];
          return message
            ? [
                {
                  verdict: payment.verdict,
                  message,
                  amount: formatUnits(payment.amountUnits),
                  asset: assetLabel(payment, this.rpc.usdcContract),
                  at: payment.ledgerClosedAt.toISOString(),
                  txHash: payment.txHash,
                },
              ]
            : [];
        }),
      confirmation:
        sale.status === 'paid'
          ? {
              amountReceived: formatUnits(sale.receivedUnits!),
              surplus: formatUnits(sale.surplusUnits!),
              paidAt: sale.paidAt!.toISOString(),
              txHash: sale.settledTxHash!,
              explorerUrl: `${this.env.EXPLORER_URL}/tx/${sale.settledTxHash!}`,
              receiptUrl: receipt ? `${this.env.APP_URL}/r/${receipt.publicToken}` : null,
            }
          : null,
    };
  }

  async qr(token: string, option: QrDto['option']): Promise<string> {
    const { sale, merchantName } = await this.payable(token);
    const content =
      option === 'sep7'
        ? this.sep7(sale, merchantName)
        : option === 'link'
          ? `${this.env.APP_URL}/pay/${sale.checkoutToken}`
          : muxedAddress(sale.destination, sale.paymentRef);
    return QRCode.toString(content, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
  }

  async buildPayment(token: string, account: string) {
    const { sale } = await this.payable(token);
    const status = await this.rpc.receiverStatus(account);
    if (status === 'no_account') {
      throw ApiError.invalid('payer_no_account', 'This account does not exist on Stellar yet.');
    }
    if (status !== 'ok') {
      throw ApiError.invalid('payer_no_usdc', 'This account holds no USDC.');
    }
    return {
      transaction: await this.rpc.unsignedPayment({
        payer: account,
        destination: sale.destination,
        paymentRef: sale.paymentRef,
        amountUnits: sale.amountUnits,
        expiresAt: sale.expiresAt,
      }),
      networkPassphrase: this.env.STELLAR_NETWORK_PASSPHRASE,
    };
  }

  private sep7(sale: Sale, merchantName: string): string {
    return sep7Link({
      destination: sale.destination,
      amountUnits: sale.amountUnits,
      assetCode: sale.assetCode,
      assetIssuer: sale.assetIssuer,
      paymentRef: sale.paymentRef,
      networkPassphrase: this.env.STELLAR_NETWORK_PASSPHRASE,
      message: `${merchantName} ${sale.saleCode}`,
    });
  }

  private async payable(token: string) {
    const found = await this.find(token);
    if (found.sale.status !== 'pending' || found.sale.expiresAt <= new Date()) {
      throw ApiError.conflict('not_payable', 'This payment request is closed.');
    }
    return found;
  }

  private async find(token: string) {
    const [row] = await this.db
      .select({ sale: sales, merchantName: merchants.name })
      .from(sales)
      .innerJoin(merchants, eq(merchants.id, sales.merchantId))
      .where(and(eq(sales.checkoutToken, token), eq(sales.network, NETWORK)));
    if (!row) throw ApiError.notFound('Payment request');
    return row;
  }
}

@Public()
@Controller('checkout/:token')
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  view(@Param('token') token: string) {
    return this.checkout.view(token);
  }

  @Get('qr.svg')
  @Header('Content-Type', 'image/svg+xml')
  @Header('Cache-Control', 'no-store')
  qr(@Param('token') token: string, @Query() query: QrDto) {
    return this.checkout.qr(token, query.option);
  }

  @Post('transaction')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  build(@Param('token') token: string, @Body() body: BuildPaymentDto) {
    return this.checkout.buildPayment(token, body.account);
  }
}

@Module({ controllers: [CheckoutController], providers: [CheckoutService] })
export class CheckoutModule {}
