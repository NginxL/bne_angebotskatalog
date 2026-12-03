import type { ReactElement } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { AuthConfig, Me } from '../api/auth';
import { AuthProvider } from '../components/auth/AuthContext';
import { makeStore, type RootState } from '../store';
import type { Session } from '../store/slices/authSlice';
import type { Agent, Institution, Offer } from '../types';
import { LocationProbe } from './LocationProbe';

/** A readable fixed UUID for test ids: uuid(1) is "00000000-0000-4000-8000-000000000001". */
export const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

interface RenderOptions {
  preloadedState?: Partial<RootState>;
  route?: string;
  /** Wrap in AuthProvider (it loads GET /api/auth/config: mock api/auth). */
  withAuth?: boolean;
}

/** Render with a fresh store and a router at `route`. */
export const renderWithProviders = (
  ui: ReactElement,
  { preloadedState, route = '/', withAuth = false }: RenderOptions = {},
) => {
  const store = makeStore(preloadedState);
  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>
          {withAuth ? <AuthProvider>{ui}</AuthProvider> : ui}
        </MemoryRouter>
      </Provider>,
    ),
  };
};

/**
 * Render `routes` (path -> element) at `route` inside the AuthProvider, logged in as `user`,
 * with a `LocationProbe`. Mock `api/auth`'s `getAuthConfig` and await `authLoaded()`.
 */
export const renderRoutes = (routes: Record<string, ReactElement>, route: string, user: Me | null) => {
  const result = renderWithProviders(
    <>
      <Routes>
        {Object.entries(routes).map(([path, element]) => (
          <Route key={path} path={path} element={element} />
        ))}
        <Route path="*" element={null} />
      </Routes>
      <LocationProbe />
    </>,
    { route, withAuth: true, preloadedState: { auth: { config: null, session: user ? session({ user }) : null } } },
  );
  return {
    ...result,
    authLoaded: () => waitFor(() => expect(result.store.getState().auth.config).not.toBeNull()),
  };
};

/** The path shown by `LocationProbe`. */
export const currentLocation = () => screen.getByRole('status', { name: 'location' }).textContent;

/** Minimal fetch Response; covers what api/request.ts uses. */
export const fakeResponse = (
  status: number,
  body: string,
  statusText = status >= 200 && status < 300 ? 'OK' : 'Error',
) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText,
  json: async () => JSON.parse(body),
});

export const jsonResponse = (status: number, body: unknown) =>
  fakeResponse(status, JSON.stringify(body));

/** Replace the global fetch with a jest mock and return it. */
export const mockFetch = () => {
  const fetchMock = jest.fn();
  Object.defineProperty(globalThis, 'fetch', { writable: true, configurable: true, value: fetchMock });
  return fetchMock;
};

export const institution = (overrides: Partial<Institution> = {}): Institution => ({
  id: uuid(1),
  institution_type: 'verein',
  name: 'Umweltverein',
  description: 'Ein Verein',
  address_id: uuid(1),
  logo_url: null,
  link_id: null,
  address: {
    id: uuid(1),
    address_recipient: null,
    address_recipient_addition: null,
    address_street: 'Gartenweg 1',
    address_city: 'Magdeburg',
    address_zip_code: '39104',
    address_accessible: true,
  },
  link: null,
  ...overrides,
});

export const offer = (overrides: Partial<Offer> = {}): Offer => ({
  id: uuid(1),
  institution_id: uuid(1),
  offer_type: 'workshop',
  name: 'Kompost-Workshop',
  agent_id: null,
  image_url: null,
  description: 'Wir bauen einen Komposter',
  address_id: null,
  timeframe_duration_minutes: 90,
  timeframe_recurrence_interval: null,
  timeframe_recurrence_unit: null,
  timeframe_note: null,
  cost_type: 'free',
  cost_amount: null,
  cost_currency: 'EUR',
  cost_unit: null,
  cost_note: null,
  min_participants: 5,
  max_participants: 25,
  link_id: null,
  address: null,
  link: null,
  locations: [],
  target_groups: [],
  sdgs: [],
  ...overrides,
});

export const agent = (overrides: Partial<Agent> = {}): Agent => ({
  id: uuid(1),
  institution_id: uuid(1),
  first_name: 'Anna',
  last_name: 'Beispiel',
  email: 'anna@example.org',
  image_url: null,
  link_id: null,
  link: null,
  phone: '0391 0000-100',
  ...overrides,
});

export const authConfig = (overrides: Partial<AuthConfig> = {}): AuthConfig => ({
  enabled: true,
  authorize_url: 'https://auth.example.org/application/o/authorize/',
  client_id: 'bne-client',
  redirect_uri: 'http://localhost/callback',
  ...overrides,
});

export const me = (overrides: Partial<Me> = {}): Me => ({
  email: 'anna@example.org',
  username: 'anna',
  roles: [],
  is_redaktion: false,
  agent_id: uuid(1),
  institution_id: uuid(1),
  ...overrides,
});

export const session = (overrides: Partial<Session> = {}): Session => ({
  token: 'access-token',
  expiresAt: Date.now() + 60 * 60 * 1000,
  user: me(),
  ...overrides,
});
