import { Controller, Get, Header, Inject, Injectable, Module, Param, Res, StreamableFile } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Response } from 'express';
import { ApiError } from '../../common/errors.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { receipts } from '../../database/schema.js';
import { Public } from '../auth/auth.module.js';
import { receiptPdf } from './receipt-pdf.js';

@Injectable()
export class ReceiptsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async find(token: string) {
    const [receipt] = await this.db.select().from(receipts).where(eq(receipts.publicToken, token));
    if (!receipt) throw ApiError.notFound('Receipt');
    return receipt;
  }

  async view(token: string) {
    const receipt = await this.find(token);
    return {
      ...receipt.snapshot,
      issuedAt: receipt.issuedAt.toISOString(),
      explorerUrl: `${this.env.EXPLORER_URL}/tx/${receipt.snapshot.txHash}`,
      shareUrl: `${this.env.APP_URL}/r/${receipt.publicToken}`,
    };
  }

  async pdf(token: string) {
    const { snapshot } = await this.find(token);
    return {
      name: `${snapshot.receiptNumber}.pdf`,
      content: await receiptPdf(snapshot, this.env.EXPLORER_URL),
    };
  }
}

@Public()
@Controller('receipts/:token')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get()
  @Header('X-Robots-Tag', 'noindex')
  view(@Param('token') token: string) {
    return this.receipts.view(token);
  }

  @Get('pdf')
  async pdf(@Param('token') token: string, @Res({ passthrough: true }) response: Response) {
    const { name, content } = await this.receipts.pdf(token);
    response.setHeader('X-Robots-Tag', 'noindex');
    return new StreamableFile(content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${name}"`,
    });
  }
}

@Module({ controllers: [ReceiptsController], providers: [ReceiptsService] })
export class ReceiptsModule {}
