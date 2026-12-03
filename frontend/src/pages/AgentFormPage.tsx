import { useParams } from 'react-router-dom';
import { RequireAuth } from '../components/auth/RequireAuth';
import { NotFound } from '../components/common/NotFound';
import { AgentFormLoader } from '../components/form/AgentFormLoader';
import { canEditAgent, isRedaktion } from '../utils/permissions';
import { routeId } from '../utils/routeId';

/** `/institutions/:id/agents/new`: redaktion only. */
export const AgentCreatePage = () => {
  const institutionId = routeId(useParams().id);
  if (institutionId === null) return <NotFound message="Diese Institution gibt es nicht." />;
  return (
    <RequireAuth allowed={isRedaktion}>
      {(session) => <AgentFormLoader key={`new-${institutionId}`} institutionId={institutionId} session={session} />}
    </RequireAuth>
  );
};

/** `/agents/:id/edit`: redaktion, or the agent themself (who also has it as the settings tab "Profil"). */
export const AgentEditPage = () => {
  const id = routeId(useParams().id);
  if (id === null) return <NotFound message="Diese Ansprechperson gibt es nicht." />;
  return (
    <RequireAuth allowed={(me) => canEditAgent(me, id)}>
      {(session) => <AgentFormLoader key={id} agentId={id} session={session} />}
    </RequireAuth>
  );
};
