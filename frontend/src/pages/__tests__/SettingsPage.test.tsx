import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { SettingsPage } from '../SettingsPage';
import { getAgent, getAgents, updateAgent } from '../../api/agents';
import { getAuthConfig } from '../../api/auth';
import { getInstitutions } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import { agent, authConfig, currentLocation, institution, me, offer, renderRoutes, uuid } from '../../test/utils';

jest.mock('../../api/auth');
jest.mock('../../api/agents');
jest.mock('../../api/institutions');
jest.mock('../../api/offers');

const REDAKTION = me({ is_redaktion: true, agent_id: null, institution_id: null });
const AGENT = me({ agent_id: uuid(1), institution_id: uuid(1) });
const ROUTES = { '/settings': <SettingsPage />, '/settings/:tab': <SettingsPage /> };

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getAuthConfig).mockResolvedValue(authConfig());
  jest.mocked(getInstitutions).mockResolvedValue([institution({ id: uuid(2), name: 'Zoo' }), institution({ id: uuid(1) })]);
  jest.mocked(getOffers).mockResolvedValue([]);
  jest.mocked(getAgents).mockResolvedValue([]);
  jest.mocked(getAgent).mockResolvedValue(agent());
});

const open = async (route: string, user = REDAKTION) => {
  const result = renderRoutes(ROUTES, route, user);
  await result.authLoaded();
  return result;
};

const tabs = () => within(screen.getByRole('navigation', { name: 'Bereiche der Verwaltung' }));
const currentTab = () => tabs().getByRole('link', { current: 'page' });

describe('tabs', () => {
  test('the redaktion has institutions, offers and agents; /settings opens the first', async () => {
    await open('/settings');
    await waitFor(() => expect(currentLocation()).toBe('/settings/institutions'));
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(within(tabs().getByRole('list')).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Institutionen', '/settings/institutions'],
      ['Angebote', '/settings/offers'],
      ['Ansprechpersonen', '/settings/agents'],
    ]);
    expect(currentTab()).toHaveTextContent('Institutionen');
    expect(document.title).toBe('Institutionen – Verwaltung – BNE Angebotskatalog');
    await screen.findByRole('list', { name: 'Institutionen' });
  });

  test('an agent gets only their profile, without tabs; /settings opens it', async () => {
    await open('/settings', AGENT);
    await waitFor(() => expect(currentLocation()).toBe('/settings/profile'));
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Mein Profil' })).toHaveClass('sr-only');
    expect(document.title).toBe('Mein Profil – BNE Angebotskatalog');
    expect(await screen.findByRole('textbox', { name: 'Vorname' })).toHaveValue('Anna');
  });

  test('clicking a tab changes the URL and the content', async () => {
    jest.mocked(getOffers).mockResolvedValue([offer()]);
    await open('/settings/institutions');
    await screen.findByRole('list', { name: 'Institutionen' });

    expect(tabs().getByRole('link', { name: 'Neue Institution' })).toBeInTheDocument();

    fireEvent.click(tabs().getByRole('link', { name: 'Angebote' }));
    expect(currentLocation()).toBe('/settings/offers');
    expect(currentTab()).toHaveTextContent('Angebote');
    expect(tabs().queryByRole('link', { name: 'Neue Institution' })).not.toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Angebote' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Institutionen' })).not.toBeInTheDocument();
  });

  test.each([
    ['an unknown tab', '/settings/unknown', REDAKTION, '/settings/institutions'],
    ["an agent's tab for the redaktion", '/settings/profile', REDAKTION, '/settings/institutions'],
    ['a redaktion tab for an agent', '/settings/agents', AGENT, '/settings/profile'],
    ['the former institution tab', '/settings/institution', AGENT, '/settings/profile'],
    ['the former offers tab of an agent', '/settings/offers', AGENT, '/settings/profile'],
  ])('%s opens the first tab', async (_name, route, user, expected) => {
    await open(route, user);
    await waitFor(() => expect(currentLocation()).toBe(expected));
    await waitFor(() => expect(getInstitutions).toHaveBeenCalled());
  });

  test('a user without agent row can edit nothing and gets no tabs', async () => {
    await open('/settings/profile', me({ agent_id: null, institution_id: null }));
    expect(screen.getByText(/Ihr Konto ist keiner Institution zugeordnet/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(currentLocation()).toBe('/settings/profile');
  });
});

