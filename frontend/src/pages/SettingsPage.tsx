import { Navigate, useParams } from 'react-router-dom';
import { RequireAuth } from '../components/auth/RequireAuth';
import { AgentFormLoader } from '../components/form/AgentFormLoader';
import { Page } from '../components/layout/Page';
import { AgentsTab } from '../components/settings/AgentsTab';
import { InstitutionsTab } from '../components/settings/InstitutionsTab';
import { OffersTab } from '../components/settings/OffersTab';
import { SettingsTabs } from '../components/settings/SettingsTabs';
import {
  settingsPath,
  settingsRole,
  settingsTabs,
  type SettingsRole,
  type SettingsTabId,
} from '../components/settings/settingsTabs';
import type { Session } from '../store/slices/authSlice';

const TITLE = 'Verwaltung – BNE Angebotskatalog';

const HEADING = 'mb-6 text-3xl font-semibold tracking-tight text-[var(--text-h)]';

/** The content of one of the role's tabs; the first tab is the fallback. */
const tabContent = (tab: SettingsTabId, role: SettingsRole, session: Session) => {
  if (role.kind === 'redaktion') {
    if (tab === 'offers') return <OffersTab />;
    if (tab === 'agents') return <AgentsTab token={session.token} />;
    return <InstitutionsTab />;
  }
  return <AgentFormLoader key={role.agentId} agentId={role.agentId} session={session} savedTo={settingsPath('profile')} />;
};

/**
 * `/settings/:tab`: the start for editing, as tabs by role (see `settingsTabs`).
 * `/settings` and tabs the user doesn't have open the first one.
 */
export const SettingsPage = () => {
  const { tab } = useParams();
  return (
    <RequireAuth>
      {(session) => {
        const role = settingsRole(session.user);
        if (!role) {
          return (
            <Page title={TITLE}>
              <h1 className={HEADING}>Verwaltung</h1>
              <p>
                Ihr Konto ist keiner Institution zugeordnet, deshalb können Sie nichts bearbeiten. Bitte wenden Sie
                sich an die Redaktion.
              </p>
            </Page>
          );
        }
        const tabs = settingsTabs(role);
        const current = tabs.find((candidate) => candidate.id === tab);
        if (!current) return <Navigate to={settingsPath(tabs[0].id)} replace />;
        // A single tab (an agent's profile) needs no tab bar; its form explains itself
        if (tabs.length === 1) {
          return (
            <Page title={`${current.label} – BNE Angebotskatalog`}>
              <h1 className="sr-only">{current.label}</h1>
              {tabContent(current.id, role, session)}
            </Page>
          );
        }
        return (
          <Page title={`${current.label} – ${TITLE}`}>
            <h1 className={HEADING}>Verwaltung</h1>
            <SettingsTabs tabs={tabs} />
            {tabContent(current.id, role, session)}
          </Page>
        );
      }}
    </RequireAuth>
  );
};
