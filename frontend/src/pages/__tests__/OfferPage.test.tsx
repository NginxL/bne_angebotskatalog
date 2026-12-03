import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import OfferPage from '../OfferPage';
import { getAgent } from '../../api/agents';
import { getInstitution } from '../../api/institutions';
import { deleteOffer, getOffer } from '../../api/offers';
import { ApiError } from '../../api/request';
import type { Me } from '../../api/auth';
import { agent, institution, me, offer, renderWithProviders, session, uuid } from '../../test/utils';

jest.mock('../../api/agents');
jest.mock('../../api/institutions');
jest.mock('../../api/offers');

const getOfferMock = jest.mocked(getOffer);
const getInstitutionMock = jest.mocked(getInstitution);
const getAgentMock = jest.mocked(getAgent);
const deleteOfferMock = jest.mocked(deleteOffer);

const FULL_OFFER = offer({
  id: uuid(4),
  institution_id: uuid(1),
  agent_id: uuid(1),
  image_url: '/public/offer.png',
  offer_type: 'exkursion',
  name: 'Führung Artenschutz',
  timeframe_duration_minutes: 120,
  timeframe_recurrence_interval: 2,
  timeframe_recurrence_unit: 'woche',
  timeframe_note: 'nur vormittags',
  cost_type: 'paid',
  cost_amount: 3.5,
  cost_unit: 'pro Person',
  cost_note: 'Schulklassen ermäßigt',
  min_participants: 10,
  max_participants: 30,
  locations: ['bei_uns', 'dritter_ort'],
  target_groups: ['grundschulkinder', 'lehrkräfte'],
  sdgs: [15, 4],
  address: { ...institution().address, id: uuid(9), address_street: 'Zooallee 2' },
  link: { id: uuid(2), link_type: 'website', value: 'https://zoo.example.org/fuehrung' },
});

const renderPage = (route = `/angebote/${uuid(4)}`, user?: Me) =>
  renderWithProviders(
    <Routes>
      <Route path="/angebote/:id" element={<OfferPage />} />
      <Route path="/institutionen/:id" element={<p>Institutionsseite</p>} />
    </Routes>,
    { route, preloadedState: { auth: { config: null, session: user ? session({ user }) : null } } },
  );

const facts = () =>
  Object.fromEntries(
    within(screen.getByRole('region', { name: 'Auf einen Blick' }))
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );

beforeEach(() => {
  jest.resetAllMocks();
  getOfferMock.mockResolvedValue(FULL_OFFER);
  getInstitutionMock.mockResolvedValue(institution({ name: 'Zoo', logo_url: '/public/zoo.png' }));
  getAgentMock.mockResolvedValue(agent());
});

