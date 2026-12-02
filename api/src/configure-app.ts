import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import connectPgSimple from 'connect-pg-simple';
import session from 'express-session';
import { requireEnv } from './env';
import { I18nFilter } from './i18n/i18n.filter';
import { RateLimiter, rateLimit } from './rate-limit';

const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

/** Applies the settings shared by the real server and the tests. Returns the session store. */
export function configureApp(app: NestExpressApplication) {
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction) {
    // Requests pass Cloudflare and Render's proxies: X-Forwarded-For ends with
    // "visitor, Cloudflare, Render", so trusting exactly 3 hops makes request.ip the
    // visitor's IP, and an entry a client forges further left is never read (D-018).
    // Trusting the proxy also lets secure cookies be sent behind its HTTPS.
    app.set('trust proxy', 3);
  }

  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  // D-037: error messages in the language of Accept-Language.
  app.useGlobalFilters(new I18nFilter());

  const PgStore = connectPgSimple(session);
  const store = new PgStore({ conString: requireEnv('DATABASE_URL'), tableName: 'session' });

  app.use(
    session({
      name: 'sid',
      secret: requireEnv('SESSION_SECRET'),
      store,
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: SESSION_MAX_AGE_MS },
    }),
  );
  // D-031: after the session, so a signed-in user is counted per account, not per shared IP.
  app.use('/api', rateLimit(new RateLimiter(120, 60_000)));

  return store;
}
