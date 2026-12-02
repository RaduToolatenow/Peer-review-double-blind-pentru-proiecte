import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, Dispute } from '../api';
import { formatShort } from '../dates';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/**
 * DS-pr-disputes: the professor's disputes for one assignment, open ones first (D-027). Only the
 * team, the criterion and the reviewer's number, never who filed or who reviewed (D-014).
 */
export function DisputesPage() {
  const t = useT();
  const { id = '' } = useParams();
  const assignment = useLoad(() => api.assignment(id), [id]);
  const state = useLoad(() => api.disputes(id), [id]);

  return (
    <>
      <p>
        <Link className="button-link secondary" to={`/grile-active/${id}`}>
          ← {assignment.data?.title ?? t.disputes.activeRubric}
        </Link>
      </p>
      <h1>{t.disputes.title}</h1>
      <Loaded state={state}>
        {(disputes) => {
          const open = disputes.filter((d) => d.status === 'OPEN').length;
          const deadline = assignment.data ? formatShort(assignment.data.disputeDeadline) : null;
          return disputes.length === 0 ? (
            <p className="muted">{t.disputes.empty(deadline)}</p>
          ) : (
            <>
              <p className="muted">
                {assignment.data?.title}
                {t.disputes.summary(deadline, open, disputes.length)}
              </p>
              <ol className="list">
                {disputes.map((d) => (
                  <DisputeItem
                    key={d.id}
                    dispute={d}
                    onDecide={async (upheld, levelId, decision) => {
                      const decided = await api.decideDispute(id, d.id, upheld, levelId, decision);
                      state.setData(disputes.map((x) => (x.id === decided.id ? decided : x)));
                    }}
                  />
                ))}
              </ol>
            </>
          );
        }}
      </Loaded>
    </>
  );
}

const TONES: Record<Dispute['status'], string> = {
  OPEN: 'warning',
  UPHELD: 'success',
  REJECTED: '',
};

function DisputeItem({
  dispute: d,
  onDecide,
}: {
  dispute: Dispute;
  onDecide: (upheld: boolean, levelId: string | null, decision: string) => Promise<void>;
}) {
  const t = useT();
  return (
    <li className="item">
      <h2>
        {d.teamName} · {d.criterion.title} · {t.common.reviewerN(d.reviewer)}
      </h2>
      <p>
        <span className={`badge ${TONES[d.status]}`}>{t.disputes.status[d.status]}</span>{' '}
        <span className="muted">
          {d.decidedAt ? t.disputes.decidedOn(formatShort(d.decidedAt)) : t.disputes.filedOn(formatShort(d.createdAt))}
        </span>
      </p>
      <dl className="facts">
        <dt>{t.disputes.levelGiven}</dt>
        <dd>{t.common.level(d.level.score, d.level.descriptor)}</dd>
        {d.newLevel && (
          <>
            <dt>{t.disputes.newLevel}</dt>
            <dd>{t.common.level(d.newLevel.score, d.newLevel.descriptor)}</dd>
          </>
        )}
        <dt>{t.common.feedback}</dt>
        <dd>{d.feedback}</dd>
        <dt>{t.common.argument}</dt>
        <dd>{d.argument}</dd>
        {d.decision && (
          <>
            <dt>{t.common.decision}</dt>
            <dd>{d.decision}</dd>
          </>
        )}
      </dl>
      {d.status === 'OPEN' && <DecisionForm dispute={d} onDecide={onDecide} />}
    </li>
  );
}

function DecisionForm({
  dispute: d,
  onDecide,
}: {
  dispute: Dispute;
  onDecide: (upheld: boolean, levelId: string | null, decision: string) => Promise<void>;
}) {
  const t = useT();
  const [upheld, setUpheld] = useState<boolean | null>(null);
  const [levelId, setLevelId] = useState<string | null>(null);
  const [decision, setDecision] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const decisionId = `decision-${d.id}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (upheld === null) {
      setError(t.disputes.chooseOutcome);
      return;
    }
    setError(null);
    setSending(true);
    try {
      await onDecide(upheld, levelId, decision);
    } catch (failure) {
      setError((failure as Error).message);
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset>
        <legend>{t.common.decision}</legend>
        <label className="check">
          <input type="radio" name={`upheld-${d.id}`} checked={upheld === true} onChange={() => setUpheld(true)} />{' '}
          {t.disputes.uphold}
        </label>
        <div className="indent">
          {d.criterion.levels.map((level) => (
            <label className="check" key={level.id}>
              <input
                type="radio"
                name={`level-${d.id}`}
                checked={levelId === level.id}
                disabled={upheld !== true}
                onChange={() => setLevelId(level.id)}
              />{' '}
              {t.common.level(level.score, level.descriptor)}
            </label>
          ))}
        </div>
        <label className="check">
          <input type="radio" name={`upheld-${d.id}`} checked={upheld === false} onChange={() => setUpheld(false)} />{' '}
          {t.disputes.reject}
        </label>
      </fieldset>
      <div className="field">
        <label htmlFor={decisionId}>{t.disputes.reasons}</label>
        <textarea id={decisionId} value={decision} onChange={(event) => setDecision(event.target.value)} />
      </div>
      {error && <ErrorText message={error} />}
      <p className="muted">{t.disputes.final}</p>
      <button className="primary inline" type="submit" disabled={sending}>
        {sending ? t.common.sending : t.disputes.submit}
      </button>
    </form>
  );
}
