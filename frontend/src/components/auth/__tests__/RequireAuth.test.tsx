import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { RequireAuth } from '../RequireAuth';
import { browser } from '../loginFlow';
import { getAuthConfig } from '../../../api/auth';
import { authConfig, currentLocation, me, renderRoutes, renderWithProviders, session, uuid } from '../../../test/utils';
import { UserMenu } from '../UserMenu';
import { loggedOut } from '../../../store/slices/authSlice';

jest.mock('../../../api/auth');

const getAuthConfigMock = jest.mocked(getAuthConfig);

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

const renderGuarded = (options: { loggedIn?: ReturnType<typeof me>; allowed?: (user: ReturnType<typeof me>) => boolean } = {}) =>
  renderWithProviders(
    <StrictMode>
      <RequireAuth allowed={options.allowed}>
        <p>Geheimes Formular</p>
      </RequireAuth>
    </StrictMode>,
    {
      withAuth: true,
      route: `/institutionen/${uuid(3)}/bearbeiten`,
      preloadedState: { auth: { config: null, session: options.loggedIn ? session({ user: options.loggedIn }) : null } },
    },
  );

const configLoaded = (store: ReturnType<typeof renderGuarded>['store']) =>
  waitFor(() => expect(store.getState().auth.config).not.toBeNull());

test('logged out, it starts one login that returns to the requested path', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  const assign = jest.spyOn(browser, 'assign').mockImplementation(() => {});

  const { store } = renderGuarded();

  expect(screen.getByRole('status', { name: 'Weiterleitung zur Anmeldung' })).toBeInTheDocument();
  await configLoaded(store);
  await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
  expect(assign.mock.calls[0][0]).toMatch(/^https:\/\/auth\.example\.org\/application\/o\/authorize\/\?/);
  expect(JSON.parse(sessionStorage.getItem('bne.login')!).returnTo).toBe(`/institutionen/${uuid(3)}/bearbeiten`);
  expect(screen.queryByText('Geheimes Formular')).not.toBeInTheDocument();
});

test('shows a login that cannot start', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig({ client_id: null }));

  const { store } = renderGuarded();

  await configLoaded(store);
  expect(await screen.findByRole('alert')).toHaveTextContent('Die Anmeldung ist nicht eingerichtet.');
});

test('falls back to a generic message for other login errors', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  jest.spyOn(crypto.subtle, 'digest').mockRejectedValueOnce(new Error('kaputt'));

  const { store } = renderGuarded();

  await configLoaded(store);
  expect(await screen.findByRole('alert')).toHaveTextContent('Die Anmeldung ist fehlgeschlagen.');
});

test('without login settings it says nothing can be edited', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig({ enabled: false }));

  const { store } = renderGuarded();

  await configLoaded(store);
  expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
  expect(screen.getByText(/Die Anmeldung ist nicht eingerichtet/)).toBeInTheDocument();
});

test('logged in, it shows the children', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());

  const { store } = renderGuarded({ loggedIn: me() });

  expect(screen.getByText('Geheimes Formular')).toBeInTheDocument();
  await configLoaded(store);
});

test('a function child gets the session', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());

  const { store } = renderWithProviders(<RequireAuth>{(current) => <p>Token {current.token}</p>}</RequireAuth>, {
    withAuth: true,
    preloadedState: { auth: { config: null, session: session() } },
  });

  expect(screen.getByText('Token access-token')).toBeInTheDocument();
  await configLoaded(store);
});

test('logged in with the right, it shows the children', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());

  const { store } = renderGuarded({ loggedIn: me({ is_redaktion: true }), allowed: (user) => user.is_redaktion });

  expect(screen.getByText('Geheimes Formular')).toBeInTheDocument();
  await configLoaded(store);
});

test('logged in without the right, it shows the 403 page', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());

  const { store } = renderGuarded({ loggedIn: me(), allowed: (user) => user.is_redaktion });

  expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
  expect(screen.getByText('Dafür fehlt Ihnen die Berechtigung.')).toBeInTheDocument();
  expect(screen.queryByText('Geheimes Formular')).not.toBeInTheDocument();
  await configLoaded(store);
});

test('logging out on a guarded page goes to the start page without a new login', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  const assign = jest.spyOn(browser, 'assign').mockImplementation(() => {});
  const { authLoaded } = renderRoutes(
    {
      '/verwaltung': (
        <>
          <UserMenu />
          <RequireAuth>
            <p>Geheimes Formular</p>
          </RequireAuth>
        </>
      ),
      '/': <p>Startseite</p>,
    },
    '/verwaltung',
    me(),
  );
  await authLoaded();

  fireEvent.click(await screen.findByRole('button', { name: 'Abmelden' }));

  expect(screen.getByText('Startseite')).toBeInTheDocument();
  expect(currentLocation()).toBe('/');
  await act(async () => {});
  expect(assign).not.toHaveBeenCalled();
});

test('an expired session offers to log in again instead of leaving the page', async () => {
  getAuthConfigMock.mockResolvedValue(authConfig());
  const assign = jest.spyOn(browser, 'assign').mockImplementation(() => {});
  const { store, authLoaded } = renderRoutes(
    { '/verwaltung': <RequireAuth><p>Geheimes Formular</p></RequireAuth> },
    '/verwaltung',
    me(),
  );
  await authLoaded();

  act(() => {
    store.dispatch(loggedOut());
  });

  expect(screen.getByText('Sie sind nicht mehr angemeldet.')).toBeInTheDocument();
  expect(assign).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Erneut anmelden' }));
  await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
  expect(JSON.parse(sessionStorage.getItem('bne.login')!).returnTo).toBe('/verwaltung');
});
