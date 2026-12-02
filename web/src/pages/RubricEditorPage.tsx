import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, CriterionInput, Rubric } from '../api';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

const MAX_CRITERIA = 100;

interface Draft {
  title: string;
  criteria: CriterionInput[];
}

const newCriterion = (): CriterionInput => ({
  title: '',
  weight: 1,
  levels: [
    { score: 1, descriptor: '' },
    { score: 2, descriptor: '' },
  ],
});

function fromRubric(rubric: Rubric): Draft {
  return {
    title: rubric.title,
    criteria: rubric.criteria.map((c) => ({
      title: c.title,
      weight: c.weight,
      levels: c.levels.map((l) => ({ score: l.score, descriptor: l.descriptor })),
    })),
  };
}

/** DS-pr-rubric-editor, for a new draft (no id) or an existing one. */
export function RubricEditorPage() {
  const t = useT();
  const { id } = useParams();
  const state = useLoad(async () => (id ? fromRubric(await api.rubric(id)) : { title: '', criteria: [newCriterion()] }), [id]);
  return (
    <>
      <p>
        <Link to="/schite">{t.common.backToDrafts}</Link>
      </p>
      <Loaded state={state}>{(draft) => <Editor key={id ?? 'new'} id={id} initial={draft} />}</Loaded>
    </>
  );
}

function Editor({ id, initial }: { id?: string; initial: Draft }) {
  const t = useT();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setCriterion = (index: number, change: Partial<CriterionInput>) =>
    setDraft({ ...draft, criteria: draft.criteria.map((c, i) => (i === index ? { ...c, ...change } : c)) });

  function move(index: number, by: number) {
    const criteria = [...draft.criteria];
    [criteria[index], criteria[index + by]] = [criteria[index + by], criteria[index]];
    setDraft({ ...draft, criteria });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      if (id) {
        setDraft(fromRubric(await api.saveRubric(id, draft.title, draft.criteria)));
        setNotice(t.editor.saved);
      } else {
        const created = await api.createRubric(draft.title, draft.criteria);
        navigate(`/schite/${created.id}`, { replace: true });
      }
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <h1>{id ? t.editor.editTitle : t.editor.newTitle}</h1>
      <div className="field">
        <label htmlFor="rubric-title">{t.editor.rubricTitle}</label>
        <input
          id="rubric-title"
          value={draft.title}
          maxLength={200}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
      </div>
      <p className="muted">{t.editor.count(draft.criteria.length, MAX_CRITERIA)}</p>

      {draft.criteria.map((criterion, index) => {
        const n = index + 1;
        return (
          <fieldset key={index}>
            <legend>{t.editor.criterion(n)}</legend>
            <div className="row">
              <div className="field">
                <label htmlFor={`c${n}`}>{t.editor.name}</label>
                <input
                  id={`c${n}`}
                  value={criterion.title}
                  maxLength={200}
                  onChange={(event) => setCriterion(index, { title: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`w${n}`}>{t.editor.weight}</label>
                <input
                  id={`w${n}`}
                  type="number"
                  min={1}
                  max={100}
                  value={criterion.weight}
                  onChange={(event) => setCriterion(index, { weight: Number(event.target.value) })}
                />
              </div>
            </div>
            {criterion.levels.map((level, levelIndex) => {
              const m = levelIndex + 1;
              const setLevel = (change: Partial<typeof level>) =>
                setCriterion(index, {
                  levels: criterion.levels.map((l, i) => (i === levelIndex ? { ...l, ...change } : l)),
                });
              return (
                <div className="level" key={levelIndex}>
                  <div className="level-head">
                    <div className="field">
                      <label htmlFor={`c${n}l${m}`}>{t.editor.levelScore(m)}</label>
                      <input
                        id={`c${n}l${m}`}
                        type="number"
                        min={0}
                        max={100}
                        value={level.score}
                        onChange={(event) => setLevel({ score: Number(event.target.value) })}
                      />
                    </div>
                    <button
                      className="secondary"
                      type="button"
                      aria-label={t.editor.deleteLevelLabel(m, n)}
                      onClick={() => setCriterion(index, { levels: criterion.levels.filter((_, i) => i !== levelIndex) })}
                    >
                      {t.editor.deleteLevel}
                    </button>
                  </div>
                  <div className="field">
                    <label htmlFor={`c${n}d${m}`}>{t.common.description}</label>
                    <textarea
                      id={`c${n}d${m}`}
                      value={level.descriptor}
                      maxLength={2000}
                      onChange={(event) => setLevel({ descriptor: event.target.value })}
                    />
                  </div>
                </div>
              );
            })}
            {criterion.levels.length < 2 && (
              <p className="error" role="alert">
                ! {t.editor.tooFewLevels(criterion.levels.length)}
              </p>
            )}
            <div className="actions">
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  const top = Math.max(0, ...criterion.levels.map((l) => l.score));
                  setCriterion(index, { levels: [...criterion.levels, { score: top + 1, descriptor: '' }] });
                }}
              >
                {t.editor.addLevel}
              </button>
              {index > 0 && (
                <button className="secondary" type="button" aria-label={t.editor.moveUpLabel(n)} onClick={() => move(index, -1)}>
                  {t.editor.moveUp}
                </button>
              )}
              {index < draft.criteria.length - 1 && (
                <button className="secondary" type="button" aria-label={t.editor.moveDownLabel(n)} onClick={() => move(index, 1)}>
                  {t.editor.moveDown}
                </button>
              )}
              <button
                className="secondary"
                type="button"
                aria-label={t.editor.deleteCriterionLabel(n)}
                onClick={() => setDraft({ ...draft, criteria: draft.criteria.filter((_, i) => i !== index) })}
              >
                {t.editor.deleteCriterion}
              </button>
            </div>
          </fieldset>
        );
      })}

      {draft.criteria.length === 0 && (
        <p className="muted">{t.editor.empty}</p>
      )}
      {error && <ErrorText message={error} />}
      {notice && <p role="status">{notice}</p>}
      <div className="actions">
        <button
          className="secondary"
          type="button"
          disabled={draft.criteria.length >= MAX_CRITERIA}
          onClick={() => setDraft({ ...draft, criteria: [...draft.criteria, newCriterion()] })}
        >
          {t.editor.addCriterion}
        </button>
        <button className="primary inline" type="submit" disabled={saving}>
          {t.editor.save}
        </button>
      </div>
    </form>
  );
}
