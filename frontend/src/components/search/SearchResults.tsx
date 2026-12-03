import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { searchCatalog } from '../../api/search';
import { useAsync } from '../../hooks/useAsync';
import type { Institution, Offer } from '../../types';
import { OFFER_GRID, OfferCard } from '../catalog/OfferCard';
import { ErrorMessage } from '../common/ErrorMessage';
import { errorText } from '../common/errorText';
import { Loading } from '../loading/Loading';
import {
  filterOffers,
  filterOptions,
  readFilterValues,
  withFilter,
  withoutFilters,
  type FilterKey,
} from '../../utils/offerFilters';
import { OfferFilters } from './OfferFilters';

interface SearchResultsProps {
  query: string;
  institutions: Institution[];
  offers: Offer[];
}

/** The hits of POST /api/search/: filters, then offer cards with their institution and why they match. */
export const SearchResults = ({ query, institutions, offers }: SearchResultsProps) => {
  const load = useCallback(() => searchCatalog(query), [query]);
  const { data, error, failed } = useAsync(load);
  const [params, setParams] = useSearchParams();
  const filters = readFilterValues(params);

  if (failed) return <ErrorMessage title="Die Suche ist fehlgeschlagen." message={errorText(error)} />;
  if (!data) return <Loading label="Suche läuft" />;

  const institutionsById = new Map(institutions.map((institution) => [institution.id, institution]));
  const offersById = new Map(offers.map((offer) => [offer.id, offer]));
  const reasons = new Map(data.results.map((hit) => [hit.offer_id, hit.reason]));
  // A hit can name an offer the list doesn't have yet (created since it loaded); skip it
  const found = data.results.flatMap((hit) => offersById.get(hit.offer_id) ?? []);

  if (found.length === 0) {
    return (
      <p>
        Keine passenden Angebote gefunden. Andere Begriffe ausprobieren oder{' '}
        <Link to="/institutionen" className="text-[var(--accent)] underline">
          alle Institutionen ansehen
        </Link>
        .
      </p>
    );
  }

  const shown = filterOffers(found, filters);
  const { types, locations } = filterOptions(found);
  const institutionOptions = [...new Set(found.map((offer) => offer.institution_id))]
    .map((id) => ({ value: id, label: institutionsById.get(id)?.name ?? 'Unbekannte Institution' }))
    .sort((a, b) => a.label.localeCompare(b.label, 'de'));
  // Filters replace the history entry, so "back" leaves the search instead of undoing each keystroke
  const setFilter = (key: FilterKey, value: string) => setParams((current) => withFilter(current, key, value), { replace: true });
  const resetFilters = () => setParams((current) => withoutFilters(current), { replace: true });

  return (
    <div className="flex flex-col gap-6">
      <OfferFilters
        values={filters}
        onChange={setFilter}
        onReset={resetFilters}
        institutions={institutionOptions}
        types={types}
        locations={locations}
      />
      {shown.length === 0 ? (
        // Some filter is set: without filters every found offer shows
        <p>Keine Angebote passen zu diesen Filtern.</p>
      ) : (
        <ul className={OFFER_GRID}>
          {shown.map((offer) => (
            <li key={offer.id} className="flex">
              <OfferCard offer={offer} institution={institutionsById.get(offer.institution_id)}>
                <p className="border-t border-[var(--border)] pt-2 text-sm">{reasons.get(offer.id)}</p>
              </OfferCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
