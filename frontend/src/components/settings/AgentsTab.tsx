import { IconPencil } from '@tabler/icons-react';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getAgents } from '../../api/agents';
import { getInstitutions } from '../../api/institutions';
import { ACTION_LINK } from '../catalog/EditActions';
import { Loaded } from '../common/Loaded';
import { ROW } from './rows';

/** Redaktion: all agents (the backend sorts them by name) with their institution and a link to edit each. */
export const AgentsTab = ({ token }: { token: string }) => {
  const load = useCallback(async () => {
    const [agents, institutions] = await Promise.all([getAgents({}, token), getInstitutions()]);
    return { agents, institutionNames: new Map(institutions.map((institution) => [institution.id, institution.name])) };
  }, [token]);
  return (
    <>
      <p className="mb-4">Neue Ansprechpersonen legen Sie unter „Institutionen“ bei ihrer Institution an.</p>
      <Loaded load={load} inline notFound="Nicht gefunden." errorTitle="Die Ansprechpersonen konnten nicht geladen werden.">
        {({ agents, institutionNames }) =>
          agents.length === 0 ? (
            <p className="mt-4">Noch keine Ansprechpersonen.</p>
          ) : (
            <ul aria-label="Ansprechpersonen" className="mt-2">
              {agents.map((agent) => {
                const name = `${agent.first_name} ${agent.last_name}`;
                return (
                  <li key={agent.id} className={ROW}>
                    <span>
                      <span className="font-semibold text-[var(--text-h)]">{name}</span>{' '}
                      <span className="text-sm">({agent.email})</span>
                      <span className="block text-sm">
                        <Link to={`/institutions/${agent.institution_id}`} className="hover:underline">
                          {institutionNames.get(agent.institution_id) ?? 'Unbekannte Institution'}
                        </Link>
                      </span>
                    </span>
                    <Link to={`/agents/${agent.id}/edit`} className={ACTION_LINK} aria-label={`${name} bearbeiten`}>
                      <IconPencil size={16} aria-hidden="true" />
                      Bearbeiten
                    </Link>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Loaded>
    </>
  );
};
