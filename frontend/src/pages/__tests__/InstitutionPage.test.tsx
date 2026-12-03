import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import InstitutionPage from '../InstitutionPage';
import { getAgents } from '../../api/agents';
import { deleteInstitution, getInstitution } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import type { Me } from '../../api/auth';
import { agent, institution, me, offer, renderWithProviders, session, uuid } from '../../test/utils';

jest.mock('../../api/agents');
jest.mock('../../api/institutions');
jest.mock('../../api/offers');

const getInstitutionMock = jest.mocked(getInstitution);
const getOffersMock = jest.mocked(getOffers);
const getAgentsMock = jest.mocked(getAgents);
const deleteInstitutionMock = jest.mocked(deleteInstitution);

const REDAKTION = me({ is_redaktion: true, roles: ['redaktion'], agent_id: null, institution_id: null });

const renderPage = (route = `/institutions/${uuid(1)}`, user?: Me) =>
  renderWithProviders(
    <Routes>
      <Route path="/institutions/:id" element={<InstitutionPage />} />
      <Route path="/" element={<p>Startseite</p>} />
    </Routes>,
    { route, preloadedState: { auth: { config: null, session: user ? session({ user }) : null } } },
  );

/** Wait until institution, offers and agents are on screen. */
const loaded = async () => {
  await screen.findByRole('heading', { level: 1, name: 'Umweltverein' });
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
};

beforeEach(() => {
  jest.resetAllMocks();
  getInstitutionMock.mockResolvedValue(
    institution({ link: { id: uuid(3), link_type: 'website', value: 'https://umwelt.example.org' } }),
  );
  getOffersMock.mockResolvedValue([offer({ id: uuid(5) }), offer({ id: uuid(6), name: 'Baumpflanzaktion' })]);
  getAgentsMock.mockResolvedValue([agent()]);
});

