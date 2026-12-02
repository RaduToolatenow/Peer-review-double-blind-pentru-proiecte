import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';

/** D-037: the server answers in Romanian or English. */
export type Lang = 'ro' | 'en';

/** English when Accept-Language starts with "en", Romanian otherwise (C-001). */
export function langOf(request: { headers: IncomingHttpHeaders }): Lang {
  const header = request.headers['accept-language'];
  return typeof header === 'string' && header.trim().toLowerCase().startsWith('en') ? 'en' : 'ro';
}

/** The request's language, for a controller that writes a message itself. */
export const Lang = createParamDecorator((_: unknown, context: ExecutionContext): Lang =>
  langOf(context.switchToHttp().getRequest()),
);
