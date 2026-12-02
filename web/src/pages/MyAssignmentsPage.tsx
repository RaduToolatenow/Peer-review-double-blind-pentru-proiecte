import { FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { api, MyAssignment, NameMatch, submitProject } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { PHASE_TONES } from './ActiveRubricsPage';

// D-032: the server judges the type by content; here the name decides only which limit applies.
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ZIP_BYTES = 20 * 1024 * 1024;

/**
 * DS-pr-my-assignments: the assignments where the student's team is evaluated, with the team's
 * submission (D-016) and its name warning (D-038). The reviews are on "De evaluat" (D-040).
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
}: {
  assignment: MyAssignment;
  onSubmitted: (assignment: MyAssignment) => void;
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
        {a.submission ? (
          <span className="badge success">{t.myAssignments.submittedOn(formatShort(a.submission.updatedAt))}</span>
        ) : (
          <span className="badge warning">{t.myAssignments.notSubmitted}</span>
        )}
      </p>
      {a.submission?.nameWarning && <NameWarning matches={a.submission.nameWarning} />}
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
      {open ? (
        <SubmissionForm assignment={a} onSubmitted={onSubmitted} />
      ) : (
        <p className="muted">{a.submission ? t.myAssignments.closedWithSubmission : t.myAssignments.closedWithout}</p>
      )}
      {a.hasReviews && (
        <p className="muted">
          {t.myAssignments.toReviewBefore}
          <Link to="/de-evaluat">{t.layout.toReview}</Link>
          {t.myAssignments.toReviewAfter}
        </p>
      )}
    </>
  );
}

/** D-038: a team member's surname found in the submitted file, and where; until a new file replaces it. */
function NameWarning({ matches }: { matches: NameMatch[] }) {
  const t = useT();
  const names = [...new Set(matches.map((m) => m.surname))];
  const places = [
    ...new Set(matches.map((m) => (m.page !== undefined ? t.myAssignments.onPage(m.page) : m.file !== undefined ? t.myAssignments.inFile(m.file) : t.myAssignments.inDocument))),
  ];
  return (
    <div className="notice" role="status">
      <p>
        <strong>{t.myAssignments.nameFound}</strong> {t.myAssignments.namePlaces(names, places)}
      </p>
      <p className="muted">{t.myAssignments.nameFoundText}</p>
    </div>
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
      {/* D-038: what cleaning does and does not do, said exactly. */}
      <p className="muted">{t.myAssignments.authorRemoved}</p>
      {error && <ErrorText message={error} />}
      {notice && <p role="status">{notice}</p>}
      <button className="primary inline" type="submit" disabled={sending}>
        {sending ? t.myAssignments.uploading : a.submission ? t.myAssignments.replace : t.myAssignments.submit}
      </button>
    </form>
  );
}
