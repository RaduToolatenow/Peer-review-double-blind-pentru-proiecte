import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, AssignmentDetail, Deadlines, exportUrl, Grades } from '../api';
import { formatShort, fromLocalInput, toLocalInput } from '../dates';
import { currentLang, useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { PHASE_TONES } from './ActiveRubricsPage';

const FIELDS: { key: keyof Deadlines }[] = [{ key: 'submissionDeadline' }, { key: 'reviewDeadline' }, { key: 'disputeDeadline' }];

/** 8,47 in Romanian, 8.47 in English: a grade or a reliability with two decimals (D-037). */
export function decimal(value: number): string {
  return value.toLocaleString(currentLang() === 'en' ? 'en-GB' : 'ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** DS-pr-active-rubric-detail */
export function ActiveRubricDetailPage() {
  const t = useT();
  const { id = '' } = useParams();
  const state = useLoad(() => api.assignment(id), [id]);
  return (
    <>
      <p>
        <Link to="/grile-active">{t.activeDetail.backToActive}</Link>
      </p>
      <Loaded state={state}>{(a) => <Detail assignment={a} onChange={state.setData} />}</Loaded>
    </>
  );
}

function Detail({ assignment: a, onChange }: { assignment: AssignmentDetail; onChange: (a: AssignmentDetail) => void }) {
  const t = useT();
  const navigate = useNavigate();
  const now = Date.now();
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ key }) => [key, toLocalInput(a[key])])) as Record<keyof Deadlines, string>,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // D-025: grades and reliability, computed by the server on every load.
  const grades = useLoad(() => api.grades(a.id), [a.id]);
  // D-027: how many disputes are still open.
  const disputes = useLoad(() => api.disputes(a.id), [a.id]);
  const graded = grades.data?.allocated ? grades.data : null;
  const gradeOf = new Map(graded?.submissions.map((s) => [s.teamId, s]) ?? []);
  // D-039: teams whose reviewers disagree come first, otherwise in the usual order.
  const disagree = new Set(graded?.disagreements ?? []);
  // D-042: the teams whose grade the professor overrode, with their computed grade.
  const overridden = new Map((graded?.overridden ?? []).map((o) => [o.teamId, o.computedGrade]));
  const teams = [...a.teams.filter((team) => disagree.has(team.id)), ...a.teams.filter((team) => !disagree.has(team.id))];
  const passed = (key: keyof Deadlines) => new Date(a[key]).getTime() <= now;
  const archivable = new Date(a.archivableFrom).getTime() <= now;

  async function act(action: () => Promise<void>) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const [weight, setWeight] = useState(String(a.reviewerWeight));

  // D-041: the weight of the reviewer grade in each student's final grade, changeable at any time.
  function saveWeight(event: FormEvent) {
    event.preventDefault();
    void act(async () => {
      onChange(await api.updateAssignment(a.id, { reviewerWeight: Number(weight) }));
      setNotice(t.activeDetail.weightSaved);
    });
  }

  function saveDeadlines(event: FormEvent) {
    event.preventDefault();
    const changes: Partial<Deadlines> = {};
    for (const { key } of FIELDS) {
      if (!passed(key) && values[key] !== toLocalInput(a[key])) {
        changes[key] = fromLocalInput(values[key]);
      }
    }
    void act(async () => {
      onChange(await api.updateAssignment(a.id, changes));
      setNotice(t.activeDetail.deadlinesSaved);
    });
  }

  return (
    <>
      <h1>{a.title}</h1>
      <p>
        <span className={`badge ${a.rubricArchived ? '' : PHASE_TONES[a.phase]}`}>
          {a.rubricArchived ? t.common.archived : t.common.phase[a.phase]}
        </span>{' '}
        <span className="badge">{t.activeDetail.locked}</span>
      </p>
      {error && <ErrorText message={error} />}
      {notice && <p role="status">{notice}</p>}
      <dl className="facts">
        <dt>{t.activeDetail.klass}</dt>
        <dd>{a.className}</dd>
        <dt>{t.common.reviewsPerProject}</dt>
        <dd>{a.k}</dd>
        <dt>{t.common.appliesTo}</dt>
        <dd>
          {a.appliesTo === 'ALL'
            ? t.activeDetail.appliesAll(a.evaluatedTeamCount)
            : t.activeDetail.appliesSelected(a.evaluatedTeamCount)}
        </dd>
        <dt>{t.activeDetail.answers}</dt>
        <dd>{t.common.reviewsSent(a.reviewsSubmitted, a.reviewsExpected)}</dd>
        <dt>{t.activeDetail.disputes}</dt>
        <dd>
          <Link to={`/grile-active/${a.id}/contestatii`}>
            {disputes.data
              ? t.common.openOf(disputes.data.filter((d) => d.status === 'OPEN').length, disputes.data.length)
              : t.activeDetail.seeDisputes}
          </Link>
        </dd>
      </dl>

      <section className="section">
        <h2>{t.activeDetail.joinLink}</h2>
        <p className="muted">{t.activeDetail.joinLinkText}</p>
        <div className="join-link">
          <input aria-label={t.activeDetail.joinLink} readOnly value={a.joinUrl} onFocus={(event) => event.target.select()} />
          <button
            className="secondary"
            type="button"
            onClick={() =>
              void navigator.clipboard
                .writeText(a.joinUrl)
                .then(() => setNotice(t.activeDetail.copied))
                .catch(() => setError(t.activeDetail.copyFailed))
            }
          >
            {t.activeDetail.copyLink}
          </button>
        </div>
      </section>

      <form className="section" onSubmit={saveDeadlines}>
        <h2>{t.common.deadlinesLegend}</h2>
        <div className="row">
          {FIELDS.map(({ key }) => (
            <div className="field" key={key}>
              <label htmlFor={key}>{t.common.deadline[key]}</label>
              <input
                id={key}
                type="datetime-local"
                value={values[key]}
                disabled={passed(key)}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              />
            </div>
          ))}
        </div>
        {FIELDS.filter(({ key }) => passed(key)).map(({ key }) => (
          <p className="muted" key={key}>
            {t.activeDetail.deadlinePassed(t.common.deadline[key])}
          </p>
        ))}
        {FIELDS.some(({ key }) => !passed(key)) && (
          <button className="primary inline" type="submit" disabled={busy}>
            {t.activeDetail.saveDeadlines}
          </button>
        )}
      </form>

      <form className="section" onSubmit={saveWeight}>
        <h2>{t.activeDetail.finalGradeTitle}</h2>
        <div className="field">
          <label htmlFor="reviewer-weight">{t.activeDetail.weightLabel}</label>
          <input
            id="reviewer-weight"
            type="number"
            min={0}
            max={50}
            step={1}
            required
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
          />
        </div>
        <p className="muted">{t.activeDetail.weightNote(a.reviewerWeight)}</p>
        <button className="primary inline" type="submit" disabled={busy}>
          {t.activeDetail.saveWeight}
        </button>
      </form>

      <section className="section">
        <h2>{t.activeDetail.teamsAndGrades}</h2>
        {graded?.provisional && (
          <p>
            <span className="badge warning">{t.activeDetail.provisional}</span>
          </p>
        )}
        {graded && (
          <p>
            <a className="button-link secondary" href={exportUrl(a.id, 'note')} download>
              {t.activeDetail.downloadGrades}
            </a>
          </p>
        )}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t.activeDetail.team}</th>
                <th>{t.activeDetail.submission}</th>
                <th>{t.activeDetail.reviewsReceived}</th>
                {graded && (
                  <>
                    <th>{t.activeDetail.grade}</th>
                    <th>{t.activeDetail.calibration}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {teams.map((team) => {
                const grade = gradeOf.get(team.id);
                return (
                  <tr key={team.id}>
                    <td>{team.name}</td>
                    <td>
                      {!team.evaluated ? (
                        t.activeDetail.notEvaluated
                      ) : team.submissionId ? (
                        // D-032: a link, a file or both.
                        <>
                          {team.link && (
                            <a href={team.link} target="_blank" rel="noreferrer noopener">
                              {t.common.link}
                            </a>
                          )}
                          {team.link && team.fileUrl && ' · '}
                          {team.fileUrl && <a href={team.fileUrl}>{t.activeDetail.downloadFile}</a>}
                        </>
                      ) : (
                        t.activeDetail.notSubmitted
                      )}
                    </td>
                    <td>
                      {team.evaluated && team.submitted ? t.activeDetail.received(team.reviewsReceived, a.k) : '—'}
                      {team.reviewsExcluded > 0 && <span className="muted"> {t.activeDetail.excludedCount(team.reviewsExcluded)}</span>}
                    </td>
                    {graded && (
                      <>
                        <td>
                          {grade ? (
                            <>
                              <Link to={`/grile-active/${a.id}/rezultate/${team.id}`}>
                                {grade.grade !== null ? decimal(grade.grade) : t.activeDetail.noGrade}
                              </Link>
                              {overridden.has(team.id) && (
                                <>
                                  {' '}
                                  <span className="badge">{t.activeDetail.professorBadge}</span>
                                  <br />
                                  <span className="muted">
                                    {t.activeDetail.computedUnder(
                                      overridden.get(team.id) == null ? t.activeDetail.noGrade : decimal(overridden.get(team.id)!),
                                    )}
                                  </span>
                                </>
                              )}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          {grade && team.submissionId ? (
                            <>
                              {disagree.has(team.id) && (
                                <>
                                  <span className="badge warning">{t.activeDetail.disagree}</span>
                                  <br />
                                </>
                              )}
                              <Link to={`/grile-active/${a.id}/calibrare/${team.submissionId}`}>
                                {grade.calibrated ? t.activeDetail.calibrated : t.activeDetail.calibrate}
                              </Link>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {a.teams.length === 0 && <p className="muted">{t.common.noTeamsYet}</p>}
        {grades.error && <ErrorText message={grades.error} />}
        {graded && <p className="muted">{t.activeDetail.disagreeNote}</p>}
        <p className="muted">
          {t.activeDetail.whoReviewed}
          {graded && t.activeDetail.calibrationNote}
        </p>
        {graded ? (
          <p className="muted">{t.activeDetail.formula}</p>
        ) : (
          grades.data && <p className="muted">{t.activeDetail.gradesLater}</p>
        )}
      </section>

      {graded && <Reviewers assignmentId={a.id} grades={graded} />}

      <section className="section">
        <h2>{t.activeDetail.rubric}</h2>
        <p>
          <Link to={`/grile/${a.rubricId}`}>{t.activeDetail.seeCriteria}</Link>
        </p>
        <div className="actions">
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const copy = await api.copyRubric(a.rubricId);
                navigate(`/schite/${copy.id}`);
              })
            }
          >
            {t.activeDetail.copyAsDraft}
          </button>
          {!a.rubricArchived && archivable && (
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await api.archiveRubric(a.rubricId);
                  onChange(await api.assignment(a.id));
                  setNotice(t.activeDetail.archived);
                })
              }
            >
              {t.activeDetail.archive}
            </button>
          )}
        </div>
        {!a.rubricArchived && !archivable && (
          <p className="muted">{t.activeDetail.archivableOn(formatShort(a.archivableFrom))}</p>
        )}
      </section>
    </>
  );
}

/** D-025: reviewers only by number, with their reliability (D-014). */
function Reviewers({ assignmentId, grades }: { assignmentId: string; grades: Grades }) {
  const t = useT();
  return (
    <section className="section">
      <h2>{t.activeDetail.reviewers}</h2>
      <p>
        <a className="button-link secondary" href={exportUrl(assignmentId, 'evaluatori')} download>
          {t.activeDetail.downloadReviewers}
        </a>
      </p>
      {grades.reviewers.length === 0 ? (
        <p className="muted">{t.activeDetail.noReviewers}</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t.common.reviewer}</th>
                <th>{t.activeDetail.reviewsSent}</th>
                <th>{t.activeDetail.reliability}</th>
                <th>{t.activeDetail.state}</th>
                <th>{t.activeDetail.reviewerGrade}</th>
              </tr>
            </thead>
            <tbody>
              {grades.reviewers.map((r) => (
                <tr key={r.number}>
                  <td>{t.common.reviewerN(r.number)}</td>
                  <td>{r.reviewsSent}</td>
                  <td>{decimal(r.reliability)}</td>
                  <td>
                    {!r.measured ? (
                      <span className="badge">{t.activeDetail.notMeasured}</span>
                    ) : r.flagged ? (
                      <span className="badge warning">{t.activeDetail.flagged}</span>
                    ) : (
                      <span className="badge success">{t.activeDetail.fine}</span>
                    )}
                  </td>
                  <td>{r.reviewerGrade === null ? '—' : decimal(r.reviewerGrade)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted">{t.activeDetail.reliabilityNote}</p>
      <p className="muted">{t.activeDetail.reviewerGradeNote}</p>
    </section>
  );
}
