import { fireEvent, screen, waitFor } from '@testing-library/react';
import { UserMenu } from '../UserMenu';
import { browser } from '../loginFlow';
import { getAuthConfig } from '../../../api/auth';
import { authConfig, me, renderWithProviders, session } from '../../../test/utils';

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
  const { store } = renderMenu(session({ user: me({ email: 'anna@example.org' }) }));

  expect(await screen.findByText('anna@example.org')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Verwaltung' })).toHaveAttribute('href', '/verwaltung');
  fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }));

  expect(store.getState().auth.session).toBeNull();
  expect(screen.getByRole('button', { name: 'Anmelden' })).toBeInTheDocument();
});

test('falls back to the username without an email', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  renderMenu(session({ user: me({ email: null, username: 'anna' }) }));
  expect(await screen.findByText('anna')).toBeInTheDocument();
});
