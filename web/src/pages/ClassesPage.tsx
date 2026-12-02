import { FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/** DS-pr-classes */
export function ClassesPage() {
  const t = useT();
  const state = useLoad(() => api.classes(), []);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setAdding(true);
    try {
      await api.createClass(name);
      setName('');
      await state.reload();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      <div className="toolbar">
        <h1>{t.classes.title}</h1>
      </div>
      <form className="row" aria-label={t.classes.newClass} onSubmit={add} noValidate>
        <div className="field">
          <label htmlFor="class-name">{t.classes.name}</label>
          <input
            id="class-name"
            placeholder={t.classes.namePlaceholder}
            value={name}
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="field end">
          <button className="primary inline" type="submit" disabled={adding}>
            {t.classes.add}
          </button>
        </div>
      </form>
      {error && <ErrorText message={error} />}
      <Loaded state={state}>
        {(classes) =>
          classes.length === 0 ? (
            <p className="muted">{t.classes.empty}</p>
          ) : (
            <ul className="list">
              {classes.map((c) => (
                <li className="item" key={c.id}>
                  <h2>
                    <Link to={`/clase/${c.id}`}>{c.name}</Link>
                  </h2>
                  <p className="muted">
                    {t.classes.teams(c.teamCount)} · {t.classes.sentRubrics(c.assignmentCount)}
                  </p>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}
