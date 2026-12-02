import { ReactNode, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { api, logout, User } from './api';
import { Brand } from './Brand';
import { LangSwitch, useT } from './i18n';

/**
 * DS-pr-menu: the professor and admin menu (D-015), and the student's, with the unread
 * notifications (D-024). NavLink marks the current page with aria-current.
 */
export function Layout({ user, onLogout }: { user: User; onLogout: () => void }) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  async function handleLogout() {
    setError(null);
    setLeaving(true);
    try {
      await logout();
      onLogout();
    } catch (failure) {
      setError((failure as Error).message);
      setLeaving(false);
    }
  }

  const staff = user.role !== 'STUDENT';
  const unread = useUnread(!staff);
  return (
    <div className="page">
      <header className="header">
        <Brand />
        {staff && (
          <nav className="nav" aria-label={t.layout.menu}>
            <NavLink to="/grile-active">{t.layout.activeRubrics}</NavLink>
            <NavLink to="/schite">{t.layout.drafts}</NavLink>
            <NavLink to="/clase">{t.layout.classes}</NavLink>
            {user.role === 'ADMIN' && <NavLink to="/profesori">{t.layout.professors}</NavLink>}
            {user.role === 'ADMIN' && <NavLink to="/administratori">{t.layout.admins}</NavLink>}
          </nav>
        )}
        {!staff && (
          <nav className="nav" aria-label={t.layout.menu}>
            <NavLink to="/" end>
              {t.layout.myAssignments}
            </NavLink>
            <NavLink to="/de-evaluat">{t.layout.toReview}</NavLink>
            <NavLink to="/rezultate">{t.layout.results}</NavLink>
            <NavLink to="/notificari">{t.layout.notifications(unread)}</NavLink>
          </nav>
        )}
        {/* D-037: the language switch before the log out button (DS-pr-menu). */}
        <span className="header-end">
          <LangSwitch />
          <button className="secondary" type="button" onClick={handleLogout} disabled={leaving}>
            {t.layout.logOut}
          </button>
        </span>
      </header>
      <main>
        {error && <ErrorText message={error} />}
        <Outlet />
      </main>
    </div>
  );
}

/** A student's unread notifications, counted again on every page change. A failure shows no count. */
function useUnread(enabled: boolean): number {
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    api
      .notifications()
      .then((data) => current && setUnread(data.unread))
      .catch(() => current && setUnread(0));
    return () => {
      current = false;
    };
  }, [enabled, pathname]);
  return unread;
}

export function ErrorText({ message }: { message: string }) {
  return (
    <p className="error" role="alert">
      ! {message}
    </p>
  );
}

export function Loading() {
  const t = useT();
  return <p role="status">{t.common.loading}</p>;
}

/** Shows loading or the error, otherwise the content once the data is there. */
export function Loaded<T>({
  state,
  children,
}: {
  state: { data: T | null; error: string | null; loading: boolean };
  children: (data: T) => ReactNode;
}) {
  if (state.error && !state.data) return <ErrorText message={state.error} />;
  if (state.loading && !state.data) return <Loading />;
  return <>{state.data !== null && children(state.data)}</>;
}
