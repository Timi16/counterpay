import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** An expected failure with a stable code the frontend can act on. */
export class ApiError extends HttpException {
  constructor(status: HttpStatus, code: string, message: string) {
    super({ code, message }, status);
  }
  static notFound(what: string) {
    return new ApiError(HttpStatus.NOT_FOUND, 'not_found', `${what} was not found.`);
  }
  static invalid(code: string, message: string) {
    return new ApiError(HttpStatus.UNPROCESSABLE_ENTITY, code, message);
  }
  static conflict(code: string, message: string) {
    return new ApiError(HttpStatus.CONFLICT, code, message);
  }
}

/** Gives every error the same shape and hides internal details. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Http');

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const requestId = http.getRequest<Request>().id;

    if (error instanceof HttpException) {
      const body = error.getResponse() as string | { code?: string; message?: string | string[] };
      const details = typeof body === 'string' ? { message: body } : body;
      const messages = Array.isArray(details.message) ? details.message : undefined;
      response.status(error.getStatus()).json({
        error: {
          code: ('code' in details && details.code) || defaultCode(error.getStatus()),
          message: messages ? messages.join(' ') : (details.message ?? error.message),
          requestId,
        },
      });
      return;
    }
    this.logger.error(`${requestId} ${error instanceof Error ? error.stack : String(error)}`);
    response.status(500).json({
      error: { code: 'internal', message: 'Something went wrong. Try again.', requestId },
    });
  }
}

function defaultCode(status: number): string {
  return (
    {
      400: 'invalid_request',
      401: 'not_signed_in',
      404: 'not_found',
      413: 'too_large',
      429: 'too_many_requests',
    }[status] ?? 'request_failed'
  );
}
