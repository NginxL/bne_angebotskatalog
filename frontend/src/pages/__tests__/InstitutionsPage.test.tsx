import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import InstitutionsPage from '../InstitutionsPage';
import { getInstitutions } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import { institution, offer, renderWithProviders, uuid } from '../../test/utils';

jest.mock('../../api/institutions');
jest.mock('../../api/offers');

const getInstitutionsMock = jest.mocked(getInstitutions);
const getOffersMock = jest.mocked(getOffers);

const renderPage = (route = '/institutionen') =>
  renderWithProviders(
    <Routes>
      <Route path="/institutionen" element={<InstitutionsPage />} />
    </Routes>,
    { route },
  );

beforeEach(() => {
  jest.resetAllMocks();
  getInstitutionsMock.mockResolvedValue([
    institution({ id: uuid(1), name: 'Zoo', institution_type: 'städtisches_unternehmen' }),
    institution({ id: uuid(2), name: 'Gartenverein', institution_type: 'verein' }),
  ]);
  getOffersMock.mockResolvedValue([offer({ id: uuid(1), institution_id: uuid(1) })]);
});

test('lists all institutions, without a heading or a filter', async () => {
  renderPage();

  expect(screen.getByRole('status', { name: 'Wird geladen' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { level: 3, name: 'Gartenverein' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Zoo' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(document.title).toBe('Institutionen – BNE Angebotskatalog');
});

test('links back to the search', async () => {
  renderPage();

  expect(screen.getByRole('link', { name: 'Zur Suche' })).toHaveAttribute('href', '/');
  await screen.findByRole('heading', { level: 3, name: 'Zoo' });
});

test('an old type parameter in the URL is ignored', async () => {
  renderPage('/institutionen?typ=verein');

  expect(await screen.findByRole('heading', { level: 3, name: 'Zoo' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Gartenverein' })).toBeInTheDocument();
});

test('shows the backend error', async () => {
  getInstitutionsMock.mockRejectedValue(new ApiError(500, 'Internal Server Error', 'Internal server error'));

  renderPage();

  expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
});
