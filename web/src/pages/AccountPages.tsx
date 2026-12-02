import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { account } from '../api';
import { CenteredFrame, HeroFrame } from '../Hero';
import { LangSwitch, useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/** Runs a form action and keeps its error and busy state. */
function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { error, busy, run };
}

/** D-037: the RO / EN switch at the top of a card on a page without an account (DS-pr-login). */
function CardTop() {
  return (
    <div className="card-top">
      <LangSwitch />
    </div>
  );
}

/** DS-pr-register, with or without an assignment link (/inscriere/:code). */
export function RegisterPage() {
  const t = useT();
  const { code } = useParams();
  const navigate = useNavigate();
  const assignment = useLoad(async () => (code ? account.joinInfo(code) : null), [code]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, busy, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await account.register(email, password, code);
      navigate('/verifica-emailul', { state: { email: email.trim().toLowerCase() } });
    });
  }

  return (
    <HeroFrame>
      <form className="card" onSubmit={submit} noValidate>
        <CardTop />
        {code && assignment.error && <ErrorText message={assignment.error} />}
        {assignment.data && (
          <p>
            <span className="badge accent">{t.common.assignmentBadge(assignment.data.assignmentTitle)}</span>
          </p>
        )}
        <h1>{t.register.title}</h1>
        <p className="muted">{code ? t.register.introWithLink : t.register.intro}</p>
        <div className="field">
          <label htmlFor="email">{t.common.universityEmail}</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            placeholder={t.common.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">{t.common.password}</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-describedby="password-hint"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordHint id="password-hint" />
        </div>
        <p className="muted">{t.register.noName}</p>
        {error && <ErrorText message={error} />}
        <button className="primary" type="submit" disabled={busy || (Boolean(code) && !assignment.data)}>
          {t.register.submit}
        </button>
        <p className="links">
          {t.register.haveAccount}{' '}
          <Link to={code ? `/autentificare?next=${encodeURIComponent(`/inscriere/${code}`)}` : '/autentificare'}>
            {t.common.logIn}
          </Link>
        </p>
      </form>
    </HeroFrame>
  );
}

/** DS-pr-check-email: shown after sign-up. */
export function CheckEmailPage() {
  const t = useT();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email ?? '';
  const [notice, setNotice] = useState<string | null>(null);
  const { error, busy, run } = useAction();

  return (
    <CenteredFrame>
      <div className="card">
        <CardTop />
        <h1>{t.checkEmail.title}</h1>
        <p>
          {t.checkEmail.sent}
          {email && (
            <>
              {' '}
              {t.checkEmail.to} <strong>{email}</strong>
            </>
          )}
          {t.checkEmail.open}
        </p>
        <p className="muted">
          {t.checkEmail.spamBefore}
          <strong>Spam</strong>
          {t.checkEmail.spamAfter}
        </p>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error && <ErrorText message={error} />}
        <div className="actions">
          {email && (
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() => void run(async () => setNotice((await account.resendVerification(email)).message))}
            >
              {t.checkEmail.resend}
            </button>
          )}
          <Link className="button-link secondary" to="/autentificare">
            {t.common.backToLogin}
          </Link>
        </div>
      </div>
    </CenteredFrame>
  );
}

/** DS-pr-verify: opens the link from the confirmation email. */
export function VerifyPage() {
  const t = useT();
  const { token = '' } = useParams();
  const [result, setResult] = useState<{ ok: boolean; message: string; assignmentTitle?: string | null } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Once only: a token works once, and React runs effects twice in development.
    if (started.current) return;
    started.current = true;
    account
      .verify(token)
      .then((r) => setResult({ ok: true, message: r.message, assignmentTitle: r.assignmentTitle }))
      .catch((failure: Error) => setResult({ ok: false, message: failure.message }));
  }, [token]);

  return (
    <CenteredFrame>
      {!result && <p role="status">{t.verify.confirming}</p>}
      {result?.ok && (
        <div className="card">
          <CardTop />
          <p>
            <span className="badge success">{t.verify.confirmed}</span>
          </p>
          <h1>{t.verify.title}</h1>
          {result.assignmentTitle && (
            <p>
              {t.verify.reviewerBefore}
              <strong>{result.assignmentTitle}</strong>
              {t.verify.reviewerAfter}
            </p>
          )}
          <p>{t.verify.canLogIn}</p>
          <Link className="button-link primary" to="/autentificare">
            {t.common.logIn}
          </Link>
        </div>
      )}
      {result && !result.ok && <NewLinkCard />}
    </CenteredFrame>
  );
}

