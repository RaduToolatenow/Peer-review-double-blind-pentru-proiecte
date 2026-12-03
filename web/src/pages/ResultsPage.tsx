import { FormEvent, Fragment, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, DisputeHistory, DisputeStatus, GradeOverrideEntry, Results, TeamResults } from '../api';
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

  /** D-039: excludes a review from the grade; a refusal is shown in the form. */
  async function exclude(number: number, reason: string) {
    setNotice('');
    setError('');
    state.setData(await api.excludeReview(id, teamId, number, reason));
  }

  /** D-042: overrides the team's grade, or cancels the override with null; a refusal is shown in the form. */
  async function override(grade: number | string | null, reason: string) {
    setNotice('');
    setError('');
    state.setData(await api.overrideGrade(id, teamId, grade, reason));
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
          <ResultsView results={results} rating={{ results, onRate: rate, onExclude: exclude, onOverride: override, notice, error }} />
        </>
      )}
    </Loaded>
  );
}

/** D-028: the professor's rating of each review's feedback, with the outcome of the last save. */
interface Rating {
  results: TeamResults;
  onRate: (number: number, rating: number) => Promise<void>;
  /** D-039: excludes a sent peer review from the grade, with the reason. */
  onExclude: (number: number, reason: string) => Promise<void>;
  /** D-042: overrides the team's grade, or cancels the override with null. */
  onOverride: (grade: number | string | null, reason: string) => Promise<void>;
  notice: string;
  error: string;
}

/**
 * A 1–5 select that saves on change while ratings are open, otherwise the rating as text; next to
 * it the button that excludes the review (D-039). An excluded review shows only when it was excluded.
 */
