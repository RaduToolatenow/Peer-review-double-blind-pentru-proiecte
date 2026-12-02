import { Link, useParams } from 'react-router';
import { api } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { Loaded } from '../Layout';
import { Project, ReviewForm, SentScores } from '../ReviewForm';
import { useLoad } from '../useLoad';

/**
 * DS-pr-calibration: the professor reviews a submission they chose, once, as the reference for
 * its reviewers' reliability (D-025).
 */
export function CalibrationPage() {
  const t = useT();
  const { id = '', submissionId = '' } = useParams();
  const state = useLoad(() => api.calibration(id, submissionId), [id, submissionId]);

  return (
    <Loaded state={state}>
      {(calibration) => (
        <>
          <p>
            <Link className="button-link secondary" to={`/grile-active/${id}`}>
              ← {calibration.assignmentTitle}
            </Link>
          </p>
          <h1>{t.calibration.title(calibration.teamName)}</h1>
          <p className="muted">
            {t.calibration.subtitle(calibration.assignmentTitle, formatShort(calibration.reviewDeadline))}
          </p>
          <p>
            {calibration.status === 'SUBMITTED' ? (
              <span className="badge success">{t.common.sentOn(formatShort(calibration.submittedAt!))}</span>
            ) : (
              <span className="badge warning">{t.common.notSent}</span>
            )}
          </p>
          <Project
            submission={calibration.submission}
            note={calibration.status !== 'SUBMITTED' ? t.calibration.note : undefined}
          />
          {calibration.status === 'SUBMITTED' ? (
            <SentScores criteria={calibration.criteria} scores={calibration.scores} />
          ) : calibration.canSend ? (
            <ReviewForm
              criteria={calibration.criteria}
              noun={t.calibration.noun}
              send={async (scores) => state.setData(await api.sendCalibration(id, submissionId, scores))}
            />
          ) : (
            <p className="muted">{t.calibration.cannotSend}</p>
          )}
        </>
      )}
    </Loaded>
  );
}
