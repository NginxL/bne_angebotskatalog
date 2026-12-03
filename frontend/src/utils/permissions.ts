// What the logged-in user may change, mirroring the backend rules (prototype.md §1, §4).
// Only for showing buttons: the backend checks every write itself.
import type { Me } from '../api/auth';

type User = Me | null | undefined;

export const isRedaktion = (me: User): boolean => me?.is_redaktion === true;

/** Redaktion, or an agent of that institution: edit it, and create / edit / delete its offers. */
export const canEditInstitution = (me: User, institutionId: string): boolean =>
  isRedaktion(me) || (me?.institution_id != null && me.institution_id === institutionId);

/** Redaktion, or the agent themself. */
export const canEditAgent = (me: User, agentId: string): boolean =>
  isRedaktion(me) || (me?.agent_id != null && me.agent_id === agentId);
