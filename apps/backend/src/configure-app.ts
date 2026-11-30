import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toNodeHandler } from 'better-auth/node';
import helmet from 'helmet';
import { requestId } from './common/request-id.js';
import { ENV, type Env } from './config/env.js';
import { AUTH, type Auth } from './modules/auth/auth.js';

/** Shared by the real server and the tests. Create the app with `bodyParser: false`. */
export function configureApp(app: NestExpressApplication): void {
  const env = app.get<Env>(ENV);
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(requestId);
  app.use(helmet());
  // Better Auth reads the raw body, so its routes come before the body parser.
  app
    .getHttpAdapter()
    .getInstance()
    .all('/api/auth/{*any}', toNodeHandler(app.get<Auth>(AUTH)));
  app.useBodyParser('json', { limit: '32kb' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }),
  );
  app.enableShutdownHooks();

  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('CounterPay API').setVersion('1').build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config));
  }
}
