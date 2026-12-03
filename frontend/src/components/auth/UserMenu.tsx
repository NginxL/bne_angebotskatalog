import { IconLogin2, IconLogout, IconSettings } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../hooks/redux";
import { authSelector } from "../../store";
import { useAuth } from "./AuthContext";
import { HeaderButton } from "./Styled";

/** Login button, or the user and a logout button; nothing if login is off. */
export const UserMenu = () => {
  const { config, session } = useAppSelector(authSelector);
  const { login, logout } = useAuth();

  if (!config?.enabled) return null;

  if (!session) {
    return (
      <HeaderButton type="button" onClick={() => void login()}>
        <IconLogin2 size={16} stroke={1.75} aria-hidden="true" />
        Anmelden
      </HeaderButton>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-sm sm:inline">
        {session.user.email ?? session.user.username}
      </span>
      <Link
        to="/verwaltung"
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3.5 py-1.5 text-[0.85rem] hover:border-[var(--text-h)] hover:text-[var(--text-h)]"
      >
        <IconSettings size={16} stroke={1.75} aria-hidden="true" />
        Verwaltung
      </Link>
      <HeaderButton type="button" onClick={logout}>
        <IconLogout size={16} stroke={1.75} aria-hidden="true" />
        Abmelden
      </HeaderButton>
    </div>
  );
};