function NewLinkCard() {
  const t = useT();
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const { error, busy, run } = useAction();

  return (
    <form
      className="card"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => setNotice((await account.resendVerification(email)).message));
      }}
    >
      <CardTop />
      <p>
        <span className="badge warning">{t.verify.expired}</span>
      </p>
      <h1>{t.verify.invalid}</h1>
      <p className="muted">{t.verify.invalidText}</p>
      <div className="field">
        <label htmlFor="resend-email">{t.common.universityEmail}</label>
        <input id="resend-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {error && <ErrorText message={error} />}
      <button className="primary" type="submit" disabled={busy}>
        {t.verify.sendNew}
      </button>
    </form>
  );
}

/** DS-pr-forgot */
export function ForgotPasswordPage() {
  const t = useT();
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const { error, busy, run } = useAction();

  return (
    <CenteredFrame>
      <form
        className="card"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => setNotice((await account.forgotPassword(email)).message));
        }}
      >
        <CardTop />
        <h1>{t.forgot.title}</h1>
        <p className="muted">{t.forgot.intro}</p>
        <div className="field">
          <label htmlFor="email">{t.common.universityEmail}</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error && <ErrorText message={error} />}
        <button className="primary" type="submit" disabled={busy}>
          {t.forgot.submit}
        </button>
        <p className="links">
          <Link to="/autentificare">{t.common.backToLogin}</Link>
        </p>
      </form>
    </CenteredFrame>
  );
}

/** DS-pr-reset: opens the link from the password reset email. */
export function ResetPasswordPage() {
  const t = useT();
  const { token = '' } = useParams();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState(false);
  const { error, busy, run } = useAction();

  if (done) {
    return (
      <CenteredFrame>
        <div className="card">
          <CardTop />
          <p>
            <span className="badge success">{t.reset.changed}</span>
          </p>
          <h1>{done}</h1>
          <Link className="button-link primary" to="/autentificare">
            {t.common.logIn}
          </Link>
        </div>
      </CenteredFrame>
    );
  }

  return (
    <CenteredFrame>
      <form
        className="card"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setMismatch(password !== repeat);
          if (password !== repeat) return;
          void run(async () => setDone((await account.resetPassword(token, password)).message));
        }}
      >
        <CardTop />
        <h1>{t.reset.title}</h1>
        <p className="muted">{t.reset.intro}</p>
        <div className="field">
          <label htmlFor="new-password">{t.reset.newPassword}</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            aria-describedby="new-password-hint"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordHint id="new-password-hint" />
        </div>
        <div className="field">
          <label htmlFor="repeat-password">{t.reset.repeat}</label>
          <input
            id="repeat-password"
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
          />
        </div>
        {mismatch && <ErrorText message={t.reset.mismatch} />}
        {error && <ErrorText message={error} />}
        <button className="primary" type="submit" disabled={busy}>
          {t.reset.submit}
        </button>
      </form>
    </CenteredFrame>
  );
}

/** A signed-in student opening an assignment link becomes a reviewer with one button. */
export function JoinAssignmentPage() {
  const t = useT();
  const { code = '' } = useParams();
  const state = useLoad(() => account.joinInfo(code), [code]);
  const [joined, setJoined] = useState<string | null>(null);
  const { error, busy, run } = useAction();

  return (
    <div className="card centered">
      <Loaded state={state}>
        {(info) => (
          <>
            <p>
              <span className="badge accent">{t.common.assignmentBadge(info.assignmentTitle)}</span>
            </p>
            <h1>{joined ? t.joinAssignment.joined : t.joinAssignment.title}</h1>
            <p className="muted">{t.joinAssignment.classLine(info.className)}</p>
            {error && <ErrorText message={error} />}
            {joined ? (
              <Link className="button-link primary" to="/">
                {t.joinAssignment.goToMyAssignments}
              </Link>
            ) : (
              <button
                className="primary"
                type="button"
                disabled={busy}
                onClick={() => void run(async () => setJoined((await account.join(code)).assignmentTitle))}
              >
                {t.joinAssignment.submit}
              </button>
            )}
          </>
        )}
      </Loaded>
    </div>
  );
}

/** D-030: the server's rule for a new password, shown before it is sent. */
function PasswordHint({ id }: { id: string }) {
  const t = useT();
  return (
    <span className="muted" id={id}>
      {t.register.passwordHint}
    </span>
  );
}