test('shows everything about the offer', async () => {
  renderPage();

  expect(screen.getByRole('status', { name: 'Wird geladen' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { level: 1, name: 'Führung Artenschutz' })).toBeInTheDocument();
  expect(document.title).toBe('Führung Artenschutz – BNE Angebotskatalog');
  expect(screen.getByText('Exkursion')).toBeInTheDocument();
  expect(document.querySelector('img')).toHaveAttribute('src', '/public/offer.png');
  expect(facts()).toEqual({
    Dauer: '2 Stunden',
    Rhythmus: 'alle 2 Wochen',
    'Zeitlicher Hinweis': 'nur vormittags',
    Kosten: '3,50 € pro PersonSchulklassen ermäßigt',
    Teilnehmende: '10–30 Personen',
    Ort: 'Bei uns, An einem dritten Ort',
    Zielgruppen: 'GrundschulkinderLehrkräfte',
    Adresse: 'Zooallee 239104 MagdeburgBarrierefrei zugänglich',
    'Mehr erfahren': 'zoo.example.org/fuehrung',
  });
  const sdgs = screen.getByRole('list', { name: 'Nachhaltigkeitsziele' });
  expect(within(sdgs).getAllByRole('img')[0]).toHaveAccessibleName('SDG 4: Hochwertige Bildung');

  expect(await screen.findByRole('link', { name: 'Zu Zoo' })).toHaveAttribute('href', `/institutionen/${uuid(1)}`);
  expect(screen.queryByText(/ein Angebot von/)).not.toBeInTheDocument();
  expect(screen.getByText('Zoo').previousElementSibling).toHaveAttribute('src', '/public/zoo.png');
  const contact = await screen.findByRole('region', { name: 'Ansprechperson' });
  expect(within(contact).getByRole('heading', { name: 'Anna Beispiel' })).toBeInTheDocument();
  expect(getOfferMock).toHaveBeenCalledWith(uuid(4));
  expect(getInstitutionMock).toHaveBeenCalledWith(uuid(1));
  expect(getAgentMock).toHaveBeenCalledWith(uuid(1), undefined);
});

test('leaves out what the offer does not have', async () => {
  getOfferMock.mockResolvedValue(offer({ id: uuid(4) }));
  getInstitutionMock.mockResolvedValue(institution({ name: 'Zoo' }));

  renderPage();

  expect(await screen.findByRole('heading', { level: 1, name: 'Kompost-Workshop' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Zur Institution' })).toBeInTheDocument();
  await screen.findByRole('link', { name: 'Zu Zoo' });
  expect(screen.getByText('Zoo').previousElementSibling).toHaveAttribute('aria-hidden', 'true');
  expect(facts()).toEqual({ Dauer: '1 Stunde 30 Minuten', Kosten: 'Kostenlos', Teilnehmende: '5–25 Personen' });
  expect(screen.queryByRole('region', { name: 'Nachhaltigkeitsziele' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Ansprechperson' })).not.toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
  expect(getAgentMock).not.toHaveBeenCalled();
});

test('a logged-in user loads the contact with their token', async () => {
  renderPage(`/angebote/${uuid(4)}`, me());
  await screen.findByRole('region', { name: 'Ansprechperson' });
  expect(getAgentMock).toHaveBeenCalledWith(uuid(1), 'access-token');
});

test.each(['/angebote/x', '/angebote/-3'])('%s is not found without a request', (route) => {
  renderPage(route);
  expect(screen.getByText('Dieses Angebot gibt es nicht.')).toBeInTheDocument();
  expect(getOfferMock).not.toHaveBeenCalled();
});

test('an unknown id is not found', async () => {
  getOfferMock.mockRejectedValue(new ApiError(404, 'Not Found', 'Offer not found'));
  renderPage(`/angebote/${uuid(99)}`);
  expect(await screen.findByText('Dieses Angebot gibt es nicht.')).toBeInTheDocument();
});

test('other load errors are shown', async () => {
  getOfferMock.mockRejectedValue(new TypeError('Failed to fetch'));
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('Das Angebot konnte nicht geladen werden.');
});

describe('edit controls', () => {
  const waitForPage = async () => {
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(getAgentMock).toHaveBeenCalled());
    await screen.findByRole('region', { name: 'Ansprechperson' });
  };

  test.each([
    ['anonymous', undefined],
    ['an agent of another institution', me({ agent_id: uuid(9), institution_id: uuid(2) })],
  ])('%s sees none', async (_name, user) => {
    renderPage(`/angebote/${uuid(4)}`, user);
    await waitForPage();
    expect(screen.queryByRole('link', { name: 'Bearbeiten' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Angebot löschen' })).not.toBeInTheDocument();
  });

  test.each([
    ['an agent of the institution', me()],
    ['the redaktion', me({ is_redaktion: true, agent_id: null, institution_id: null })],
  ])('%s may edit and delete', async (_name, user) => {
    deleteOfferMock.mockResolvedValue(undefined);
    renderPage(`/angebote/${uuid(4)}`, user);
    await waitForPage();
    expect(screen.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute('href', `/angebote/${uuid(4)}/bearbeiten`);

    fireEvent.click(screen.getByRole('button', { name: 'Angebot löschen' }));
    const dialog = screen.getByRole('alertdialog', { name: '„Führung Artenschutz“ löschen?' });
    expect(dialog).toHaveTextContent('Das lässt sich nicht rückgängig machen.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Angebot löschen' }));

    expect(await screen.findByText('Institutionsseite')).toBeInTheDocument();
    expect(deleteOfferMock).toHaveBeenCalledWith(uuid(4), 'access-token');
  });

  test('a failed delete is shown', async () => {
    deleteOfferMock.mockRejectedValue(new ApiError(500, 'Error', 'Internal server error'));
    renderPage(`/angebote/${uuid(4)}`, me());
    await waitForPage();

    fireEvent.click(screen.getByRole('button', { name: 'Angebot löschen' }));
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Angebot löschen' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Der Server hat einen Fehler gemeldet.');
  });
});
