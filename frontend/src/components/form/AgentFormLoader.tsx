import { useCallback } from 'react';
import { getAgent } from '../../api/agents';
import { getInstitutions } from '../../api/institutions';
import type { Session } from '../../store/slices/authSlice';
import type { Institution } from '../../types';
import { ErrorMessage } from '../common/ErrorMessage';
import { Loaded } from '../common/Loaded';
import { NotFound } from '../common/NotFound';
import { AgentForm } from './AgentForm';
import { FormPage } from './FormPage';

const INSTITUTION_NOT_FOUND = 'Diese Institution gibt es nicht.';

const byName = (a: Institution, b: Institution) => a.name.localeCompare(b.name, 'de');

type AgentFormLoaderProps = {
  session: Session;
  /** Inside a page (`/settings/profile`): no page and title of its own, and it stays after saving. */
  savedTo?: string;
} & ({ agentId: string; institutionId?: never } | { agentId?: never; institutionId: string });

/** Loads the institutions (for the select) and, when editing, the agent; then shows the form. */
export const AgentFormLoader = ({ agentId, institutionId, session, savedTo }: AgentFormLoaderProps) => {
  const { token, user } = session;
  const inline = savedTo !== undefined;
  const load = useCallback(async () => {
    const [institutions, agent] = await Promise.all([
      getInstitutions(),
      agentId === undefined ? Promise.resolve(null) : getAgent(agentId, token),
    ]);
    return { institutions: institutions.sort(byName), agent };
  }, [agentId, token]);
  return (
    <Loaded
      load={load}
      notFound="Diese Ansprechperson gibt es nicht."
      errorTitle="Die Ansprechperson konnte nicht geladen werden."
      inline={inline}
    >
      {({ institutions, agent }) => {
        const targetInstitution = agent?.institution_id ?? institutionId;
        if (!institutions.some((institution) => institution.id === targetInstitution)) {
          return inline ? <ErrorMessage message={INSTITUTION_NOT_FOUND} /> : <NotFound message={INSTITUTION_NOT_FOUND} />;
        }
        const form = (
          <AgentForm
            agent={agent}
            institutionId={targetInstitution!}
            institutions={institutions}
            session={session}
            savedTo={savedTo}
          />
        );
        if (inline) return form;
        const own = agent !== null && agent.id === user.agent_id;
        const title = !agent ? 'Neue Ansprechperson' : own ? 'Mein Profil' : 'Ansprechperson bearbeiten';
        return <FormPage title={title}>{form}</FormPage>;
      }}
    </Loaded>
  );
};
