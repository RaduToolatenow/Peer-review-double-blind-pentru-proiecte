import { FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { api, MyAssignment, ReviewerGrade, submitProject } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { decimal } from './ActiveRubricDetailPage';
import { PHASE_TONES } from './ActiveRubricsPage';

// D-032: the server judges the type by content; here the name decides only which limit applies.
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ZIP_BYTES = 20 * 1024 * 1024;

/**
 * DS-pr-my-assignments: a student's assignments, their team's submission (D-016), their
 * reviews (D-023) and the withdrawal from reviewing (D-022).
 */
export function MyAssignmentsPage() {
  const t = useT();
  const state = useLoad(() => api.myAssignments(), []);

  return (
    <>
      <div className="toolbar">
        <h1>{t.myAssignments.title}</h1>
        <Link className="button-link secondary" to="/echipa">
          {t.myAssignments.joinTeam}
        </Link>
      </div>
      <Loaded state={state}>
        {(assignments) =>
          assignments.length === 0 ? (
            <p className="muted">{t.myAssignments.empty}</p>
          ) : (
            <ul className="list">
              {assignments.map((assignment) => (
                <li className="item" key={assignment.id}>
                  <AssignmentCard
                    assignment={assignment}
                    onSubmitted={(updated) =>
                      state.setData(assignments.map((a) => (a.id === updated.id ? updated : a)))
                    }
                    onWithdrawn={() => void state.reload()}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}

function AssignmentCard({
  assignment: a,
  onSubmitted,
  onWithdrawn,
}: {
  assignment: MyAssignment;
  onSubmitted: (assignment: MyAssignment) => void;
  onWithdrawn: () => void;
}) {
  const t = useT();
  const open = new Date(a.submissionDeadline).getTime() > Date.now();
  return (
    <>
      <h2>{a.title}</h2>
      <p>{t.myAssignments.classLine(a.className, a.teamName)}</p>
      {a.description && <p>{a.description}</p>}
      <p className="muted">{t.myAssignments.deadlines(formatShort(a.submissionDeadline), formatShort(a.reviewDeadline))}</p>
      <p>
        <span className={`badge ${PHASE_TONES[a.phase]}`}>{t.common.phase[a.phase]}</span>{' '}
        {a.teamName !== null &&
          (a.submission ? (
            <span className="badge success">{t.myAssignments.submittedOn(formatShort(a.submission.updatedAt))}</span>
          ) : (
            <span className="badge warning">{t.myAssignments.notSubmitted}</span>
          ))}{' '}
        {a.withdrawn && <span className="badge warning">{t.myAssignments.withdrawn}</span>}
      </p>
      {a.submission && (
        <dl className="facts">
          {a.submission.link && (
            <>
              <dt>{t.common.link}</dt>
              <dd>
                <a href={a.submission.link} target="_blank" rel="noreferrer noopener">
                  {a.submission.link}
                </a>
              </dd>
            </>
          )}
          {a.submission.fileUrl && a.submission.fileType && (
            <>
              <dt>{t.common.file}</dt>
              <dd>
                <a href={a.submission.fileUrl}>{t.common.downloadSubmitted(a.submission.fileType.toUpperCase())}</a>
              </dd>
            </>
          )}
        </dl>
      )}
      {a.teamName !== null &&
        (open ? (
          <SubmissionForm assignment={a} onSubmitted={onSubmitted} />
        ) : (
          <p className="muted">
            {a.submission ? t.myAssignments.closedWithSubmission : t.myAssignments.closedWithout}
          </p>
        ))}
      {a.reviews.length > 0 && <Reviews assignment={a} />}
      {a.withdrawn && <p className="muted">{t.myAssignments.noMoreReviews}</p>}
      {a.canWithdraw && <Withdrawal assignment={a} onWithdrawn={onWithdrawn} />}
    </>
  );
}

/** The reviews allocated to me, numbered, never naming a team (D-023). */
function Reviews({ assignment: a }: { assignment: MyAssignment }) {
  const t = useT();
  return (
    <section className="section" aria-label={t.myAssignments.yourReviews}>
      <h2>{t.myAssignments.yourReviews}</h2>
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
    </section>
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
        <table className="data">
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
                <td>{t.common.projectN(r.number)}</td>
                <td>{!r.sent ? t.myAssignments.unsent : r.accuracy === null ? t.myAssignments.noComparison : percent(r.accuracy)}</td>
                <td>{!r.sent ? '—' : r.rating === null ? t.common.notRated : t.common.outOf5(r.rating)}</td>
                <td>{r.grade === null ? t.myAssignments.notCounted : decimal(r.grade)}</td>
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
function Withdrawal({ assignment: a, onWithdrawn }: { assignment: MyAssignment; onWithdrawn: () => void }) {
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

function SubmissionForm({
  assignment: a,
  onSubmitted,
}: {
  assignment: MyAssignment;
  onSubmitted: (assignment: MyAssignment) => void;
}) {
  const t = useT();
  const [link, setLink] = useState(a.submission?.link ?? '');
  const [description, setDescription] = useState(a.submission?.description ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const id = (name: string) => `${name}-${a.id}`;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    setNotice(null);
    // D-032: a link, a file or both; a replacement without a new file keeps the one submitted.
    if (!link.trim() && !file && !a.submission?.fileUrl) {
      setError(t.myAssignments.linkOrFile);
      return;
    }
    if (file && file.size > (file.name.toLowerCase().endsWith('.zip') ? MAX_ZIP_BYTES : MAX_FILE_BYTES)) {
      setError(t.myAssignments.tooLarge);
      return;
    }
    setSending(true);
    try {
      onSubmitted(await submitProject(a.id, link, description, file));
      setNotice(t.myAssignments.submitted);
      setFile(null);
      form.reset();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="section" aria-label={t.myAssignments.teamSubmission} onSubmit={send} noValidate>
      <h2>{a.submission ? t.myAssignments.replace : t.myAssignments.teamSubmission}</h2>
      <p className="muted">
        {t.myAssignments.linkOrFile}
        {a.submission?.fileUrl && t.myAssignments.keepFile}
      </p>
      <div className="field">
        <label htmlFor={id('link')}>{t.myAssignments.projectLink}</label>
        <input
          id={id('link')}
          type="url"
          placeholder="https://..."
          value={link}
          maxLength={2000}
          onChange={(event) => setLink(event.target.value)}
        />
      </div>
      <p className="muted">{t.myAssignments.anonymity}</p>
      <div className="field">
        <label htmlFor={id('description')}>{t.myAssignments.descriptionOptional}</label>
        <textarea
          id={id('description')}
          value={description}
          maxLength={2000}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={id('file')}>{t.myAssignments.fileLabel}</label>
        <input
          id={id('file')}
          type="file"
          accept=".pdf,.docx,.pptx,.odt,.odp,.zip"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </div>
      <p className="muted">{t.myAssignments.authorRemoved}</p>
      {/* D-032: names written inside code cannot be removed automatically. */}
      <p className="muted">{t.myAssignments.zipNote}</p>
      {error && <ErrorText message={error} />}
      {notice && <p role="status">{notice}</p>}
      <button className="primary inline" type="submit" disabled={sending}>
        {sending ? t.myAssignments.uploading : a.submission ? t.myAssignments.replace : t.myAssignments.submit}
      </button>
    </form>
  );
}
