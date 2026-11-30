import { FormEvent, useState } from 'react';
import { api } from '../api';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/**
 * DS-pr-admin-admins: the admin accounts, and a form to invite a new admin, who sets a password
 * from the emailed link (D-035). Admins are not deleted from the app.
 */
export function AdminsPage() {
  const state = useLoad(async () => (await api.users()).staff.filter((user) => user.role === 'ADMIN'), []);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!window.confirm(`Adaugi pe ${fullName.trim() || email.trim()} ca administrator? Contul nu se poate șterge din aplicație.`)) return;
    setNotice(null);
    setError(null);
    setBusy(true);
    try {
      const admin = await api.addAdmin(email, fullName);
      setEmail('');
      setFullName('');
      setNotice(`Am trimis un email la ${admin.email}. Administratorul își alege parola din linkul primit, valabil 24 de ore.`);
      await state.reload();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Administratori</h1>
      <Loaded state={state}>
        {(admins) => (
          <>
            <p className="muted">
              Un administrator are acces la tot ce vede și adminul care îl adaugă. Conturile de administrator nu se pot
              șterge din aplicație.
            </p>
            <form onSubmit={add} noValidate>
              <fieldset>
                <legend>Administrator nou</legend>
                <div className="row">
                  <div className="field">
                    <label htmlFor="admin-email">Email</label>
                    <input
                      id="admin-email"
                      type="email"
                      placeholder="ex. nume.prenume@ulbsibiu.ro"
                      value={email}
                      maxLength={200}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="admin-name">Nume complet</label>
                    <input
                      id="admin-name"
                      placeholder="ex. Ion Ionescu"
                      value={fullName}
                      maxLength={100}
                      onChange={(event) => setFullName(event.target.value)}
                    />
                  </div>
                </div>
                <button className="primary inline" type="submit" disabled={busy}>
                  Adaugă administratorul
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
              <table className="data">
                <thead>
                  <tr>
                    <th>Administrator</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.map((admin) => (
                    <tr key={admin.id}>
                      <td>{admin.fullName}</td>
                      <td>{admin.email}</td>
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
