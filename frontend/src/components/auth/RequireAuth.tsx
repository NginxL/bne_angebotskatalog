import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Me } from '../../api/auth';
import type { Session } from '../../store/slices/authSlice';
import { useAppSelector } from '../../hooks/redux';
import { authSelector } from '../../store';
import { ErrorMessage } from '../common/ErrorMessage';
import { Forbidden } from '../common/Forbidden';
import { Page } from '../layout/Page';
import { Loading } from '../loading/Loading';
import { useAuth } from './AuthContext';
import { LoginError } from './loginFlow';

interface RequireAuthProps {
  /** Who may see the children; without it every logged-in user may. */
  allowed?: (me: Me) => boolean;
  /** A function gets the session, so forms needn't handle a missing one. */
  children: ReactNode | ((session: Session) => ReactNode);
}

/**
 * Pages behind the login. Opened logged out, it starts the login, which returns
 * to the requested path; logged in without the right, it shows a 403 page.
 *
 * A session that ends while the page is open (logout, expiry) doesn't start a new
 * login: react-router navigates in a transition, so after "Abmelden" this renders
 * once without a session before the start page replaces it.
 */
export const RequireAuth = ({ allowed, children }: RequireAuthProps) => {
  const { config, session } = useAppSelector(authSelector);
  const { login } = useAuth();
  const [loginError, setLoginError] = useState<string | null>(null);
  // StrictMode runs effects twice; a second login would overwrite the first one's state
  const started = useRef(false);
  const [openedLoggedOut] = useState(session === null);
  const needsLogin = config?.enabled === true && session === null && openedLoggedOut;

  useEffect(() => {
    if (!needsLogin || started.current) return;
    started.current = true;
    login().catch((error: unknown) =>
      setLoginError(error instanceof LoginError ? error.message : 'Die Anmeldung ist fehlgeschlagen.'),
    );
  }, [needsLogin, login]);

  if (session) {
    if (allowed && !allowed(session.user)) return <Forbidden />;
    return typeof children === 'function' ? children(session) : children;
  }
  if (!openedLoggedOut) {
    return (
      <Page title="Abgemeldet – BNE Angebotskatalog">
        <p className="mb-4">Sie sind nicht mehr angemeldet.</p>
        <button type="button" onClick={() => void login()} className="rounded-md border border-[var(--border)] px-4 py-2">
          Erneut anmelden
        </button>
      </Page>
    );
  }
  if (config && !config.enabled) {
    return <Forbidden message="Die Anmeldung ist nicht eingerichtet, deshalb kann hier nichts bearbeitet werden." />;
  }
  return (
    <Page title="Anmeldung – BNE Angebotskatalog">
      {loginError ? (
        <ErrorMessage title="Die Anmeldung ist fehlgeschlagen." message={loginError} />
      ) : (
        <Loading label="Weiterleitung zur Anmeldung" />
      )}
    </Page>
  );
};
