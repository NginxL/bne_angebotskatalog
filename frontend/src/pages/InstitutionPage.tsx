import { IconBuildingCommunity } from '@tabler/icons-react';
import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { getAgents } from '../api/agents';
import { getInstitution } from '../api/institutions';
import { getOffers } from '../api/offers';
import { AddressBlock } from '../components/catalog/AddressBlock';
import { AgentCard } from '../components/catalog/AgentCard';
import { AddCardLink } from '../components/catalog/AddCardLink';
import { EditActions } from '../components/catalog/EditActions';
import { InstitutionDeleteButton } from '../components/catalog/InstitutionDeleteButton';
import { LinkAnchor } from '../components/catalog/LinkAnchor';
import { OFFER_GRID, OfferCard } from '../components/catalog/OfferCard';
import { PageTopBar } from '../components/catalog/PageTopBar';
import { Section } from '../components/catalog/Section';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { errorText } from '../components/common/errorText';
import { ImageWithFallback } from '../components/common/ImageWithFallback';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { Tag } from '../components/common/Tag';
import { Page } from '../components/layout/Page';
import { Loading } from '../components/loading/Loading';
import { useAppSelector } from '../hooks/redux';
import { useAsync } from '../hooks/useAsync';
import { authSelector } from '../store';
import { INSTITUTION_TYPE_LABELS, type Institution } from '../types';
import { canEditInstitution, isRedaktion } from '../utils/permissions';
import { routeId } from '../utils/routeId';

const NOT_FOUND = 'Diese Institution gibt es nicht.';

const InstitutionPage = () => {
  const id = routeId(useParams().id);
  return id === null ? <NotFound message={NOT_FOUND} /> : <InstitutionLoader key={id} id={id} />;
};

const InstitutionLoader = ({ id }: { id: string }) => {
  const load = useCallback(() => getInstitution(id), [id]);
  return (
    <Loaded load={load} notFound={NOT_FOUND} errorTitle="Die Institution konnte nicht geladen werden.">
      {(institution) => <InstitutionDetails institution={institution} />}
    </Loaded>
  );
};

const InstitutionDetails = ({ institution }: { institution: Institution }) => {
  const session = useAppSelector(authSelector).session;
  const me = session?.user;
  const token = session?.token;
  const { id } = institution;

  const loadOffers = useCallback(() => getOffers({ institution_id: id }), [id]);
  const offers = useAsync(loadOffers);
  // An editor's token adds the phone numbers
  const loadAgents = useCallback(() => getAgents({ institution_id: id }, token), [id, token]);
  const agents = useAsync(loadAgents);

  const canEdit = canEditInstitution(me, id);

  return (
    <Page title={`${institution.name} – BNE Angebotskatalog`}>
      <PageTopBar backTo="/institutions" backLabel="Alle Institutionen">
        <EditActions editTo={canEdit ? `/institutions/${id}/edit` : undefined}>
          {isRedaktion(me) && <InstitutionDeleteButton institution={institution} offers={offers.data} agents={agents.data} />}
        </EditActions>
      </PageTopBar>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <ImageWithFallback
          src={institution.logo_url}
          alt={`Logo von ${institution.name}`}
          fallback={<IconBuildingCommunity size={48} stroke={1.25} />}
          className="h-28 w-28 shrink-0 rounded-lg"
        />
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-h)]">{institution.name}</h1>
          <div>
            <Tag>{INSTITUTION_TYPE_LABELS[institution.institution_type]}</Tag>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-[2fr_1fr]">
        <p className="whitespace-pre-line">{institution.description}</p>
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold text-[var(--text-h)]">Adresse</h2>
          <AddressBlock address={institution.address} />
          {institution.link && <LinkAnchor link={institution.link} />}
        </div>
      </div>

      <Section title="Angebote" hideTitle>
        {offers.loading ? (
          <Loading />
        ) : offers.failed ? (
          <ErrorMessage title="Die Angebote konnten nicht geladen werden." message={errorText(offers.error)} />
        ) : offers.data?.length || canEdit ? (
          <ul className={OFFER_GRID}>
            {offers.data?.map((offer) => (
              <li key={offer.id} className="flex">
                <OfferCard offer={offer} />
              </li>
            ))}
            {canEdit && (
              <li className="flex">
                <AddCardLink to={`/institutions/${id}/offers/new`} label="Neues Angebot" className="min-h-72 w-72" />
              </li>
            )}
          </ul>
        ) : (
          <p>Noch keine Angebote.</p>
        )}
      </Section>

      <Section title="Ansprechpersonen">
        {agents.loading ? (
          <Loading />
        ) : agents.failed ? (
          <ErrorMessage title="Die Ansprechpersonen konnten nicht geladen werden." message={errorText(agents.error)} />
        ) : agents.data?.length || isRedaktion(me) ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {agents.data?.map((agent) => (
              <li key={agent.id}>
                <AgentCard agent={agent} />
              </li>
            ))}
            {isRedaktion(me) && (
              <li className="flex">
                <AddCardLink to={`/institutions/${id}/agents/new`} label="Neue Ansprechperson" className="min-h-24 w-full" />
              </li>
            )}
          </ul>
        ) : (
          <p>Keine Ansprechpersonen eingetragen.</p>
        )}
      </Section>
    </Page>
  );
};

export default InstitutionPage;
