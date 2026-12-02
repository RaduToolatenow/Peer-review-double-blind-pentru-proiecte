import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/**
 * DS-pr-admin-admins: the admin accounts, and a form to invite a new admin, who sets a password
 * from the emailed link (D-035). Admins are not deleted from the app.
 */
export function AdminsPage() {
  const t = useT();
  const state = useLoad(async () => (await api.users()).staff.filter((user) => user.role === 'ADMIN'), []);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!window.confirm(t.admins.confirmAdd(fullName.trim() || email.trim()))) return;
    setNotice(null);
    setError(null);
    setBusy(true);
    try {
      const admin = await api.addAdmin(email, fullName);
      setEmail('');
      setFullName('');
      setNotice(t.admins.added(admin.email));
      await state.reload();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>{t.admins.title}</h1>
      <Loaded state={state}>
        {(admins) => (
          <>
            <p className="muted">{t.admins.intro}</p>
            <form onSubmit={add} noValidate>
              <fieldset>
                <legend>{t.admins.newAdmin}</legend>
                <div className="row">
                  <div className="field">
                    <label htmlFor="admin-email">{t.common.email}</label>
                    <input
                      id="admin-email"
                      type="email"
                      placeholder={t.admins.emailPlaceholder}
                      value={email}
                      maxLength={200}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="admin-name">{t.admins.fullName}</label>
                    <input
                      id="admin-name"
                      placeholder={t.admins.namePlaceholder}
                      value={fullName}
                      maxLength={100}
                      onChange={(event) => setFullName(event.target.value)}
                    />
                  </div>
                </div>
                <button className="primary inline" type="submit" disabled={busy}>
                  {t.admins.add}
                </button>
              </fieldset>
            </form>
            {error && <ErrorText message={error} />}
            {notice && (
              <p className="notice" role="status">
                {notice}
              </p>
            )}
            <div className="table-wrap">
              <table className="data stack">
                <thead>
                  <tr>
                    <th>{t.admins.admin}</th>
                    <th>{t.common.email}</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.map((admin) => (
                    <tr key={admin.id}>
                      <td data-label={t.admins.admin}>{admin.fullName}</td>
                      <td data-label={t.common.email}>{admin.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
