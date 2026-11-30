import {
  createParamDecorator,
  Global,
  HttpStatus,
  Inject,
  Injectable,
  Module,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';
import { eq } from 'drizzle-orm';
import type { Request } from 'express';
import { ApiError } from '../../common/errors.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, type Db } from '../../database/database.module.js';
import { merchants, type Merchant } from '../../database/schema.js';
import { createMailer, MAILER, type Mailer } from '../../mail/mailer.js';
import { AUTH, createAuth, type Auth } from './auth.js';

const PUBLIC = 'public-route';

/** Marks a route that needs no login. Every other route requires one. */
export const Public = () => SetMetadata(PUBLIC, true);

type MerchantRequest = Request & { merchant?: Merchant };

/** The signed-in merchant. */
export const CurrentMerchant = createParamDecorator((_: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<MerchantRequest>().merchant!;
});

@Injectable()
export class MerchantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DB) private readonly db: Db,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride(PUBLIC, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<MerchantRequest>();
    const session = await this.auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    if (!session) throw new UnauthorizedException('Sign in to continue.');
    // Covers sessions from before verification was required.
    if (!session.user.emailVerified) {
      throw new ApiError(HttpStatus.FORBIDDEN, 'email_not_verified', 'Confirm your email to continue.');
    }
    request.merchant = await this.merchantFor(session.user);
    return true;
  }

  /** A merchant profile is created the first time its user makes a request. */
  private async merchantFor(user: { id: string; name: string }): Promise<Merchant> {
    const find = () => this.db.select().from(merchants).where(eq(merchants.userId, user.id));
    const [existing] = await find();
    if (existing) return existing;
    await this.db
      .insert(merchants)
      .values({ userId: user.id, name: user.name })
      .onConflictDoNothing({ target: merchants.userId });
    return (await find())[0]!;
  }
}

@Global()
@Module({
  providers: [
    { provide: MAILER, inject: [ENV], useFactory: createMailer },
    {
      provide: AUTH,
      inject: [DB, ENV, MAILER],
      useFactory: (db: Db, env: Env, mailer: Mailer) => createAuth(db, env, mailer),
    },
    { provide: APP_GUARD, useClass: MerchantGuard },
  ],
  exports: [AUTH],
})
export class AuthModule {}
