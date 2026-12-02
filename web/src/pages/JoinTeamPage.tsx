import { FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import { useT } from '../i18n';
import { ErrorText } from '../Layout';

/** DS-pr-join-team: a student enters the code the professor handed out (D-012). */
export function JoinTeamPage() {
  const t = useT();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<{ className: string; teamName: string } | null>(null);
  const [sending, setSending] = useState(false);

  async function join(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSending(true);
    try {
      setJoined(await api.joinTeam(code));
      setCode('');
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="card centered" onSubmit={join} noValidate>
      <h1>{t.joinTeam.title}</h1>
      <p className="muted">{t.joinTeam.intro}</p>
      {joined && (
        <p role="status">
          {t.joinTeam.joinedBefore}
          <strong>{joined.teamName}</strong>
          {t.joinTeam.joinedAfter(joined.className)}
        </p>
      )}
      <div className="field">
        <label htmlFor="code">{t.joinTeam.code}</label>
        <input
          id="code"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder={t.joinTeam.codePlaceholder}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
      </div>
      {error && <ErrorText message={error} />}
      <button className="primary" type="submit" disabled={sending}>
        {t.joinTeam.submit}
      </button>
      <p className="muted after">{t.joinTeam.privacy}</p>
      <p>
        <Link to="/">{t.common.backToMyAssignments}</Link>
      </p>
    </form>
  );
}
