import { screen, within } from '@testing-library/react';
import { ManagementPage } from '../ManagementPage';
import { getAuthConfig } from '../../api/auth';
import { getInstitution, getInstitutions } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import { authConfig, institution, me, offer, renderRoutes, uuid } from '../../test/utils';

jest.mock('../../api/auth');
jest.mock('../../api/institutions');
jest.mock('../../api/offers');

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getAuthConfig).mockResolvedValue(authConfig());
});

const open = async (user: ReturnType<typeof me>) => {
  const result = renderRoutes({ '/verwaltung': <ManagementPage /> }, '/verwaltung', user);
  await result.authLoaded();
};

test('the redaktion sees all institutions by name with their actions', async () => {
  jest.mocked(getInstitutions).mockResolvedValue([institution({ id: uuid(2), name: 'Zoo' }), institution({ id: uuid(1) })]);
  await open(me({ is_redaktion: true, agent_id: null, institution_id: null }));

  expect(await screen.findByRole('link', { name: 'Neue Institution' })).toHaveAttribute('href', '/institutionen/neu');
  expect(screen.getByRole('heading', { level: 1, name: 'Verwaltung' })).toBeInTheDocument();
  const rows = within(screen.getByRole('region', { name: 'Institutionen' })).getAllByRole('listitem');
  expect(rows.map((row) => within(row).getAllByRole('link')[0].textContent)).toEqual(['Umweltverein', 'Zoo']);
  const actions = within(rows[1]);
  expect(actions.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute('href', `/institutionen/${uuid(2)}/bearbeiten`);
  expect(actions.getByRole('link', { name: 'Angebot' })).toHaveAttribute('href', `/institutionen/${uuid(2)}/angebote/neu`);
  expect(actions.getByRole('link', { name: 'Ansprechperson' })).toHaveAttribute('href', `/institutionen/${uuid(2)}/agenten/neu`);
  expect(document.title).toBe('Verwaltung – BNE Angebotskatalog');
});

test('an agent sees their institution, its offers and their profile', async () => {
  jest.mocked(getInstitution).mockResolvedValue(institution());
  jest.mocked(getOffers).mockResolvedValue([offer({ id: uuid(3) })]);
  await open(me({ agent_id: uuid(1), institution_id: uuid(1) }));

  expect(await screen.findByRole('link', { name: 'Mein Profil' })).toHaveAttribute('href', '/profil');
  const own = screen.getByRole('region', { name: 'Meine Institution' });
  expect(within(own).getByRole('link', { name: 'Umweltverein' })).toHaveAttribute('href', `/institutionen/${uuid(1)}`);
  expect(within(own).getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute('href', `/institutionen/${uuid(1)}/bearbeiten`);
  const offers = screen.getByRole('region', { name: 'Angebote' });
  expect(within(offers).getByRole('link', { name: 'Neues Angebot' })).toHaveAttribute('href', `/institutionen/${uuid(1)}/angebote/neu`);
  expect(within(offers).getByRole('link', { name: 'Kompost-Workshop bearbeiten' })).toHaveAttribute(
    'href',
    `/angebote/${uuid(3)}/bearbeiten`,
  );
  expect(getOffers).toHaveBeenCalledWith({ institution_id: uuid(1) });
});

test('an agent without offers is told so', async () => {
  jest.mocked(getInstitution).mockResolvedValue(institution());
  jest.mocked(getOffers).mockResolvedValue([]);
  await open(me({ agent_id: uuid(1), institution_id: uuid(1) }));
  expect(await screen.findByText('Noch keine Angebote.')).toBeInTheDocument();
});

test('a load error is shown', async () => {
  jest.mocked(getInstitutions).mockRejectedValue(new ApiError(500, 'Error'));
  await open(me({ is_redaktion: true }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Die Institutionen konnten nicht geladen werden.');
});

test('a user without agent row can edit nothing', async () => {
  await open(me({ agent_id: null, institution_id: null }));
  expect(screen.getByText(/Ihr Konto ist keiner Institution zugeordnet/)).toBeInTheDocument();
});
