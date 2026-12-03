import { IconBuildingCommunity, IconLogin2, IconLogout, IconSettings, IconUser } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../hooks/redux";
import { authSelector } from "../../store";
import { settingsPath, settingsRole } from "../settings/settingsTabs";
import { useAuth } from "./AuthContext";
import { HeaderButton } from "./Styled";

const LINK =
  "inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3.5 py-1.5 text-[0.85rem] hover:border-[var(--text-h)] hover:text-[var(--text-h)]";
const ICON_LINK =
  "inline-flex items-center rounded-md border border-[var(--border)] p-1.5 hover:border-[var(--text-h)] hover:text-[var(--text-h)]";

/**
 * Login button, or the user, where to edit and a logout button; nothing if login is off.
 * An agent gets icon links to their profile and their institution's page (where they edit it and
 * its offers), everyone else "Verwaltung".
 */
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

  const role = settingsRole(session.user);
  return (
    <div className="flex items-center gap-3">
      {role?.kind === "agent" ? (
        <>
          <Link to={settingsPath("profile")} aria-label="Mein Profil" title="Mein Profil" className={ICON_LINK}>
            <IconUser size={18} stroke={1.75} aria-hidden="true" />
          </Link>
          <Link
            to={`/institutions/${role.institutionId}`}
            aria-label="Meine Institution"
            title="Meine Institution"
            className={ICON_LINK}
          >
            <IconBuildingCommunity size={18} stroke={1.75} aria-hidden="true" />
          </Link>
        </>
      ) : (
        <Link to="/settings" className={LINK}>
          <IconSettings size={16} stroke={1.75} aria-hidden="true" />
          Verwaltung
        </Link>
      )}
      <HeaderButton type="button" onClick={logout}>
        <IconLogout size={16} stroke={1.75} aria-hidden="true" />
        Abmelden
      </HeaderButton>
    </div>
  );
};
