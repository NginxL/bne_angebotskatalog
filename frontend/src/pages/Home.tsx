import { IconBuildingCommunity } from '@tabler/icons-react';
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Page } from '../components/layout/Page';
import { Loading } from '../components/loading/Loading';
import { SearchForm } from '../components/search/SearchForm';
import { SearchResults } from '../components/search/SearchResults';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { institutionsSelector, offersSelector } from '../store';
import { fetchInstitutions } from '../store/slices/institutionsSlice';
import { fetchOffers } from '../store/slices/offersSlice';

// URL parameter, so results survive reloads and the back button
const QUERY_PARAM = 'search';

/** The search; without a query only the search field and "Stöbern". */
const Home = () => {
  const dispatch = useAppDispatch();
  const institutions = useAppSelector(institutionsSelector);
  const offers = useAppSelector(offersSelector);
  const [params, setParams] = useSearchParams();
  const query = params.get(QUERY_PARAM)?.trim() ?? '';

  useEffect(() => {
    dispatch(fetchInstitutions());
    dispatch(fetchOffers());
  }, [dispatch]);

  // A new query starts without filters
  const search = (value: string) => setParams({ [QUERY_PARAM]: value });
  const form = <SearchForm key={query} initialQuery={query} onSearch={search} />;

  if (!query) {
    return (
      <Page title="BNE Angebotskatalog">
        <h1 className="sr-only">Angebote finden</h1>
        <div className="mx-auto mt-[12vh] flex max-w-2xl flex-col items-center gap-6">
          {form}
          <Link
            to="/institutions"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-6 py-2 hover:border-[var(--accent)]"
          >
            <IconBuildingCommunity size={18} aria-hidden="true" />
            Stöbern
          </Link>
        </div>
      </Page>
    );
  }

  const error = institutions.error ?? offers.error;
  // A refetch keeps showing the lists it already has
  const loading = !error && (!institutions.loaded || !offers.loaded);
  return (
    <Page title="BNE Angebotskatalog">
      <h1 className="sr-only">Angebote finden</h1>
      {form}
      <section aria-label="Passende Angebote" className="mt-8">
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorMessage message={error} />
        ) : (
          <SearchResults query={query} institutions={institutions.items} offers={offers.items} />
        )}
      </section>
    </Page>
  );
};

export default Home;
