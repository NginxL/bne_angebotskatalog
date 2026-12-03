import { useEffect } from 'react';
import { BackLink } from '../components/catalog/BackLink';
import { InstitutionGrid } from '../components/catalog/InstitutionGrid';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Page } from '../components/layout/Page';
import { Loading } from '../components/loading/Loading';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { institutionsSelector, offersSelector } from '../store';
import { fetchInstitutions } from '../store/slices/institutionsSlice';
import { fetchOffers } from '../store/slices/offersSlice';

/** `/institutionen` ("Stöbern"): all institutions. */
const InstitutionsPage = () => {
  const dispatch = useAppDispatch();
  const institutions = useAppSelector(institutionsSelector);
  const offers = useAppSelector(offersSelector);

  useEffect(() => {
    dispatch(fetchInstitutions());
    dispatch(fetchOffers());
  }, [dispatch]);

  const error = institutions.error ?? offers.error;
  // A refetch keeps showing the lists it already has
  const loading = !error && (!institutions.loaded || !offers.loaded);

  return (
    <Page title="Institutionen – BNE Angebotskatalog">
      <BackLink to="/">Zur Suche</BackLink>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : (
        <InstitutionGrid institutions={institutions.items} offers={offers.items} />
      )}
    </Page>
  );
};

export default InstitutionsPage;
