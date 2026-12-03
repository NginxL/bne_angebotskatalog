import { me, uuid } from '../../../test/utils';
import { settingsPath, settingsRole, settingsTabs } from '../settingsTabs';

test('the redaktion edits everything, even with an agent row', () => {
  const role = settingsRole(me({ is_redaktion: true }));
  expect(role).toEqual({ kind: 'redaktion' });
  expect(settingsTabs(role!).map((tab) => tab.id)).toEqual(['institutions', 'offers', 'agents']);
});

test('an agent has only their profile (the institution they edit from its page)', () => {
  const role = settingsRole(me({ agent_id: uuid(2), institution_id: uuid(3) }));
  expect(role).toEqual({ kind: 'agent', agentId: uuid(2), institutionId: uuid(3) });
  expect(settingsTabs(role!)).toEqual([{ id: 'profile', label: 'Mein Profil' }]);
});

test.each([
  ['no agent row', me({ agent_id: null, institution_id: null })],
  ['an agent without institution', me({ agent_id: uuid(2), institution_id: null })],
])('%s edits nothing', (_name, user) => {
  expect(settingsRole(user)).toBeNull();
});

test('settingsPath', () => {
  expect(settingsPath('profile')).toBe('/settings/profile');
});
