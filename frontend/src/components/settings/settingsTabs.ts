import type { Me } from '../../api/auth';
import { isRedaktion } from '../../utils/permissions';

/** The path segment after `/settings/`. */
export type SettingsTabId = 'institutions' | 'offers' | 'agents' | 'profile';

export interface SettingsTab {
  id: SettingsTabId;
  label: string;
}

/**
 * Who edits in `/settings`: the redaktion everything (as lists), an agent only their profile;
 * their institution and its offers they edit from the institution's page.
 */
export type SettingsRole = { kind: 'redaktion' } | { kind: 'agent'; agentId: string; institutionId: string };

export const REDAKTION_TABS: SettingsTab[] = [
  { id: 'institutions', label: 'Institutionen' },
  { id: 'offers', label: 'Angebote' },
  { id: 'agents', label: 'Ansprechpersonen' },
];

const AGENT_TABS: SettingsTab[] = [{ id: 'profile', label: 'Mein Profil' }];

/** null for a logged-in user who can edit nothing (no redaktion, no agent row). */
export const settingsRole = (me: Me): SettingsRole | null => {
  if (isRedaktion(me)) return { kind: 'redaktion' };
  if (me.agent_id !== null && me.institution_id !== null) {
    return { kind: 'agent', agentId: me.agent_id, institutionId: me.institution_id };
  }
  return null;
};

/** The tabs of a role; the first one is the default. An agent has only one, shown without tabs. */
export const settingsTabs = (role: SettingsRole): SettingsTab[] => (role.kind === 'redaktion' ? REDAKTION_TABS : AGENT_TABS);

export const settingsPath = (tab: SettingsTabId) => `/settings/${tab}`;