describe('redaktion', () => {
  test('sees all institutions by name with their actions', async () => {
    await open('/settings/institutions');
    // The link sits in the tab bar, after the tabs
    const newInstitution = tabs().getByRole('link', { name: 'Neue Institution' });
    expect(newInstitution).toHaveAttribute('href', '/institutions/new');
    expect(tabs().getByRole('list').nextElementSibling).toBe(newInstitution);
    expect(screen.queryByText(/Als Redaktion können Sie/)).not.toBeInTheDocument();
    const rows = within(await screen.findByRole('list', { name: 'Institutionen' })).getAllByRole('listitem');
    expect(rows.map((row) => within(row).getAllByRole('link')[0].textContent)).toEqual(['Umweltverein', 'Zoo']);
    expect(within(rows[0]).getByRole('link', { name: 'Umweltverein' })).toHaveAttribute('href', `/institutions/${uuid(1)}`);
    const actions = within(rows[1]);
    expect(actions.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute('href', `/institutions/${uuid(2)}/edit`);
    expect(actions.getByRole('link', { name: 'Angebot' })).toHaveAttribute('href', `/institutions/${uuid(2)}/offers/new`);
    expect(actions.getByRole('link', { name: 'Ansprechperson' })).toHaveAttribute('href', `/institutions/${uuid(2)}/agents/new`);
    expect(rows[1]).toHaveTextContent('(Verein)');
  });

  test('without institutions is told so', async () => {
    jest.mocked(getInstitutions).mockResolvedValue([]);
    await open('/settings/institutions');
    expect(await screen.findByText('Noch keine Institutionen.')).toBeInTheDocument();
  });

  test('a load error shows in the tab, below the tabs', async () => {
    jest.mocked(getInstitutions).mockRejectedValue(new ApiError(500, 'Error'));
    await open('/settings/institutions');
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Institutionen konnten nicht geladen werden.');
    expect(currentTab()).toHaveTextContent('Institutionen');
  });

  test('sees all offers by name with their institution', async () => {
    jest.mocked(getOffers).mockResolvedValue([
      offer({ id: uuid(3), name: 'Zoo-Führung', institution_id: uuid(2) }),
      offer({ id: uuid(4), name: 'Apfelernte', institution_id: uuid(9) }),
      offer({ id: uuid(5) }),
    ]);
    await open('/settings/offers');
    const rows = within(await screen.findByRole('list', { name: 'Angebote' })).getAllByRole('listitem');
    expect(getOffers).toHaveBeenCalledWith();
    expect(rows.map((row) => row.textContent)).toEqual([
      'Apfelernte (Workshop)Unbekannte InstitutionBearbeiten',
      'Kompost-Workshop (Workshop)UmweltvereinBearbeiten',
      'Zoo-Führung (Workshop)ZooBearbeiten',
    ]);
    expect(within(rows[2]).getByRole('link', { name: 'Zoo-Führung' })).toHaveAttribute('href', `/offers/${uuid(3)}`);
    expect(within(rows[2]).getByRole('link', { name: 'Zoo-Führung bearbeiten' })).toHaveAttribute('href', `/offers/${uuid(3)}/edit`);
    expect(screen.queryByRole('link', { name: 'Neues Angebot' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Neue Institution' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Neue Angebote legen Sie unter/)).not.toBeInTheDocument();
  });

  test('without offers is told so', async () => {
    await open('/settings/offers');
    expect(await screen.findByText('Noch keine Angebote.')).toBeInTheDocument();
  });

  test('a failing offer list is shown', async () => {
    jest.mocked(getOffers).mockRejectedValue(new ApiError(500, 'Error'));
    await open('/settings/offers');
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Angebote konnten nicht geladen werden.');
  });

  test('sees all agents with their institution', async () => {
    jest.mocked(getAgents).mockResolvedValue([
      agent({ id: uuid(3) }),
      agent({ id: uuid(4), first_name: 'Ben', last_name: 'Muster', email: 'ben@example.org', institution_id: uuid(9) }),
    ]);
    await open('/settings/agents');
    const rows = within(await screen.findByRole('list', { name: 'Ansprechpersonen' })).getAllByRole('listitem');
    expect(getAgents).toHaveBeenCalledWith({}, 'access-token');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Anna Beispiel (anna@example.org)UmweltvereinBearbeiten',
      'Ben Muster (ben@example.org)Unbekannte InstitutionBearbeiten',
    ]);
    expect(within(rows[0]).getByRole('link', { name: 'Umweltverein' })).toHaveAttribute('href', `/institutions/${uuid(1)}`);
    expect(within(rows[1]).getByRole('link', { name: 'Ben Muster bearbeiten' })).toHaveAttribute('href', `/agents/${uuid(4)}/edit`);
    expect(screen.queryByRole('link', { name: 'Neue Institution' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Neue Ansprechpersonen legen Sie unter/)).not.toBeInTheDocument();
  });

  test('without agents is told so', async () => {
    await open('/settings/agents');
    expect(await screen.findByText('Noch keine Ansprechpersonen.')).toBeInTheDocument();
  });
});

describe('agent', () => {
  test('edits their profile and stays there', async () => {
    jest.mocked(updateAgent).mockResolvedValue(agent({ phone: null }));
    await open('/settings/profile', AGENT);
    expect(await screen.findByRole('textbox', { name: 'E-Mail-Adresse' })).toHaveAttribute('readonly');
    expect(getAgent).toHaveBeenCalledWith(uuid(1), 'access-token');

    fireEvent.change(screen.getByRole('textbox', { name: 'Telefon' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    expect(await screen.findByText('Die Änderungen sind gespeichert.')).toBeInTheDocument();
    expect(currentLocation()).toBe('/settings/profile');
    expect(updateAgent).toHaveBeenCalledWith(
      uuid(1),
      { first_name: 'Anna', last_name: 'Beispiel', phone: null, link: null },
      'access-token',
    );
    expect(screen.getByRole('textbox', { name: 'Telefon' })).toHaveValue('');
    expect(getAgent).toHaveBeenCalledTimes(1);
  });

  test('a missing profile is shown on the page', async () => {
    jest.mocked(getAgent).mockRejectedValue(new ApiError(404, 'Not Found', 'Agent not found'));
    await open('/settings/profile', AGENT);
    expect(await screen.findByRole('alert')).toHaveTextContent('Diese Ansprechperson gibt es nicht.');
    expect(screen.getByRole('heading', { level: 1, name: 'Mein Profil' })).toBeInTheDocument();
  });

  test("a profile whose institution isn't listed is shown on the page", async () => {
    jest.mocked(getAgent).mockResolvedValue(agent({ institution_id: uuid(8) }));
    await open('/settings/profile', AGENT);
    expect(await screen.findByRole('alert')).toHaveTextContent('Diese Institution gibt es nicht.');
  });
});
