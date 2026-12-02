import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, Professor } from '../api';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { criteriaCount } from '../words';

/**
 * DS-pr-admin-professors: professors and a count of student accounts, never students' emails (D-014).
 * The admin adds a professor, who sets a password from the emailed link, and deletes one without
 * classes or sent rubrics (D-034).
 */
export function ProfessorsPage() {
  const t = useT();
  const state = useLoad(async () => {
    const [professors, users] = await Promise.all([api.professors(), api.users()]);
    return { professors, studentCount: users.studentCount };
  }, []);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(action: () => Promise<void>, setError: (message: string | null) => void) {
    setNotice(null);
    setAddError(null);
    setDeleteError(null);
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    void act(async () => {
      const professor = await api.addProfessor(email, fullName);
      setEmail('');
      setFullName('');
      setNotice(t.professors.added(professor.email));
      await state.reload();
    }, setAddError);
  }

  function remove(professor: Professor) {
    if (!window.confirm(t.professors.confirmDelete(professor.fullName))) return;
    void act(async () => {
      await api.deleteProfessor(professor.id);
      await state.reload();
    }, setDeleteError);
  }

  return (
    <>
      <h1>{t.professors.title}</h1>
      <Loaded state={state}>
        {({ professors, studentCount }) => (
          <>
            <p className="muted">{t.professors.intro(studentCount)}</p>
            <form onSubmit={add} noValidate>
              <fieldset>
                <legend>{t.professors.newProfessor}</legend>
                <div className="row">
                  <div className="field">
                    <label htmlFor="professor-email">{t.common.email}</label>
                    <input
                      id="professor-email"
                      type="email"
                      placeholder={t.admins.emailPlaceholder}
                      value={email}
                      maxLength={200}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="professor-name">{t.admins.fullName}</label>
                    <input
                      id="professor-name"
                      placeholder={t.professors.namePlaceholder}
                      value={fullName}
                      maxLength={100}
                      onChange={(event) => setFullName(event.target.value)}
                    />
                  </div>
                </div>
                <button className="primary inline" type="submit" disabled={busy}>
                  {t.professors.add}
                </button>
              </fieldset>
            </form>
            {addError && <ErrorText message={addError} />}
            {notice && (
              <p className="notice" role="status">
                {notice}
              </p>
            )}
            {professors.length === 0 ? (
              <p className="muted">{t.professors.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="data stack">
                  <thead>
                    <tr>
                      <th>{t.professors.professor}</th>
                      <th>{t.common.email}</th>
                      <th>{t.professors.drafts}</th>
                      <th>{t.professors.active}</th>
                      <th>{t.professors.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {professors.map((p) => (
                      <tr key={p.id}>
                        <td data-label={t.professors.professor}>
                          <Link to={`/profesori/${p.id}`}>{p.fullName}</Link>
                        </td>
                        <td data-label={t.common.email}>{p.email}</td>
                        <td data-label={t.professors.drafts}>{p.draftCount}</td>
                        <td data-label={t.professors.active}>{p.activeCount}</td>
                        <td data-label={t.professors.actions}>
                          <button
                            className="secondary"
                            type="button"
                            aria-label={t.professors.deleteName(p.fullName)}
                            disabled={busy}
                            onClick={() => remove(p)}
                          >
                            {t.common.delete}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {deleteError && <ErrorText message={deleteError} />}
            <p className="muted">{t.professors.deleteNote}</p>
          </>
        )}
      </Loaded>
    </>
  );
}

/** One professor's rubrics, read only (D-015). */
export function ProfessorRubricsPage() {
  const t = useT();
  const { id = '' } = useParams();
  const state = useLoad(async () => {
    const [professors, rubrics] = await Promise.all([api.professors(), api.professorRubrics(id)]);
    return { professor: professors.find((p) => p.id === id), rubrics };
  }, [id]);

  return (
    <>
      <p>
        <Link to="/profesori">{t.professors.backToProfessors}</Link>
      </p>
      <Loaded state={state}>
        {({ professor, rubrics }) => (
          <>
            <h1>{t.professors.rubricsOf(professor?.fullName)}</h1>
            {rubrics.length === 0 ? (
              <p className="muted">{t.professors.noRubrics}</p>
            ) : (
              <ul className="list">
                {rubrics.map((r) => (
                  <li className="item" key={r.id}>
                    <h2>
                      <Link to={`/admin/grile/${r.id}`}>{r.title}</Link>
                    </h2>
                    <p>
                      <span className="badge">{t.professors.status[r.status]}</span>{' '}
                      {criteriaCount(r.criteriaCount)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}
