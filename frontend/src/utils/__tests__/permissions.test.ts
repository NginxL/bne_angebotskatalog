import { canEditAgent, canEditInstitution, isRedaktion } from '../permissions';
import { me, uuid } from '../../test/utils';

const redaktion = me({ is_redaktion: true, roles: ['redaktion'], agent_id: null, institution_id: null });
const agentOfOne = me({ agent_id: uuid(7), institution_id: uuid(1) });
const outsider = me({ agent_id: null, institution_id: null });

test.each([
  ['nobody', null, false],
  ['undefined', undefined, false],
  ['an outsider', outsider, false],
  ['an agent', agentOfOne, false],
  ['the redaktion', redaktion, true],
])('isRedaktion: %s -> %p', (_name, user, expected) => {
  expect(isRedaktion(user)).toBe(expected);
});

test.each([
  ['nobody', null, uuid(1), false],
  ['an outsider', outsider, uuid(1), false],
  ['an agent of the institution', agentOfOne, uuid(1), true],
  ['an agent of another institution', agentOfOne, uuid(2), false],
  ['the redaktion', redaktion, uuid(2), true],
])('canEditInstitution: %s, institution %s -> %p', (_name, user, institutionId, expected) => {
  expect(canEditInstitution(user, institutionId)).toBe(expected);
});

test.each([
  ['nobody', null, uuid(7), false],
  ['an outsider', outsider, uuid(7), false],
  ['the agent themself', agentOfOne, uuid(7), true],
  ['a colleague', agentOfOne, uuid(8), false],
  ['the redaktion', redaktion, uuid(8), true],
])('canEditAgent: %s, agent %s -> %p', (_name, user, agentId, expected) => {
  expect(canEditAgent(user, agentId)).toBe(expected);
});