function RatingCell({
  reviewer,
  rating,
  onExclude,
}: {
  reviewer: TeamResults['reviewers'][number];
  rating: Rating;
  onExclude: () => void;
}) {
  const t = useT();
  if (!reviewer.rateable) {
    return <td className="muted">{t.results.yourCalibration}</td>;
  }
  if (reviewer.excluded) {
    return (
      <td>
        <span className="badge warning">{t.results.excluded}</span>{' '}
        <span className="muted">{t.results.excludedOn(formatShort(reviewer.excluded.at))}</span>
      </td>
    );
  }
  const excludeButton = (
    <button className="secondary" type="button" aria-label={t.results.excludeLabel(reviewer.number)} onClick={onExclude}>
      {t.results.excludeButton}
    </button>
  );
  if (!rating.results.canRate) {
    return (
      <td>
        {reviewer.rating === null ? t.common.notRated : t.common.outOf5(reviewer.rating)} {excludeButton}
      </td>
    );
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
      </select>{' '}
      {excludeButton}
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
  const [excluding, setExcluding] = useState<number | null>(null);
  const canDispute = onDispute !== undefined && r.canDispute;
  const anyExcluded = r.reviewers.some((reviewer) => reviewer.excluded !== null);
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
            {rating && r.override && (
              <>
                {' '}
                <span className="badge">{t.results.professorGrade}</span>
              </>
            )}
          </p>
          {/* D-042: the team sees the professor's grade, the reason, the computed grade and the history. */}
          {!rating && r.override && (
            <div className="notice" role="status">
              <p>
                <strong>{t.results.teamOverride(decimal(r.override.grade))}</strong>
              </p>
              <p>{r.override.reason}</p>
              <p className="muted">
                {t.results.teamComputed(r.computedGrade === null ? null : decimal(r.computedGrade), formatShort(r.override.at))}
              </p>
            </div>
          )}
          {!rating && <OverrideHistory overrides={r.overrides} />}
          {r.finalGrade && (
            <div className="notice" role="status">
              <p>
                <strong>
                  {t.results.finalGrade}
                  {decimal(r.finalGrade.grade)}
                </strong>
              </p>
              <p className="muted">
                {t.results.finalGradeHow(
                  r.finalGrade.weight,
                  decimal(r.finalGrade.projectGrade),
                  r.finalGrade.reviewerGrade === null ? null : decimal(r.finalGrade.reviewerGrade),
                )}
              </p>
            </div>
          )}
          {canDispute && <p className="muted">{t.results.canDispute(formatShort(r.disputeDeadline))}</p>}
          {rating && <OverrideSection results={r} onOverride={rating.onOverride} />}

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
                      {/* D-039: an excluded review keeps its number, with the reason for the team. */}
                      <td>
                        {!reviewer.excluded ? (
                          decimal(reviewer.weight)
                        ) : rating ? (
                          '—'
                        ) : (
                          <>
                            <span className="badge warning">{t.results.excludedByProfessor}</span>
                            <br />
                            <span className="muted">{reviewer.excluded.reason}</span>
                          </>
                        )}
                      </td>
                      {rating && (
                        <RatingCell
                          reviewer={rating.results.reviewers[index]}
                          rating={rating}
                          onExclude={() => setExcluding(reviewer.number)}
                        />
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* D-042: the formula gives the computed grade, also when the professor overrode it. */}
            {r.computedGrade !== null && (
              <p className="muted">
                {t.results.formula(
                  r.criteria.map((c) => `${c.weight} × ${percent(c.scaled ?? 0)}`).join(' + '),
                  totalWeight,
                  decimal(r.computedGrade),
                )}
                {anyExcluded && t.results.excludedNote}
              </p>
            )}
            {rating && (
              <>
                {rating.notice && <p role="status">{rating.notice}</p>}
                {rating.error && <ErrorText message={rating.error} />}
                {excluding !== null && (
                  <ExclusionForm
                    reviewer={excluding}
                    onCancel={() => setExcluding(null)}
                    onSend={async (reason) => {
                      await rating.onExclude(excluding, reason);
                      setExcluding(null);
                    }}
                  />
                )}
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
                      {criterion.levels.map((level) => {
                        // D-039: an excluded review's rows are marked and cannot be disputed.
                        const excluded = r.reviewers[level.number - 1]?.excluded != null;
                        return (
                          <tr key={level.number}>
                            <td>{t.common.reviewerN(level.number)}</td>
                            <td className={excluded ? 'muted' : undefined}>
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
                            <td className={excluded ? 'muted' : undefined}>{level.feedback}</td>
                            <td>
                              {level.dispute ? (
                                <span className={`badge ${DISPUTE_TONES[level.dispute.status]}`}>
                                  {t.results.badge[level.dispute.status]}
                                </span>
                              ) : excluded ? (
                                <span className="badge warning">{t.results.excluded}</span>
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
                        );
                      })}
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

/** D-039: the professor's reason for excluding one review, sent once; it mirrors the dispute form. */
function ExclusionForm({
  reviewer,
  onSend,
  onCancel,
}: {
  reviewer: number;
  onSend: (reason: string) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useT();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSending(true);
    try {
      await onSend(reason);
    } catch (failure) {
      setError((failure as Error).message);
      setSending(false);
    }
  }

  return (
    <form className="section" onSubmit={submit} noValidate>
      <h3>{t.results.excludeTitle(reviewer)}</h3>
      <div className="field">
        <label htmlFor="exclusion-reason">{t.results.reasonLabel}</label>
        <textarea id="exclusion-reason" value={reason} autoFocus onChange={(event) => setReason(event.target.value)} />
      </div>
      <p className="muted">{t.results.excludeConsequences}</p>
      {error && <ErrorText message={error} />}
      <div className="actions">
        <button className="primary inline" type="submit" disabled={sending}>
          {sending ? t.common.sending : t.results.excludeButton}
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

/** D-042: every override and cancellation of the team's grade, oldest first; never who set it. */
function OverrideHistory({ overrides }: { overrides: GradeOverrideEntry[] }) {
  const t = useT();
  if (overrides.length === 0) {
    return null;
  }
  return (
    <dl className="facts">
      {overrides.map((o, index) => (
        <Fragment key={o.at}>
          <dt>{index === 0 ? t.results.history : ''}</dt>
          <dd>{t.results.historyEntry(formatShort(o.at), o.grade === null ? null : decimal(o.grade), o.reason)}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/**
 * D-042: the professor's grade for the team, after the review deadline: set or change it, or cancel
 * the override, each with a reason the team sees; the history under the current grade.
 */
function OverrideSection({
  results: r,
  onOverride,
}: {
  results: Results;
  onOverride: (grade: number | string | null, reason: string) => Promise<void>;
}) {
  const t = useT();
  const [grade, setGrade] = useState(r.override ? String(r.override.grade) : '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const computed = r.computedGrade === null ? null : decimal(r.computedGrade);

  async function send(value: number | string | null) {
    setError(null);
    setSending(true);
    try {
      await onOverride(value, reason);
      setReason('');
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const number = Number(grade.replace(',', '.'));
    // An empty or unreadable field is sent as typed, so the server explains it; never as a cancellation.
    void send(grade.trim() !== '' && Number.isFinite(number) ? number : grade);
  }

  return (
    <section className="section">
      <h2>{t.results.professorGrade}</h2>
      {r.provisional ? (
        <p className="muted">{t.results.overrideAfter(formatShort(r.reviewDeadline))}</p>
      ) : (
        <>
          {r.override ? (
            <p>
              {t.results.yourGrade}
              <strong>{decimal(r.override.grade)}</strong>
              {t.results.computedAfter(computed)}
            </p>
          ) : (
            <p>{t.results.notOverridden(computed)}</p>
          )}
          <OverrideHistory overrides={r.overrides} />
          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="override-grade">{t.results.overrideGradeLabel}</label>
              <input
                id="override-grade"
                type="number"
                min="1"
                max="10"
                step="0.01"
                inputMode="decimal"
                value={grade}
                onChange={(event) => setGrade(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="override-reason">{t.results.overrideReasonLabel}</label>
              <textarea
                id="override-reason"
                value={reason}
                aria-describedby="override-reason-count"
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
            <p className="muted" id="override-reason-count">
              {counter(reason)} · {t.results.overrideNote}
            </p>
            {error && <ErrorText message={error} />}
            <div className="actions">
              <button className="primary inline" type="submit" disabled={sending}>
                {sending ? t.common.sending : t.results.overrideButton}
              </button>
              {r.override && (
                <button className="secondary" type="button" disabled={sending} onClick={() => void send(null)}>
                  {t.results.cancelOverride}
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </section>
  );
}
