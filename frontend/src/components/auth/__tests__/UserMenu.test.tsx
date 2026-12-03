import { fireEvent, screen, waitFor } from '@testing-library/react';
import { UserMenu } from '../UserMenu';
import { browser } from '../loginFlow';
import { getAuthConfig } from '../../../api/auth';
import { authConfig, me, renderWithProviders, session, uuid } from '../../../test/utils';

jest.mock('../../../api/auth');

const getAuthConfigMock = jest.mocked(getAuthConfig);

beforeEach(() => jest.resetAllMocks());

const renderMenu = (preloadedSession = null as ReturnType<typeof session> | null) =>
  renderWithProviders(<UserMenu />, {
    withAuth: true,
    preloadedState: { auth: { config: null, session: preloadedSession } },
  });

test('nothing while the config loads or when login is off', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig({ enabled: false }));
  const { container, store } = renderMenu();
  expect(container).toBeEmptyDOMElement();
  await waitFor(() => expect(store.getState().auth.config).not.toBeNull());
  expect(container).toBeEmptyDOMElement();
});

test('a login button when logged out', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  const assign = jest.spyOn(browser, 'assign').mockImplementation(() => {});
  renderMenu();

  fireEvent.click(await screen.findByRole('button', { name: 'Anmelden' }));

  await waitFor(() => expect(assign).toHaveBeenCalled());
});

test('the user and a logout button when logged in', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  const { store } = renderMenu(session({ user: me({ email: 'anna@example.org', is_redaktion: true }) }));

  expect(await screen.findByText('anna@example.org')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Verwaltung' })).toHaveAttribute('href', '/settings');
  expect(screen.queryByRole('link', { name: 'Mein Profil' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }));

  expect(store.getState().auth.session).toBeNull();
  expect(screen.getByRole('button', { name: 'Anmelden' })).toBeInTheDocument();
});

test('falls back to the username without an email', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  renderMenu(session({ user: me({ email: null, username: 'anna' }) }));
  expect(await screen.findByText('anna')).toBeInTheDocument();
});

test('an agent gets icon links to their profile and institution instead of "Verwaltung"', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  renderMenu(session({ user: me({ agent_id: uuid(1), institution_id: uuid(2) }) }));

  const profile = await screen.findByRole('link', { name: 'Mein Profil' });
  expect(profile).toHaveAttribute('href', '/settings/profile');
  expect(profile).toHaveTextContent('');
  const own = screen.getByRole('link', { name: 'Meine Institution' });
  expect(own).toHaveAttribute('href', `/institutions/${uuid(2)}`);
  expect(own).toHaveTextContent('');
  expect(screen.queryByRole('link', { name: 'Verwaltung' })).not.toBeInTheDocument();
});

test('a user who can edit nothing keeps "Verwaltung" (which explains why)', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  renderMenu(session({ user: me({ agent_id: null, institution_id: null }) }));
  expect(await screen.findByRole('link', { name: 'Verwaltung' })).toHaveAttribute('href', '/settings');
});
