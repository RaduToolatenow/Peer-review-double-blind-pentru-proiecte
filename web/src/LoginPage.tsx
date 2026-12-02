import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { account, ApiError, login, User } from './api';
import { HeroFrame } from './Hero';
import { LangSwitch, useT } from './i18n';

/** DS-pr-login. After login the page in `?next=` opens, such as an assignment link. */
export function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const t = useT();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setUnconfirmed(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const next = params.get('next');
      // Only paths inside the app, never another site.
      if (next?.startsWith('/') && !next.startsWith('//')) {
        window.history.replaceState(null, '', next);
      }
      onLogin(user);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 403) {
        setUnconfirmed(failure.message);
      } else {
        setError((failure as Error).message);
      }
      setSubmitting(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      setNotice((await account.resendVerification(email)).message);
      setUnconfirmed(null);
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  return (
    <HeroFrame>
      <form className="card" onSubmit={handleSubmit} noValidate>
        <div className="card-top">
          <LangSwitch />
        </div>
        <h1>{t.login.title}</h1>
        <p className="muted">{t.login.intro}</p>
        <div className="field">
          <label htmlFor="email">{t.common.email}</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            placeholder={t.common.emailPlaceholder}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">{t.common.password}</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {unconfirmed && (
          <div className="notice" role="alert">
            <p>
              <strong>{unconfirmed}</strong>
            </p>
            <button className="secondary" type="button" onClick={() => void resend()}>
              {t.login.resend}
            </button>
          </div>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            ! {error}
          </p>
        )}
        <button className="primary" type="submit" disabled={submitting}>
          {submitting ? t.login.checking : t.common.logIn}
        </button>
        <p className="links">
          <Link to="/am-uitat-parola">{t.login.forgot}</Link> · <Link to="/inscriere">{t.login.register}</Link>
        </p>
      </form>
    </HeroFrame>
  );
}
