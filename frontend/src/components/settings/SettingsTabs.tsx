import { IconPlus } from '@tabler/icons-react';
import { Link, NavLink, useMatch } from 'react-router-dom';
import { ACTION_LINK } from '../catalog/EditActions';
import { REDAKTION_TABS, settingsPath, type SettingsTab } from './settingsTabs';

const TAB = 'inline-block border-b-2 px-4 py-2 font-medium';
const ACTIVE = `${TAB} border-[var(--accent)] text-[var(--text-h)]`;
const INACTIVE = `${TAB} border-transparent hover:border-[var(--border)] hover:text-[var(--text-h)]`;

/**
 * The tabs of `/settings` as links, so each tab has its URL; the current one has `aria-current="page"`.
 * The institutions tab adds a link to a new institution on the right.
 */
export const SettingsTabs = ({ tabs }: { tabs: SettingsTab[] }) => {
  const onInstitutions = useMatch(settingsPath(REDAKTION_TABS[0].id)) !== null;

  return (
    <nav aria-label="Bereiche der Verwaltung" className="mb-8 flex border-b border-[var(--border)]">
      <ul className="-mb-px ml-0 mr-auto flex flex-wrap gap-1">
        {tabs.map((tab) => (
          <li key={tab.id}>
            <NavLink to={settingsPath(tab.id)} className={({ isActive }) => (isActive ? ACTIVE : INACTIVE)}>
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
      {onInstitutions && (
        <Link to="/institutions/new" className={`${ACTION_LINK} mb-2 ml-auto mr-0`}>
          <IconPlus size={16} aria-hidden="true" />
          Neue Institution
        </Link>
      )}
    </nav>
  );
};
