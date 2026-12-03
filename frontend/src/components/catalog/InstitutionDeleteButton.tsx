import { deleteInstitution } from '../../api/institutions';
import type { Agent, AgentPublic, Institution, Offer } from '../../types';
import { DeleteButton } from '../form/DeleteButton';

interface InstitutionDeleteButtonProps {
  institution: Institution;
  /** undefined while unknown (not loaded or failed). */
  offers: Offer[] | undefined;
  agents: (Agent | AgentPublic)[] | undefined;
}

/** Redaktion only. The database deletes the institution's offers and agents with it; the dialog names them. */
export const InstitutionDeleteButton = ({ institution, offers, agents }: InstitutionDeleteButtonProps) => (
  <DeleteButton
    label="Institution löschen"
    question={`„${institution.name}“ löschen?`}
    run={(authToken) => deleteInstitution(institution.id, authToken)}
    redirectTo="/"
  >
    {offers && agents ? (
      offers.length + agents.length > 0 ? (
        <>
          <p>Dabei werden auch gelöscht:</p>
          <ul className="mt-1 list-disc pl-5">
            {offers.map((offer) => (
              <li key={`offer-${offer.id}`}>Angebot „{offer.name}“</li>
            ))}
            {agents.map((agent) => (
              <li key={`agent-${agent.id}`}>
                Ansprechperson {agent.first_name} {agent.last_name}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Die Institution hat keine Angebote und keine Ansprechpersonen.</p>
      )
    ) : (
      <p>Dabei werden auch alle Angebote und Ansprechpersonen der Institution gelöscht.</p>
    )}
  </DeleteButton>
);
