import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, RubricSummary } from '../api';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { criteriaCount } from '../words';

/** DS-pr-rubric-drafts */
export function RubricDraftsPage() {
  const t = useT();
  const navigate = useNavigate();
  const state = useLoad(() => api.drafts(), []);
  const [confirming, setConfirming] = useState<RubricSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(action: () => Promise<void>) {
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

  return (
    <>
      <div className="toolbar">
        <h1>{t.drafts.title}</h1>
        <Link className="button-link primary inline" to="/schite/noua">
          {t.drafts.newRubric}
        </Link>
      </div>
      {error && <ErrorText message={error} />}
      {confirming && (
        <div className="item" role="alertdialog" aria-labelledby="delete-title">
          <p id="delete-title">
            <strong>{t.drafts.confirmDelete(confirming.title)}</strong>
          </p>
          <p className="muted">{t.drafts.deleteNote}</p>
          <div className="actions">
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await api.deleteRubric(confirming.id);
                  setConfirming(null);
                  await state.reload();
                })
              }
            >
              {t.drafts.deleteDraft}
            </button>
            <button className="secondary" type="button" onClick={() => setConfirming(null)} autoFocus>
              {t.common.cancel}
            </button>
          </div>
        </div>
      )}
      <Loaded state={state}>
        {(drafts) =>
          drafts.length === 0 ? (
            <p className="muted">{t.drafts.empty}</p>
          ) : (
            <ul className="list">
              {drafts.map((draft) => (
                <li className="item" key={draft.id}>
                  <h2>
                    <Link to={`/schite/${draft.id}`}>{draft.title}</Link>
                  </h2>
                  <p className="muted">
                    {criteriaCount(draft.criteriaCount)}
                    {draft.criteriaCount === 0 && t.drafts.noCriteria}
                  </p>
                  <div className="actions">
                    <Link className="button-link secondary" to={`/schite/${draft.id}`}>
                      {t.common.edit}
                    </Link>
                    {draft.criteriaCount > 0 && (
                      <Link className="button-link primary inline" to={`/schite/${draft.id}/trimite`}>
                        {t.drafts.send}
                      </Link>
                    )}
                    <button
                      className="secondary"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void act(async () => {
                          const copy = await api.copyRubric(draft.id);
                          navigate(`/schite/${copy.id}`);
                        })
                      }
                    >
                      {t.common.copy}
                    </button>
                    <button className="secondary" type="button" onClick={() => setConfirming(draft)}>
                      {t.common.delete}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}
