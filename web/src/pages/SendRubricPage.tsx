import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ClassDetail, Rubric, Scope } from '../api';
import { fromLocalInput } from '../dates';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';
import { criteriaCount } from '../words';

/** DS-pr-send-rubric: sending a draft to a class creates the active rubric and locks it (D-013). */
export function SendRubricPage() {
  const t = useT();
  const { id = '' } = useParams();
  const state = useLoad(async () => {
    const [rubric, classes] = await Promise.all([api.rubric(id), api.classes()]);
    return { rubric, classes: await Promise.all(classes.map((c) => api.klass(c.id))) };
  }, [id]);

  return (
    <>
      <p>
        <Link to="/schite">{t.common.backToDrafts}</Link>
      </p>
      <h1>{t.send.title}</h1>
      <Loaded state={state}>{({ rubric, classes }) => <SendForm rubric={rubric} classes={classes} />}</Loaded>
    </>
  );
}

function SendForm({ rubric, classes }: { rubric: Rubric; classes: ClassDetail[] }) {
  const t = useT();
  const navigate = useNavigate();
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [title, setTitle] = useState(rubric.title);
  const [k, setK] = useState(3);
  const [dates, setDates] = useState({ submissionDeadline: '', reviewDeadline: '', disputeDeadline: '' });
  const [appliesTo, setAppliesTo] = useState<Scope>('ALL');
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (rubric.status !== 'draft') {
    return <p className="muted">{t.send.alreadySent}</p>;
  }
  if (classes.length === 0) {
    return (
      <p className="muted">
        {t.send.noClassBefore}
        <Link to="/clase">{t.send.noClassLink}</Link>
        {t.send.noClassAfter}
      </p>
    );
  }
  const klass = classes.find((c) => c.id === classId);

  async function send(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (Object.values(dates).some((value) => !value)) {
      setError(t.send.missingDeadlines);
      return;
    }
    setSending(true);
    try {
      const assignment = await api.sendRubric(rubric.id, {
        classId,
        title,
        k,
        submissionDeadline: fromLocalInput(dates.submissionDeadline),
        reviewDeadline: fromLocalInput(dates.reviewDeadline),
        disputeDeadline: fromLocalInput(dates.disputeDeadline),
        appliesTo,
        teamIds: appliesTo === 'SELECTED' ? teamIds : [],
      });
      navigate(`/grile-active/${assignment.id}`);
    } catch (failure) {
      setError((failure as Error).message);
      setSending(false);
    }
  }

  return (
    <form onSubmit={send} noValidate>
      <p>
        {t.send.rubric} <strong>{rubric.title}</strong> ({criteriaCount(rubric.criteria.length)})
      </p>
      <p className="muted">{t.send.note}</p>
      <div className="field">
        <label htmlFor="class">{t.send.klass}</label>
        <select
          id="class"
          value={classId}
          onChange={(event) => {
            setClassId(event.target.value);
            setTeamIds([]);
          }}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {t.send.classOption(c.name, c.teams.length)}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="title">{t.send.assignmentTitle}</label>
        <input id="title" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="k">{t.common.reviewsPerProject}</label>
        <input id="k" type="number" min={1} value={k} onChange={(event) => setK(Number(event.target.value))} />
      </div>
      <fieldset>
        <legend>{t.common.deadlinesLegend}</legend>
        <div className="row">
          {(['submissionDeadline', 'reviewDeadline', 'disputeDeadline'] as const).map((key) => (
            <div className="field" key={key}>
              <label htmlFor={key}>{t.common.deadline[key]}</label>
              <input
                id={key}
                type="datetime-local"
                value={dates[key]}
                onChange={(event) => setDates({ ...dates, [key]: event.target.value })}
              />
            </div>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t.common.appliesTo}</legend>
        <label className="check">
          <input type="radio" name="scope" checked={appliesTo === 'ALL'} onChange={() => setAppliesTo('ALL')} />{' '}
          {t.send.allTeams}
        </label>
        <label className="check">
          <input
            type="radio"
            name="scope"
            checked={appliesTo === 'SELECTED'}
            onChange={() => setAppliesTo('SELECTED')}
          />{' '}
          {t.send.selectedTeams}
        </label>
        {appliesTo === 'SELECTED' && (
          <div className="indent">
            {klass?.teams.length === 0 && <p className="muted">{t.common.noTeamsYet}</p>}
            {klass?.teams.map((team) => (
              <label className="check" key={team.id}>
                <input
                  type="checkbox"
                  checked={teamIds.includes(team.id)}
                  onChange={(event) =>
                    setTeamIds(event.target.checked ? [...teamIds, team.id] : teamIds.filter((t) => t !== team.id))
                  }
                />{' '}
                {team.name}
              </label>
            ))}
          </div>
        )}
        <p className="muted">{t.send.unselectedNote}</p>
      </fieldset>
      {error && <ErrorText message={error} />}
      <button className="primary inline" type="submit" disabled={sending}>
        {t.send.submit}
      </button>
    </form>
  );
}
