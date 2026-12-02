import { Link, useParams } from 'react-router';
import { api, ApiError } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { Loaded } from '../Layout';
import { Project, ReviewForm, SentScores } from '../ReviewForm';
import { useLoad } from '../useLoad';

/**
 * DS-pr-review: a reviewer answers the rubric for one allocated submission, once (D-023).
 * The page shows the submission and the rubric, never the team (D-014).
 */
export function ReviewPage() {
  const t = useT();
  const { id = '' } = useParams();
  const state = useLoad(() => api.review(id), [id]);

  return (
    <>
      <p>
        <Link className="button-link secondary" to="/de-evaluat">
          {t.common.backToReview}
        </Link>
      </p>
      <Loaded state={state}>
        {(review) => (
          <>
            <h1>{t.review.title(review.number)}</h1>
            <p className="muted">{t.review.subtitle(review.assignmentTitle, formatShort(review.reviewDeadline))}</p>
            <p>
              {review.status === 'SUBMITTED' ? (
                <span className="badge success">{t.common.sentOn(formatShort(review.submittedAt!))}</span>
              ) : (
                <span className="badge warning">{t.common.notSent}</span>
              )}
            </p>
            <Project
              submission={review.submission}
              note={review.status !== 'SUBMITTED' ? t.review.note : undefined}
            />
            {review.status === 'SUBMITTED' ? (
              <SentScores criteria={review.criteria} scores={review.scores} />
            ) : review.canSend ? (
              <ReviewForm
                criteria={review.criteria}
                noun={t.review.noun}
                send={async (scores) => {
                  try {
                    state.setData(await api.sendReview(review.id, scores));
                  } catch (failure) {
                    throw failure instanceof ApiError && failure.status === 404
                      ? new Error(t.review.moved)
                      : failure;
                  }
                }}
              />
            ) : (
              <p className="muted">{t.review.closed}</p>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}
