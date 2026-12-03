import { IconPencil } from '@tabler/icons-react';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getInstitutions } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { OFFER_TYPE_LABELS } from '../../types';
import { ACTION_LINK } from '../catalog/EditActions';
import { Loaded } from '../common/Loaded';
import { NAME_LINK, ROW } from './rows';

/** Redaktion: all offers by name with their institution and a link to edit each. */
export const OffersTab = () => {
  const load = useCallback(async () => {
    const [offers, institutions] = await Promise.all([getOffers(), getInstitutions()]);
    return {
      offers: offers.sort((a, b) => a.name.localeCompare(b.name, 'de')),
      institutionNames: new Map(institutions.map((institution) => [institution.id, institution.name])),
    };
  }, []);
  return (
    <>
      <p className="mb-4">Neue Angebote legen Sie unter „Institutionen“ bei ihrer Institution an.</p>
      <Loaded load={load} inline notFound="Nicht gefunden." errorTitle="Die Angebote konnten nicht geladen werden.">
        {({ offers, institutionNames }) =>
          offers.length === 0 ? (
            <p className="mt-4">Noch keine Angebote.</p>
          ) : (
            <ul aria-label="Angebote" className="mt-2">
              {offers.map((offer) => (
                <li key={offer.id} className={ROW}>
                  <span>
                    <Link to={`/offers/${offer.id}`} className={NAME_LINK}>
                      {offer.name}
                    </Link>{' '}
                    <span className="text-sm">({OFFER_TYPE_LABELS[offer.offer_type]})</span>
                    <span className="block text-sm">
                      {institutionNames.get(offer.institution_id) ?? 'Unbekannte Institution'}
                    </span>
                  </span>
                  <Link to={`/offers/${offer.id}/edit`} className={ACTION_LINK} aria-label={`${offer.name} bearbeiten`}>
                    <IconPencil size={16} aria-hidden="true" />
                    Bearbeiten
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
};