test('shows the institution with address, link, offers and agents', async () => {
  renderPage();

  expect(screen.getByRole('status', { name: 'Wird geladen' })).toBeInTheDocument();
  await loaded();
  expect(document.title).toBe('Umweltverein – BNE Angebotskatalog');
  expect(screen.getByText('Verein')).toBeInTheDocument();
  expect(screen.getByText('Ein Verein')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Logo von Umweltverein' })).toBeInTheDocument();
  expect(screen.getByText('Gartenweg 1')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'umwelt.example.org' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Alle Institutionen' })).toHaveAttribute('href', '/institutions');

  const offers = screen.getByRole('region', { name: 'Angebote' });
  // The cards explain themselves; the heading is only for screen readers
  expect(within(offers).getByRole('heading', { level: 2, name: 'Angebote' })).toHaveClass('sr-only');
  expect(within(offers).getByRole('link', { name: 'Baumpflanzaktion' })).toHaveAttribute('href', `/offers/${uuid(6)}`);
  expect(within(screen.getByRole('region', { name: 'Ansprechpersonen' })).getByRole('heading', { level: 2 })).not.toHaveClass(
    'sr-only',
  );
  const agents = screen.getByRole('region', { name: 'Ansprechpersonen' });
  expect(within(agents).getByRole('heading', { name: 'Anna Beispiel' })).toBeInTheDocument();

  expect(getInstitutionMock).toHaveBeenCalledWith(uuid(1));
  expect(getOffersMock).toHaveBeenCalledWith({ institution_id: uuid(1) });
  expect(getAgentsMock).toHaveBeenCalledWith({ institution_id: uuid(1) }, undefined);
});

test('a logged-in user loads the agents with their token', async () => {
  renderPage(`/institutions/${uuid(1)}`, me());
  await loaded();
  expect(getAgentsMock).toHaveBeenCalledWith({ institution_id: uuid(1) }, 'access-token');
});

test('says so when there are no offers or agents', async () => {
  getOffersMock.mockResolvedValue([]);
  getAgentsMock.mockResolvedValue([]);

  renderPage();
  await loaded();

  expect(screen.getByText('Noch keine Angebote.')).toBeInTheDocument();
  expect(screen.getByText('Keine Ansprechpersonen eingetragen.')).toBeInTheDocument();
});

test('shows failed offers and agents in their sections', async () => {
  getOffersMock.mockRejectedValue(new ApiError(500, 'Error', 'Internal server error'));
  getAgentsMock.mockRejectedValue(new TypeError('Failed to fetch'));

  renderPage();
  await loaded();

  expect(within(screen.getByRole('region', { name: 'Angebote' })).getByRole('alert')).toHaveTextContent(
    'Die Angebote konnten nicht geladen werden.',
  );
  expect(within(screen.getByRole('region', { name: 'Ansprechpersonen' })).getByRole('alert')).toHaveTextContent(
    'Der Server ist nicht erreichbar.',
  );
});

test.each(['/institutions/abc', '/institutions/0'])('%s is not found without a request', (route) => {
  renderPage(route);
  expect(screen.getByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  expect(getInstitutionMock).not.toHaveBeenCalled();
});

test('an unknown id is not found', async () => {
  getInstitutionMock.mockRejectedValue(new ApiError(404, 'Not Found', 'Institution not found'));
  renderPage(`/institutions/${uuid(99)}`);
  expect(await screen.findByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
});

test('other load errors are shown', async () => {
  getInstitutionMock.mockRejectedValue(new ApiError(500, 'Error', 'Internal server error'));
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('Die Institution konnte nicht geladen werden.');
});

describe('edit controls', () => {
  test.each([
    ['anonymous', undefined],
    ['an outsider', me({ agent_id: null, institution_id: null })],
    ['an agent of another institution', me({ agent_id: uuid(9), institution_id: uuid(2) })],
  ])('%s sees none', async (_name, user) => {
    renderPage(`/institutions/${uuid(1)}`, user);
    await loaded();
    expect(screen.queryByRole('link', { name: 'Bearbeiten' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Neues Angebot' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Institution löschen' })).not.toBeInTheDocument();
  });

  test('an agent of the institution may edit and add offers, not delete', async () => {
    renderPage(`/institutions/${uuid(1)}`, me());
    await loaded();
    const edit = screen.getByRole('link', { name: 'Bearbeiten' });
    expect(edit).toHaveAttribute('href', `/institutions/${uuid(1)}/edit`);
    // On one line with the back link
    expect(edit.closest('div.justify-between')).toContainElement(screen.getByRole('link', { name: 'Alle Institutionen' }));
    // "Neues Angebot" is a card after the offers
    const cards = within(screen.getByRole('region', { name: 'Angebote' })).getAllByRole('listitem');
    expect(cards).toHaveLength(3);
    expect(within(cards[2]).getByRole('link', { name: 'Neues Angebot' })).toHaveAttribute(
      'href',
      `/institutions/${uuid(1)}/offers/new`,
    );
    expect(screen.queryByRole('link', { name: 'Neue Ansprechperson' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Institution löschen' })).not.toBeInTheDocument();
  });

  test('an editor of an institution without offers gets only the "Neues Angebot" card', async () => {
    getOffersMock.mockResolvedValue([]);
    renderPage(`/institutions/${uuid(1)}`, me());
    await loaded();
    expect(screen.queryByText('Noch keine Angebote.')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Angebote' })).getByRole('link', { name: 'Neues Angebot' })).toBeInTheDocument();
  });

  test('the redaktion may add agents, also to an institution without any', async () => {
    getAgentsMock.mockResolvedValue([]);
    renderPage(`/institutions/${uuid(1)}`, REDAKTION);
    await loaded();
    expect(screen.queryByText('Keine Ansprechpersonen eingetragen.')).not.toBeInTheDocument();
    const agents = screen.getByRole('region', { name: 'Ansprechpersonen' });
    expect(within(agents).getByRole('link', { name: 'Neue Ansprechperson' })).toHaveAttribute(
      'href',
      `/institutions/${uuid(1)}/agents/new`,
    );
  });

  test('the redaktion may delete after confirming, then goes to the start page', async () => {
    deleteInstitutionMock.mockResolvedValue(undefined);
    renderPage(`/institutions/${uuid(1)}`, REDAKTION);
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Institution löschen' }));

    const dialog = screen.getByRole('alertdialog', { name: '„Umweltverein“ löschen?' });
    expect(within(dialog).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Angebot „Kompost-Workshop“',
      'Angebot „Baumpflanzaktion“',
      'Ansprechperson Anna Beispiel',
    ]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Institution löschen' }));
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(deleteInstitutionMock).toHaveBeenCalledWith(uuid(1), 'access-token');
  });

  test('nothing happens when the redaktion cancels', async () => {
    renderPage(`/institutions/${uuid(1)}`, REDAKTION);
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Institution löschen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(deleteInstitutionMock).not.toHaveBeenCalled();
  });

  test('a failed delete is shown in the dialog', async () => {
    deleteInstitutionMock.mockRejectedValue(new ApiError(403, 'Forbidden', 'Not allowed to edit this institution'));
    getAgentsMock.mockRejectedValue(new ApiError(500, 'Error'));
    renderPage(`/institutions/${uuid(1)}`, REDAKTION);
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Institution löschen' }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Dabei werden auch alle Angebote und Ansprechpersonen der Institution gelöscht.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Institution löschen' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Sie dürfen diese Institution nicht bearbeiten.');
    expect(within(dialog).getByRole('button', { name: 'Institution löschen' })).toBeEnabled();
  });

  test('an institution without offers and agents says so', async () => {
    getOffersMock.mockResolvedValue([]);
    getAgentsMock.mockResolvedValue([]);
    renderPage(`/institutions/${uuid(1)}`, REDAKTION);
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Institution löschen' }));

    expect(screen.getByRole('alertdialog')).toHaveTextContent('Die Institution hat keine Angebote und keine Ansprechpersonen.');
  });
});
