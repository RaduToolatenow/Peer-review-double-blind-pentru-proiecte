import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ClassDetail, Team } from '../api';
import { useT } from '../i18n';
import { ErrorText, Loaded } from '../Layout';
import { useLoad } from '../useLoad';

/** DS-pr-class-detail: teams entered from paper, with their codes (D-012). */
export function ClassDetailPage() {
  const t = useT();
  const { id = '' } = useParams();
  const state = useLoad(() => api.klass(id), [id]);
  return (
    <>
      <p>
        <Link to="/clase">{t.common.backToClasses}</Link>
      </p>
      <Loaded state={state}>{(klass) => <Detail klass={klass} reload={state.reload} />}</Loaded>
    </>
  );
}

function Detail({ klass, reload }: { klass: ClassDetail; reload: () => Promise<void> }) {
  const t = useT();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [members, setMembers] = useState('');
  const [editing, setEditing] = useState<Team | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Team | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function addTeam(event: FormEvent) {
    event.preventDefault();
    void act(async () => {
      await api.addTeam(klass.id, name, members);
      setName('');
      setMembers('');
      await reload();
    });
  }

  return (
    <>
      <h1>{klass.name}</h1>
      <p className="muted">{t.classDetail.intro}</p>
      <form onSubmit={addTeam} noValidate>
        <fieldset>
          <legend>{t.classDetail.newTeam}</legend>
          <div className="row">
            <div className="field">
              <label htmlFor="team-name">{t.classDetail.teamName}</label>
              <input
                id="team-name"
                placeholder={t.classDetail.teamNamePlaceholder}
                value={name}
                maxLength={200}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="team-members">{t.classDetail.membersPaper}</label>
              <input
                id="team-members"
                placeholder={t.classDetail.membersPlaceholder}
                value={members}
                maxLength={1000}
                onChange={(event) => setMembers(event.target.value)}
              />
            </div>
          </div>
          <button className="primary inline" type="submit" disabled={busy}>
            {t.classDetail.addTeam}
          </button>
        </fieldset>
      </form>
      {error && <ErrorText message={error} />}

      {klass.teams.length === 0 ? (
        <p className="muted">{t.classDetail.empty}</p>
      ) : (
        <ul className="list">
          {klass.teams.map((team) =>
            editing?.id === team.id ? (
              <li className="item" key={team.id}>
                <TeamEditor
                  team={editing}
                  busy={busy}
                  onCancel={() => setEditing(null)}
                  onSave={(teamName, memberNames) =>
                    void act(async () => {
                      await api.updateTeam(team.id, teamName, memberNames);
                      setEditing(null);
                      await reload();
                    })
                  }
                />
              </li>
            ) : (
              <li className="item" key={team.id}>
                <h2>{team.name}</h2>
                {team.memberNames && <p>{team.memberNames}</p>}
                <dl className="facts">
                  <dt>{t.classDetail.code}</dt>
                  <dd className="code">{team.joinCode}</dd>
                  <dt>{t.classDetail.joined}</dt>
                  <dd>{t.classDetail.joinedCount(team.joinedCount)}</dd>
                </dl>
                {confirmDelete?.id === team.id ? (
                  <div role="alertdialog" aria-labelledby={`delete-${team.id}`}>
                    <p id={`delete-${team.id}`}>
                      <strong>{t.classDetail.confirmDelete(team.name)}</strong>
                    </p>
                    <div className="actions">
                      <button
                        className="secondary"
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void act(async () => {
                            await api.deleteTeam(team.id);
                            setConfirmDelete(null);
                            await reload();
                          })
                        }
                      >
                        {t.classDetail.deleteTeam}
                      </button>
                      <button className="secondary" type="button" autoFocus onClick={() => setConfirmDelete(null)}>
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="actions">
                    <button
                      className="secondary"
                      type="button"
                      disabled={busy}
                      aria-label={t.classDetail.newCodeLabel(team.name)}
                      onClick={() =>
                        void act(async () => {
                          await api.newTeamCode(team.id);
                          await reload();
                        })
                      }
                    >
                      {t.classDetail.newCode}
                    </button>
                    <button className="secondary" type="button" aria-label={t.classDetail.editLabel(team.name)} onClick={() => setEditing(team)}>
                      {t.common.edit}
                    </button>
                    <button className="secondary" type="button" aria-label={t.classDetail.deleteLabel(team.name)} onClick={() => setConfirmDelete(team)}>
                      {t.common.delete}
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      <p className="muted">{t.classDetail.newCodeNote}</p>

      <section className="section">
        <h2>{t.classDetail.deleteClassTitle}</h2>
        {klass.assignmentCount > 0 ? (
          <p className="muted">{t.classDetail.cannotDelete}</p>
        ) : (
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t.classDetail.confirmDeleteClass(klass.name))) {
                void act(async () => {
                  await api.deleteClass(klass.id);
                  navigate('/clase');
                });
              }
            }}
          >
            {t.classDetail.deleteClass}
          </button>
        )}
      </section>
    </>
  );
}

function TeamEditor({
  team,
  busy,
  onSave,
  onCancel,
}: {
  team: Team;
  busy: boolean;
  onSave: (name: string, memberNames: string) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(team.name);
  const [members, setMembers] = useState(team.memberNames);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(name, members);
      }}
      noValidate
    >
      <div className="row">
        <div className="field">
          <label htmlFor={`edit-name-${team.id}`}>{t.classDetail.teamName}</label>
          <input id={`edit-name-${team.id}`} value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`edit-members-${team.id}`}>{t.classDetail.members}</label>
          <input
            id={`edit-members-${team.id}`}
            value={members}
            maxLength={1000}
            onChange={(event) => setMembers(event.target.value)}
          />
        </div>
      </div>
      <div className="actions">
        <button className="primary inline" type="submit" disabled={busy}>
          {t.classDetail.saveTeam}
        </button>
        <button className="secondary" type="button" onClick={onCancel}>
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}
