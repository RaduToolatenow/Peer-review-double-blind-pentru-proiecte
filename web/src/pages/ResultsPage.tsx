import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, DisputeHistory, DisputeStatus, Results, TeamResults } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { counter } from '../ReviewForm';
import { useLoad } from '../useLoad';
import { decimal } from './ActiveRubricDetailPage';

const DISPUTE_TONES: Record<DisputeStatus, string> = {
  OPEN: 'warning',
  UPHELD: 'success',
  REJECTED: '',
};

type FileDispute = (reviewer: number, criterion: number, argument: string) => Promise<void>;

function percent(scaled: number): string {
  return `${Math.round(scaled * 100)}%`;
}

/** DS-pr-results-list: the student's evaluated team assignments with a submission (D-026). */
export function ResultsListPage() {
  const t = useT();
  const state = useLoad(() => api.myResults(), []);
  return (
    <>
      <h1>{t.results.title}</h1>
      <Loaded state={state}>
        {(results) =>
          results.length === 0 ? (
            <p className="muted">{t.results.empty}</p>
          ) : (
            <ol className="list">
              {results.map((r) => (
                <li className="item" key={r.assignmentId}>
                  <h2>{r.title}</h2>
                  <p className="muted">
                    {r.className} · {r.teamName}
                  </p>
                  {!r.available ? (
                    <p>
                      <span className="badge warning">{t.results.availableAfter(formatShort(r.reviewDeadline))}</span>
                    </p>
                  ) : (
                    <>
                      {r.grade !== null ? (
                        <p>
                          {t.common.gradeBefore}
                          <strong>{decimal(r.grade)}</strong>
                          {t.common.gradeAfter}
                        </p>
                      ) : (
                        <p>{t.results.noReviews}</p>
                      )}
                      <p>
                        <Link to={`/rezultate/${r.assignmentId}`}>
                          {r.grade !== null ? t.results.howGraded : t.results.details}
                        </Link>
                      </p>
                    </>
                  )}
                </li>
              ))}
            </ol>
          )
        }
      </Loaded>
    </>
  );
}

/** DS-pr-results for a team member, after the review deadline. */
export function MyResultPage() {
  const t = useT();
  const { id = '' } = useParams();
  const state = useLoad(() => api.myResult(id), [id]);
  return (
    <>
      <p>
        <Link className="button-link secondary" to="/rezultate">
          {t.results.back}
        </Link>
      </p>
      <Loaded state={state}>
        {(results) => (
          <ResultsView
            results={results}
            onDispute={async (reviewer, criterion, argument) =>
              state.setData(await api.fileDispute(id, reviewer, criterion, argument))
            }
          />
        )}
      </Loaded>
    </>
  );
}

