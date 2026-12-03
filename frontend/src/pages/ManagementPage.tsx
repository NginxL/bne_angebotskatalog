import { IconPencil, IconPlus, IconUser } from '@tabler/icons-react';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getInstitution, getInstitutions } from '../api/institutions';
import { getOffers } from '../api/offers';
import { RequireAuth } from '../components/auth/RequireAuth';
import { ACTION_LINK } from '../components/catalog/EditActions';
import { Section } from '../components/catalog/Section';
import { Loaded } from '../components/common/Loaded';
import { Page } from '../components/layout/Page';
import type { Session } from '../store/slices/authSlice';
import { INSTITUTION_TYPE_LABELS, OFFER_TYPE_LABELS } from '../types';
import { isRedaktion } from '../utils/permissions';

const TITLE = 'Verwaltung – BNE Angebotskatalog';

const Heading = () => <h1 className="mb-6 text-3xl font-semibold tracking-tight text-[var(--text-h)]">Verwaltung</h1>;

const ROW = 'flex flex-col gap-2 border-b border-[var(--border)] py-3 sm:flex-row sm:items-center sm:justify-between';

/** `/verwaltung`: the start for editing, by role. */
export const ManagementPage = () => <RequireAuth>{(session) => <Management session={session} />}</RequireAuth>;

const Management = ({ session }: { session: Session }) => {
  const { user } = session;
  if (isRedaktion(user)) return <RedaktionOverview />;
  if (user.institution_id !== null) return <AgentOverview key={user.institution_id} institutionId={user.institution_id} />;
  return (
    <Page title={TITLE}>
      <Heading />
      <p>
        Ihr Konto ist keiner Institution zugeordnet, deshalb können Sie nichts bearbeiten. Bitte wenden Sie sich an
        die Redaktion.
      </p>
    </Page>
  );
};

const RedaktionOverview = () => {
  const load = useCallback(
    async () => (await getInstitutions()).sort((a, b) => a.name.localeCompare(b.name, 'de')),
    [],
  );
  return (
    <Loaded load={load} notFound="Nicht gefunden." errorTitle="Die Institutionen konnten nicht geladen werden.">
      {(institutions) => (
        <Page title={TITLE}>
          <Heading />
          <p className="mb-4">Als Redaktion können Sie alle Institutionen, Angebote und Ansprechpersonen bearbeiten.</p>
          <Link to="/institutionen/neu" className={ACTION_LINK}>
            <IconPlus size={16} aria-hidden="true" />
            Neue Institution
          </Link>
          <Section title="Institutionen">
            <ul>
              {institutions.map((institution) => (
                <li key={institution.id} className={ROW}>
                  <span>
                    <Link to={`/institutionen/${institution.id}`} className="font-semibold text-[var(--text-h)] hover:underline">
                      {institution.name}
                    </Link>{' '}
                    <span className="text-sm">({INSTITUTION_TYPE_LABELS[institution.institution_type]})</span>
                  </span>
                  <span className="flex flex-wrap gap-2" aria-label={`Aktionen für ${institution.name}`}>
                    <Link to={`/institutionen/${institution.id}/bearbeiten`} className={ACTION_LINK}>
                      <IconPencil size={16} aria-hidden="true" />
                      Bearbeiten
                    </Link>
                    <Link to={`/institutionen/${institution.id}/angebote/neu`} className={ACTION_LINK}>
                      <IconPlus size={16} aria-hidden="true" />
                      Angebot
                    </Link>
                    <Link to={`/institutionen/${institution.id}/agenten/neu`} className={ACTION_LINK}>
                      <IconPlus size={16} aria-hidden="true" />
                      Ansprechperson
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </Page>
      )}
    </Loaded>
  );
};

const AgentOverview = ({ institutionId }: { institutionId: string }) => {
  const load = useCallback(async () => {
    const [institution, offers] = await Promise.all([
      getInstitution(institutionId),
      getOffers({ institution_id: institutionId }),
    ]);
    return { institution, offers };
  }, [institutionId]);
  return (
    <Loaded load={load} notFound="Ihre Institution gibt es nicht mehr." errorTitle="Ihre Institution konnte nicht geladen werden.">
      {({ institution, offers }) => (
        <Page title={TITLE}>
          <Heading />
          <div className="flex flex-wrap gap-2">
            <Link to="/profil" className={ACTION_LINK}>
              <IconUser size={16} aria-hidden="true" />
              Mein Profil
            </Link>
          </div>
          <Section title="Meine Institution">
            <div className={ROW}>
              <Link to={`/institutionen/${institution.id}`} className="font-semibold text-[var(--text-h)] hover:underline">
                {institution.name}
              </Link>
              <Link to={`/institutionen/${institution.id}/bearbeiten`} className={ACTION_LINK}>
                <IconPencil size={16} aria-hidden="true" />
                Bearbeiten
              </Link>
            </div>
          </Section>
          <Section title="Angebote">
            <Link to={`/institutionen/${institution.id}/angebote/neu`} className={ACTION_LINK}>
              <IconPlus size={16} aria-hidden="true" />
              Neues Angebot
            </Link>
            {offers.length === 0 ? (
              <p className="mt-4">Noch keine Angebote.</p>
            ) : (
              <ul className="mt-2">
                {offers.map((offer) => (
                  <li key={offer.id} className={ROW}>
                    <span>
                      <Link to={`/angebote/${offer.id}`} className="font-semibold text-[var(--text-h)] hover:underline">
                        {offer.name}
                      </Link>{' '}
                      <span className="text-sm">({OFFER_TYPE_LABELS[offer.offer_type]})</span>
                    </span>
                    <Link
                      to={`/angebote/${offer.id}/bearbeiten`}
                      className={ACTION_LINK}
                      aria-label={`${offer.name} bearbeiten`}
                    >
                      <IconPencil size={16} aria-hidden="true" />
                      Bearbeiten
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </Page>
      )}
    </Loaded>
  );
};
