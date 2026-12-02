import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { langOf } from './lang';
import { translate } from './messages';

/**
 * D-037: writes an error's message in the request's language: one message, or the
 * ValidationPipe's list. The body keeps Nest's shape ({ statusCode, message, error }).
 */
@Catch(HttpException)
export class I18nFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const lang = langOf(http.getRequest<Request>());
    const status = exception.getStatus();
    const original = exception.getResponse();
    const body: Record<string, unknown> =
      typeof original === 'string' ? { statusCode: status, message: original } : { ...original };
    if (typeof body.message === 'string') {
      body.message = translate(body.message, lang);
    } else if (Array.isArray(body.message)) {
      body.message = body.message.map((m: unknown) => (typeof m === 'string' ? translate(m, lang) : m));
    }
    const response = http.getResponse<Response>();
    // As Nest does: a route that set another type, such as a CSV export (D-029), still answers an error as JSON.
    const type = response.getHeader('Content-Type');
    if (typeof type === 'string' && !type.startsWith('application/json')) {
      response.setHeader('Content-Type', 'application/json');
    }
    response.status(status).json(body);
  }
}
