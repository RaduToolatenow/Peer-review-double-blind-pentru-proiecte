import { useState } from 'react';
import { Link } from 'react-router';
import { api, MyReviewAssignment, ReviewerGrade } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { decimal } from './ActiveRubricDetailPage';
import { PHASE_TONES } from './ActiveRubricsPage';

/**
 * DS-pr-to-review (D-040): per assignment the student reviews in, their reviews by number (D-023),
 * the reviewer grade (D-028) and the withdrawal from reviewing (D-022); reviewer-only ones too (Q-011).
 */
export function ToReviewPage() {
  const t = useT();
  const state = useLoad(() => api.myReviews(), []);

  return (
    <>
      <h1>{t.toReview.title}</h1>
      <Loaded state={state}>
        {(assignments) =>
          assignments.length === 0 ? (
            <p className="muted">{t.toReview.empty}</p>
          ) : (
            <ul className="list">
              {assignments.map((assignment) => (
                <li className="item" key={assignment.id}>
                  <AssignmentCard assignment={assignment} onWithdrawn={() => void state.reload()} />
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}

function AssignmentCard({ assignment: a, onWithdrawn }: { assignment: MyReviewAssignment; onWithdrawn: () => void }) {
  const t = useT();
  const reviewing = !a.withdrawn && new Date(a.reviewDeadline).getTime() > Date.now();
  const unsent = a.reviews.filter((review) => review.status !== 'SUBMITTED').length;
  return (
    <>
      <h2>{a.title}</h2>
      <p className="muted">
        {t.toReview.classLine(a.className, a.teamName === null, reviewing ? formatShort(a.reviewDeadline) : null)}
      </p>
      <p>
        <span className={`badge ${PHASE_TONES[a.phase]}`}>{t.common.phase[a.phase]}</span>{' '}
        {reviewing && unsent > 0 && <span className="badge warning">{t.toReview.unsent(unsent, a.reviews.length)}</span>}
        {a.withdrawn && <span className="badge warning">{t.myAssignments.withdrawn}</span>}
      </p>
      {a.reviews.length > 0 && <Reviews assignment={a} />}
      {a.reviews.length === 0 && !a.withdrawn && a.phase === 'submission' && (
        <p className="muted">{t.toReview.comingAt(formatShort(a.submissionDeadline))}</p>
      )}
      {a.withdrawn && <p className="muted">{t.myAssignments.noMoreReviews}</p>}
      {a.canWithdraw && <Withdrawal assignment={a} onWithdrawn={onWithdrawn} />}
    </>
  );
}

/** The reviews allocated to me, numbered, never naming a team (D-023). */
function Reviews({ assignment: a }: { assignment: MyReviewAssignment }) {
  const t = useT();
  return (
    <>
      <dl className="facts">
        {a.reviews.map((review) => (
          <div key={review.id} className="contents">
            <dt>
              <Link to={`/evaluari/${review.id}`}>{t.common.projectN(review.number)}</Link>
            </dt>
            <dd>
              {review.status === 'SUBMITTED' ? (
                <span className="badge success">{t.myAssignments.sent}</span>
              ) : (
                <span className="badge warning">{t.common.notSent}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {a.phase !== 'closed' && a.phase !== 'disputes' && (
        <p className="muted">{t.myAssignments.sendBy(formatShort(a.reviewDeadline))}</p>
      )}
      {a.reviewerGrade ? (
        <ReviewerGradeView grade={a.reviewerGrade} />
      ) : (
        <p className="muted">{t.myAssignments.gradeLater(formatShort(a.disputeDeadline))}</p>
      )}
    </>
  );
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** D-028: my reviewer grade and how each of my reviews counted. */
function ReviewerGradeView({ grade: g }: { grade: ReviewerGrade }) {
  const t = useT();
  return (
    <>
      <h3>{t.myAssignments.reviewerGrade}</h3>
      {g.provisional && (
        <p>
          <span className="badge warning">{t.myAssignments.provisional}</span>
        </p>
      )}
      {g.grade === null ? (
        <p className="lead">{t.myAssignments.noGrade}</p>
      ) : (
        <p className="lead">
          {t.common.gradeBefore}
          <strong>{decimal(g.grade)}</strong>
          {t.common.gradeAfter}
        </p>
      )}
      <div className="table-wrap">
        <table className="data stack">
          <thead>
            <tr>
              <th>{t.myAssignments.review}</th>
              <th>{t.myAssignments.accuracy}</th>
              <th>{t.myAssignments.feedbackQuality}</th>
              <th>{t.myAssignments.grade}</th>
            </tr>
          </thead>
          <tbody>
            {g.reviews.map((r) => (
              <tr key={r.number}>
                <td data-label={t.myAssignments.review}>{t.common.projectN(r.number)}</td>
                <td data-label={t.myAssignments.accuracy}>{r.excluded ? t.myAssignments.excludedRow : !r.sent ? t.myAssignments.unsent : r.accuracy === null ? t.myAssignments.noComparison : percent(r.accuracy)}</td>
                <td data-label={t.myAssignments.feedbackQuality}>{!r.sent || r.excluded ? '—' : r.rating === null ? t.common.notRated : t.common.outOf5(r.rating)}</td>
                <td data-label={t.myAssignments.grade}>{r.grade === null ? t.myAssignments.notCounted : decimal(r.grade)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="points">
        {t.myAssignments.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ol>
    </>
  );
}

/** Withdrawing for good, until the review deadline; unsubmitted reviews go to colleagues (D-022). */
function Withdrawal({ assignment: a, onWithdrawn }: { assignment: MyReviewAssignment; onWithdrawn: () => void }) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function withdraw() {
    if (!window.confirm(t.myAssignments.confirmWithdraw(a.title))) return;
    setError(null);
    setBusy(true);
    try {
      await api.withdraw(a.id);
      onWithdrawn();
    } catch (failure) {
      setError((failure as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="section" aria-label={t.myAssignments.withdrawal}>
      <h2>{t.myAssignments.withdrawal}</h2>
      <p className="muted">{t.myAssignments.withdrawalText(a.teamName !== null)}</p>
      {error && <ErrorText message={error} />}
      <button className="secondary" type="button" disabled={busy} onClick={() => void withdraw()}>
        {busy ? t.common.sending : t.myAssignments.withdraw}
      </button>
    </section>
  );
}
