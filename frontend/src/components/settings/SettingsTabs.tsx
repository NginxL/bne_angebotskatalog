import { NavLink } from 'react-router-dom';
import { settingsPath, type SettingsTab } from './settingsTabs';

const TAB = 'inline-block border-b-2 px-4 py-2 font-medium';
const ACTIVE = `${TAB} border-[var(--accent)] text-[var(--text-h)]`;
const INACTIVE = `${TAB} border-transparent hover:border-[var(--border)] hover:text-[var(--text-h)]`;

/** The tabs of `/settings` as links, so each tab has its URL; the current one has `aria-current="page"`. */
export const SettingsTabs = ({ tabs }: { tabs: SettingsTab[] }) => (
  <nav aria-label="Bereiche der Verwaltung" className="mb-8 border-b border-[var(--border)]">
    <ul className="-mb-px flex flex-wrap gap-1">
      {tabs.map((tab) => (
        <li key={tab.id}>
          <NavLink to={settingsPath(tab.id)} className={({ isActive }) => (isActive ? ACTIVE : INACTIVE)}>
            {tab.label}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);
