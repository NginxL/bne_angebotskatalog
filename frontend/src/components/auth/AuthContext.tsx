import { createContext, useCallback, useContext, useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getAuthConfig } from "../../api/auth";
import { useAppDispatch, useAppSelector } from "../../hooks/redux";
import { authSelector } from "../../store";
import { loggedOut, setConfig } from "../../store/slices/authSlice";
import { browser, startLogin } from "./loginFlow";

// setTimeout overflows above this (~24.8 days)
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const DISABLED = { enabled: false, authorize_url: null, client_id: null, redirect_uri: null };

interface AuthContextType {
  login: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { config, session } = useAppSelector(authSelector);

  useEffect(() => {
    getAuthConfig()
      .then((loaded) => dispatch(setConfig(loaded)))
      .catch(() => dispatch(setConfig(DISABLED)));
  }, [dispatch]);

  // Log out when the access token expires; there is no refresh
  useEffect(() => {
    if (!session) return;
    const remaining = session.expiresAt - Date.now();
    if (remaining <= 0) {
      dispatch(loggedOut());
      return;
    }
    const timer = setTimeout(() => {
      if (Date.now() >= session.expiresAt) dispatch(loggedOut());
    }, Math.min(remaining, MAX_TIMEOUT_MS));
    return () => clearTimeout(timer);
  }, [session, dispatch]);

  const login = useCallback(async () => {
    if (!config) return;
    browser.assign(await startLogin(config, location.pathname));
  }, [config, location.pathname]);

  const logout = useCallback(() => {
    dispatch(loggedOut());
    navigate("/");
  }, [dispatch, navigate]);

  return <AuthContext.Provider value={{ login, logout }}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
