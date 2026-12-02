import { useNavigate, useParams } from 'react-router';
import { api } from '../api';
import { useT } from '../i18n';
import { Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { criteriaCount } from '../words';

/** A rubric, read only: a professor's sent rubric, or any rubric for the admin (D-015). */
export function RubricViewPage({ admin = false }: { admin?: boolean }) {
  const t = useT();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const state = useLoad(() => (admin ? api.adminRubric(id) : api.rubric(id)), [id, admin]);

  return (
    <>
      <p>
        <button className="secondary" type="button" onClick={() => navigate(-1)}>
          {t.common.back}
        </button>
      </p>
      <Loaded state={state}>
        {(rubric) => (
          <>
            <h1>{rubric.title}</h1>
            <p>
              <span className="badge">{t.rubricView.status[rubric.status]}</span> {criteriaCount(rubric.criteria.length)}
            </p>
            <ol className="list">
              {rubric.criteria.map((criterion) => (
                <li className="item" key={criterion.id}>
                  <h2>
                    {criterion.position}. {criterion.title}
                  </h2>
                  <p className="muted">{t.common.weight(criterion.weight)}</p>
                  <dl className="facts">
                    {criterion.levels.map((level) => (
                      <div key={level.id} className="contents">
                        <dt>{t.common.score(level.score)}</dt>
                        <dd>{level.descriptor}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
          </>
        )}
      </Loaded>
    </>
  );
}
