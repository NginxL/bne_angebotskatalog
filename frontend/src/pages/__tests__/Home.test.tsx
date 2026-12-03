import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import Home from '../Home';
import { getInstitutions } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import { searchCatalog } from '../../api/search';
import { fetchOffers } from '../../store/slices/offersSlice';
import { LocationProbe } from '../../test/LocationProbe';
import { currentLocation, institution, offer, renderWithProviders, uuid } from '../../test/utils';

jest.mock('../../api/institutions');
jest.mock('../../api/offers');
jest.mock('../../api/search');

const getInstitutionsMock = jest.mocked(getInstitutions);
const getOffersMock = jest.mocked(getOffers);
const searchMock = jest.mocked(searchCatalog);

const renderHome = (route = '/') =>
  renderWithProviders(
    <>
      <Routes>
        <Route path="/" element={<Home />} />
      </Routes>
      <LocationProbe />
    </>,
    { route },
  );

beforeEach(() => {
  jest.resetAllMocks();
  getInstitutionsMock.mockResolvedValue([institution({ id: uuid(1), name: 'Zoo' })]);
  getOffersMock.mockResolvedValue([offer({ id: uuid(1), institution_id: uuid(1), name: 'Führung' })]);
});

test('without a query there is only the search and "Stöbern"', async () => {
  renderHome();

  expect(screen.getByRole('searchbox', { name: 'Angebote suchen' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Stöbern' })).toHaveAttribute('href', '/institutions');
  expect(screen.getByRole('heading', { level: 1, name: 'Angebote finden' })).toHaveClass('sr-only');
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
  expect(document.title).toBe('BNE Angebotskatalog');
  // the lists load already, so the first search needs no extra round trip
  await waitFor(() => expect(getOffersMock).toHaveBeenCalledTimes(1));
  expect(getInstitutionsMock).toHaveBeenCalledTimes(1);
  expect(searchMock).not.toHaveBeenCalled();
});

test('searching puts the query into the URL and shows the offers', async () => {
  searchMock.mockResolvedValue({ results: [{ offer_id: uuid(1), score: 1, reason: 'Grund' }] });
  renderHome();

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Ausflug' } });
  fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));

  expect(currentLocation()).toBe('/?search=Ausflug');
  expect(await screen.findByText('Grund')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Passende Angebote' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Stöbern' })).not.toBeInTheDocument();
  expect(searchMock).toHaveBeenCalledWith('Ausflug');
});

test('a new query drops the filters', async () => {
  searchMock.mockResolvedValue({ results: [{ offer_id: uuid(1), score: 1, reason: 'Grund' }] });
  renderHome('/?search=Zoo&type=kino');
  await screen.findByText(/Keine Angebote passen/);

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Wald' } });
  fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));

  expect(currentLocation()).toBe('/?search=Wald');
});

test('a query in the URL fills the search box and searches', async () => {
  searchMock.mockResolvedValue({ results: [] });
  renderHome('/?search=%20Kino%20');

  expect(screen.getByRole('searchbox')).toHaveValue('Kino');
  await waitFor(() => expect(searchMock).toHaveBeenCalledWith('Kino'));
  expect(await screen.findByText(/Keine passenden Angebote gefunden/)).toBeInTheDocument();
});

test('waits for the lists before showing results', () => {
  getOffersMock.mockReturnValue(new Promise(() => {}));
  renderHome('/?search=Kino');
  expect(screen.getByRole('status', { name: 'Wird geladen' })).toBeInTheDocument();
  expect(searchMock).not.toHaveBeenCalled();
});

test('a refetch keeps showing the results', async () => {
  searchMock.mockResolvedValue({ results: [{ offer_id: uuid(1), score: 1, reason: 'Grund' }] });
  const { store } = renderHome('/?search=Zoo');
  await screen.findByText('Grund');

  getOffersMock.mockReturnValue(new Promise(() => {}));
  await act(async () => {
    void store.dispatch(fetchOffers());
  });

  expect(screen.getByText('Grund')).toBeInTheDocument();
  expect(searchMock).toHaveBeenCalledTimes(1);
});

test('shows the backend error', async () => {
  getOffersMock.mockRejectedValue(new ApiError(500, 'Internal Server Error', 'Internal server error'));

  renderHome('/?search=Kino');

  expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
});
