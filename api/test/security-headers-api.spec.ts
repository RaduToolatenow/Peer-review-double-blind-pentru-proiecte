import type { Request, Response } from 'express';
import request from 'supertest';
import { securityHeaders } from '../src/configure-app';
import { createTestApp } from './helpers';

const CSP = "default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

describe('security headers on every response (D-043)', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it.each([
    ['/api/health', 200],
    ['/api/auth/me', 401],
  ])('%s carries the headers and does not name the server', async (path, status) => {
    const res = await http().get(path).expect(status);
    expect(res.headers['content-security-policy']).toBe(CSP);
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['strict-transport-security']).toBeUndefined();
  });

  it('adds Strict-Transport-Security only in production', () => {
    const headersSet = (isProduction: boolean) => {
      const set: Record<string, string> = {};
      const response = { setHeader: (name: string, value: string) => (set[name.toLowerCase()] = value) };
      securityHeaders(isProduction)({} as Request, response as unknown as Response, () => undefined);
      return set;
    };
    expect(headersSet(true)['strict-transport-security']).toBe('max-age=31536000');
    expect(headersSet(false)['strict-transport-security']).toBeUndefined();
  });
});
