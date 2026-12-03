import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch } from "../../hooks/redux";
import { loggedIn } from "../../store/slices/authSlice";
import { Page } from "../layout/Page";
import { Loading } from "../loading/Loading";
import { completeLogin, LoginError } from "./loginFlow";

/** Target of Authentik's redirect: exchanges the code and logs in. */
const Callback = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [error, setError] = useState<string | null>(null);
  // StrictMode runs effects twice in dev; the code may only be exchanged once
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    completeLogin(search)
      .then(({ session, returnTo }) => {
        dispatch(loggedIn(session));
        navigate(returnTo, { replace: true });
      })
      .catch((err: unknown) => {
        setError(err instanceof LoginError ? err.message : "Die Anmeldung ist fehlgeschlagen.");
      });
  }, [dispatch, navigate, search]);

  return (
    <Page title="Anmeldung">
      {error ? (
        <div role="alert">
          <p className="text-red-700 dark:text-red-400">{error}</p>
          <Link to="/" className="mt-4 inline-block underline">
            Zur Startseite
          </Link>
        </div>
      ) : (
        <Loading label="Anmeldung läuft" />
      )}
    </Page>
  );
};

export default Callback;
