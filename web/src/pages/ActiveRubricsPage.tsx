import { useState } from 'react';
import { Link } from 'react-router';
import { api, Phase } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/** The dot colour of each phase chip; the text always says the phase too. */
export const PHASE_TONES: Record<Phase, string> = {
  submission: 'info',
  review: 'accent',
  disputes: 'warning',
  closed: 'success',
};

/** DS-pr-active-rubrics */
export function ActiveRubricsPage() {
  const t = useT();
  const [archived, setArchived] = useState(false);
  const state = useLoad(() => api.assignments(archived), [archived]);

  return (
    <>
      <div className="toolbar">
        <h1>{t.activeRubrics.title}</h1>
        <label className="check">
          <input type="checkbox" checked={archived} onChange={(event) => setArchived(event.target.checked)} />{' '}
          {t.activeRubrics.showArchived}
        </label>
      </div>
      <Loaded state={state}>
        {(assignments) =>
          assignments.length === 0 ? (
            <>
              <p className="muted">{t.activeRubrics.empty}</p>
              <Link to="/schite">{t.activeRubrics.goToDrafts}</Link>
            </>
          ) : (
            <ul className="list">
              {assignments.map((a) => (
                <li className="item" key={a.id}>
                  <h2>
                    <Link to={`/grile-active/${a.id}`}>{a.title}</Link>
                  </h2>
                  <p>
                    {t.activeRubrics.classLine(a.className, a.k)}
                    {a.appliesTo === 'SELECTED' && t.activeRubrics.onlySelected(a.evaluatedTeamCount)}
                  </p>
                  <p className="muted">
                    {t.activeRubrics.deadlines(
                      formatShort(a.submissionDeadline),
                      formatShort(a.reviewDeadline),
                      formatShort(a.disputeDeadline),
                    )}
                  </p>
                  <p>
                    <span className={`badge ${a.rubricArchived ? '' : PHASE_TONES[a.phase]}`}>
                      {a.rubricArchived ? t.common.archived : t.common.phase[a.phase]}
                    </span>{' '}
                    <span className="badge">{t.common.reviewsSent(a.reviewsSubmitted, a.reviewsExpected)}</span>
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
