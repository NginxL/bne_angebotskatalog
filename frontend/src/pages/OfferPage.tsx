import { IconBuildingCommunity } from '@tabler/icons-react';
import { useCallback, useMemo, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { getAgent } from '../api/agents';
import { getInstitution } from '../api/institutions';
import { deleteOffer, getOffer } from '../api/offers';
import { AddressBlock } from '../components/catalog/AddressBlock';
import { AgentCard } from '../components/catalog/AgentCard';
import { BackLink } from '../components/catalog/BackLink';
import { EditActions } from '../components/catalog/EditActions';
import { LinkAnchor } from '../components/catalog/LinkAnchor';
import { SdgBadges } from '../components/catalog/SdgBadges';
import { Section } from '../components/catalog/Section';
import { ImageWithFallback } from '../components/common/ImageWithFallback';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { Tag } from '../components/common/Tag';
import { DeleteButton } from '../components/form/DeleteButton';
import { Page } from '../components/layout/Page';
import { useAppSelector } from '../hooks/redux';
import { useAsync } from '../hooks/useAsync';
import { authSelector } from '../store';
import { LOCATION_LABELS, OFFER_TYPE_LABELS, targetGroupLabel, type Offer } from '../types';
import { costLabel, durationLabel, participantsLabel, recurrenceLabel } from '../utils/format';
import { canEditInstitution } from '../utils/permissions';
import { routeId } from '../utils/routeId';

const NOT_FOUND = 'Dieses Angebot gibt es nicht.';

const OfferPage = () => {
  const id = routeId(useParams().id);
  return id === null ? <NotFound message={NOT_FOUND} /> : <OfferLoader key={id} id={id} />;
};

const OfferLoader = ({ id }: { id: string }) => {
  const load = useCallback(() => getOffer(id), [id]);
  return (
    <Loaded load={load} notFound={NOT_FOUND} errorTitle="Das Angebot konnte nicht geladen werden.">
      {(offer) => <OfferDetails offer={offer} />}
    </Loaded>
  );
};

/** One row of the facts list; nothing without a value. */
const Fact = ({ label, children }: { label: string; children: ReactNode }) =>
  children ? (
    <div className="flex flex-col gap-1 border-b border-[var(--border)] py-3 sm:flex-row sm:gap-4">
      <dt className="font-semibold text-[var(--text-h)] sm:w-48 sm:shrink-0">{label}</dt>
      <dd>{children}</dd>
    </div>
  ) : null;

const OfferDetails = ({ offer }: { offer: Offer }) => {
  const session = useAppSelector(authSelector).session;
  const token = session?.token;
  const { institution_id: institutionId, agent_id: agentId } = offer;

  const loadInstitution = useCallback(() => getInstitution(institutionId), [institutionId]);
  const institution = useAsync(loadInstitution).data;
  // An editor's token adds the phone number
  const loadAgent = useMemo(() => (agentId === null ? null : () => getAgent(agentId, token)), [agentId, token]);
  const agent = useAsync(loadAgent).data;

  const institutionPath = `/institutionen/${institutionId}`;
  const canEdit = canEditInstitution(session?.user, institutionId);
  const recurrence = recurrenceLabel(offer.timeframe_recurrence_interval, offer.timeframe_recurrence_unit);

  return (
    <Page title={`${offer.name} – BNE Angebotskatalog`}>
      <BackLink to={institutionPath}>{institution ? `Zu ${institution.name}` : 'Zur Institution'}</BackLink>
      {offer.image_url && (
        <img src={offer.image_url} alt="" className="mb-6 aspect-[21/9] w-full rounded-lg object-cover" />
      )}
      <div className="flex flex-col gap-2">
        <div>
          <Tag>{OFFER_TYPE_LABELS[offer.offer_type]}</Tag>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-h)]">{offer.name}</h1>
        {institution && (
          <p className="flex items-center gap-2">
            <ImageWithFallback
              src={institution.logo_url}
              alt=""
              fallback={<IconBuildingCommunity size={20} stroke={1.5} />}
              className="h-10 w-10 shrink-0 rounded"
            />
            <span>{institution.name}</span>
          </p>
        )}
        <EditActions editTo={canEdit ? `/angebote/${offer.id}/bearbeiten` : undefined}>
          {canEdit && (
            <DeleteButton
              label="Angebot löschen"
              question={`„${offer.name}“ löschen?`}
              run={(authToken) => deleteOffer(offer.id, authToken)}
              redirectTo={institutionPath}
            />
          )}
        </EditActions>
      </div>

      <p className="mt-8 whitespace-pre-line">{offer.description}</p>

      <Section title="Auf einen Blick">
        <dl>
          <Fact label="Dauer">{durationLabel(offer.timeframe_duration_minutes)}</Fact>
          <Fact label="Rhythmus">{recurrence}</Fact>
          <Fact label="Zeitlicher Hinweis">{offer.timeframe_note}</Fact>
          <Fact label="Kosten">
            {costLabel(offer)}
            {offer.cost_note && <div className="text-sm">{offer.cost_note}</div>}
          </Fact>
          <Fact label="Teilnehmende">{participantsLabel(offer.min_participants, offer.max_participants)}</Fact>
          <Fact label="Ort">{offer.locations.map((location) => LOCATION_LABELS[location]).join(', ')}</Fact>
          <Fact label="Zielgruppen">
            {offer.target_groups.length > 0 && (
              <span className="flex flex-wrap gap-1">
                {offer.target_groups.map((group) => (
                  <Tag key={group}>{targetGroupLabel(group)}</Tag>
                ))}
              </span>
            )}
          </Fact>
          <Fact label="Adresse">{offer.address && <AddressBlock address={offer.address} />}</Fact>
          <Fact label="Mehr erfahren">{offer.link && <LinkAnchor link={offer.link} />}</Fact>
        </dl>
      </Section>

      {offer.sdgs.length > 0 && (
        <Section title="Nachhaltigkeitsziele">
          <SdgBadges sdgs={offer.sdgs} />
        </Section>
      )}

      {agent && (
        <Section title="Ansprechperson">
          <div className="max-w-md">
            <AgentCard agent={agent} />
          </div>
        </Section>
      )}
    </Page>
  );
};

export default OfferPage;