/** DS-pr-results for the professor, from the active rubric; provisional before the review deadline. */
export function TeamResultsPage() {
  const t = useT();
  const { id = '', teamId = '' } = useParams();
  const state = useLoad(() => api.teamResults(id, teamId), [id, teamId]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function rate(number: number, rating: number) {
    setNotice('');
    setError('');
    try {
      await api.rateReview(id, teamId, number, rating);
      setNotice(t.results.ratingSaved(number));
      state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <Loaded state={state}>
      {(results) => (
        <>
          <p>
            <Link className="button-link secondary" to={`/grile-active/${id}`}>
              ← {results.title}
            </Link>
          </p>
          <ResultsView results={results} rating={{ results, onRate: rate, notice, error }} />
        </>
      )}
    </Loaded>
  );
}

/** D-028: the professor's rating of each review's feedback, with the outcome of the last save. */
interface Rating {
  results: TeamResults;
  onRate: (number: number, rating: number) => Promise<void>;
  notice: string;
  error: string;
}

/** A 1–5 select that saves on change while ratings are open, otherwise the rating as text. */
function RatingCell({ reviewer, rating }: { reviewer: TeamResults['reviewers'][number]; rating: Rating }) {
  const t = useT();
  if (!reviewer.rateable) {
    return <td className="muted">{t.results.yourCalibration}</td>;
  }
  if (!rating.results.canRate) {
    return <td>{reviewer.rating === null ? t.common.notRated : t.common.outOf5(reviewer.rating)}</td>;
  }
  return (
    <td>
      <select
        aria-label={t.results.ratingLabel(reviewer.number)}
        value={reviewer.rating ?? ''}
        onChange={(event) => void rating.onRate(reviewer.number, Number(event.target.value))}
      >
        {/* A rating can be changed, not removed (D-028). */}
        <option value="" disabled={reviewer.rating !== null}>
          {t.common.notRated}
        </option>
        {[1, 2, 3, 4, 5].map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </td>
  );
}

/**
 * Every step of the grade (D-026). Reviewers appear only as numbers (D-014). With `onDispute`
 * (a team member), each level row can be disputed once in the dispute window (D-027).
 */
function ResultsView({ results: r, onDispute, rating }: { results: Results; onDispute?: FileDispute; rating?: Rating }) {
  const t = useT();
  const totalWeight = r.criteria.reduce((sum, c) => sum + c.weight, 0);
  const [disputing, setDisputing] = useState<{ criterion: number; reviewer: number } | null>(null);
  const canDispute = onDispute !== undefined && r.canDispute;
  return (
    <>
      <h1>{r.title}</h1>
      <p className="muted">{t.results.reviewLine(r.teamName, r.provisional, formatShort(r.reviewDeadline))}</p>
      {r.provisional && (
        <p>
          <span className="badge warning">{t.results.provisional}</span>
        </p>
      )}
      {r.grade === null ? (
        <p className="lead">{t.results.noGrade(r.provisional)}</p>
      ) : (
        <>
          <p className="lead">
            {t.common.gradeBefore}
            <strong>{decimal(r.grade)}</strong>
            {t.common.gradeAfter}
          </p>
          {canDispute && <p className="muted">{t.results.canDispute(formatShort(r.disputeDeadline))}</p>}

          <section className="section">
            <h2>{t.results.howTitle}</h2>
            <ol className="points">
              {t.results.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ol>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t.common.reviewer}</th>
                    <th>{t.results.weight}</th>
                    {rating && <th>{t.results.feedbackQuality}</th>}
                  </tr>
                </thead>
                <tbody>
                  {r.reviewers.map((reviewer, index) => (
                    <tr key={reviewer.number}>
                      <td>{t.common.reviewerN(reviewer.number)}</td>
                      <td>{decimal(reviewer.weight)}</td>
                      {rating && <RatingCell reviewer={rating.results.reviewers[index]} rating={rating} />}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted">
              {t.results.formula(
                r.criteria.map((c) => `${c.weight} × ${percent(c.scaled ?? 0)}`).join(' + '),
                totalWeight,
                decimal(r.grade),
              )}
            </p>
            {rating && (
              <>
                {rating.notice && <p role="status">{rating.notice}</p>}
                {rating.error && <ErrorText message={rating.error} />}
                <p className="muted">
                  {rating.results.canRate
                    ? t.results.canRate(formatShort(r.disputeDeadline))
                    : t.results.ratingClosed}
                  {t.results.ratingNote}
                </p>
              </>
            )}
          </section>

          <ol className="list">
            {r.criteria.map((criterion) => (
              <li className="item" key={criterion.position}>
                <h2>
                  {criterion.position}. {criterion.title}
                </h2>
                <p className="muted">{t.results.criterionLine(criterion.weight, criterion.lowest, criterion.highest)}</p>
                <div className="table-wrap">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>{t.common.reviewer}</th>
                        <th>{t.results.level}</th>
                        <th>{t.common.feedback}</th>
                        <th>{t.results.dispute}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {criterion.levels.map((level) => (
                        <tr key={level.number}>
                          <td>{t.common.reviewerN(level.number)}</td>
                          <td>
                            {level.dispute?.newScore != null ? (
                              <>
                                <s>{t.common.level(level.score, level.descriptor)}</s>
                                <br />
                                {t.results.afterDispute(level.dispute.newScore, level.dispute.newDescriptor ?? '')}
                              </>
                            ) : (
                              <>{t.common.level(level.score, level.descriptor)}</>
                            )}
                          </td>
                          <td>{level.feedback}</td>
                          <td>
                            {level.dispute ? (
                              <span className={`badge ${DISPUTE_TONES[level.dispute.status]}`}>
                                {t.results.badge[level.dispute.status]}
                              </span>
                            ) : canDispute ? (
                              <button
                                className="secondary"
                                type="button"
                                aria-label={t.results.disputeLabel(level.number, criterion.title)}
                                onClick={() => setDisputing({ criterion: criterion.position, reviewer: level.number })}
                              >
                                {t.results.disputeButton}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {onDispute && disputing?.criterion === criterion.position && (
                  <DisputeForm
                    reviewer={disputing.reviewer}
                    onCancel={() => setDisputing(null)}
                    onSend={async (argument) => {
                      await onDispute(disputing.reviewer, criterion.position, argument);
                      setDisputing(null);
                    }}
                  />
                )}
                <DisputeHistoryList
                  disputes={criterion.levels.flatMap((l) => (l.dispute ? [{ reviewer: l.number, dispute: l.dispute }] : []))}
                />
                {criterion.mean !== null && criterion.scaled !== null && (
                  <p>
                    {t.results.meanBefore(decimal(criterion.mean))}
                    <strong>{percent(criterion.scaled)}</strong>
                    {t.results.meanAfter}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}

/** D-027: the argument for one level row, sent once. */
function DisputeForm({
  reviewer,
  onSend,
  onCancel,
}: {
  reviewer: number;
  onSend: (argument: string) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useT();
  const [argument, setArgument] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSending(true);
    try {
      await onSend(argument);
    } catch (failure) {
      setError((failure as Error).message);
      setSending(false);
    }
  }

  return (
    <form className="section" onSubmit={submit} noValidate>
      <h3>{t.results.disputeTitle(reviewer)}</h3>
      <div className="field">
        <label htmlFor="dispute-argument">{t.results.argumentLabel}</label>
        <textarea
          id="dispute-argument"
          value={argument}
          autoFocus
          aria-describedby="dispute-argument-count"
          onChange={(event) => setArgument(event.target.value)}
        />
      </div>
      <p className="muted" id="dispute-argument-count">
        {counter(argument)} · {t.results.final}
      </p>
      {error && <ErrorText message={error} />}
      <div className="actions">
        <button className="primary inline" type="submit" disabled={sending}>
          {sending ? t.common.sending : t.results.submitDispute}
        </button>
        <button className="secondary" type="button" onClick={onCancel} disabled={sending}>
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}

/** D-027: each dispute's argument, decision and dates; this is the dispute's history. */
function DisputeHistoryList({ disputes }: { disputes: { reviewer: number; dispute: DisputeHistory }[] }) {
  if (disputes.length === 0) {
    return null;
  }
  return (
    <dl className="facts">
      {disputes.map(({ reviewer, dispute }) => (
        <DisputeFacts key={reviewer} reviewer={reviewer} dispute={dispute} />
      ))}
    </dl>
  );
}

function DisputeFacts({ reviewer, dispute }: { reviewer: number; dispute: DisputeHistory }) {
  const t = useT();
  const outcome =
    dispute.status === 'OPEN'
      ? t.results.pending
      : t.results.decided(dispute.status === 'UPHELD', formatShort(dispute.decidedAt!));
  return (
    <>
      <dt>{t.results.dispute}</dt>
      <dd>{t.results.disputeFacts(reviewer, formatShort(dispute.createdAt), outcome)}</dd>
      <dt>{t.common.argument}</dt>
      <dd>{dispute.argument}</dd>
      {dispute.decision && (
        <>
          <dt>{t.common.decision}</dt>
          <dd>{dispute.decision}</dd>
        </>
      )}
    </>
  );
}
