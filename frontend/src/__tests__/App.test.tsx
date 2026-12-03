import { screen, waitFor } from '@testing-library/react';
import App from '../App';
import { getAuthConfig } from '../api/auth';
import { renderWithProviders, uuid } from '../test/utils';

jest.mock('../pages/Home', () => () => <main aria-label="mock-home" />);
jest.mock('../pages/InstitutionsPage', () => () => <main aria-label="mock-institutions" />);
jest.mock('../pages/InstitutionPage', () => () => <main aria-label="mock-institution" />);
jest.mock('../pages/OfferPage', () => () => <main aria-label="mock-offer" />);
jest.mock('../pages/InstitutionFormPage', () => ({
  InstitutionCreatePage: () => <main aria-label="mock-institution-create" />,
  InstitutionEditPage: () => <main aria-label="mock-institution-edit" />,
}));
jest.mock('../pages/OfferFormPage', () => ({
  OfferCreatePage: () => <main aria-label="mock-offer-create" />,
  OfferEditPage: () => <main aria-label="mock-offer-edit" />,
}));
jest.mock('../pages/AgentFormPage', () => ({
  AgentCreatePage: () => <main aria-label="mock-agent-create" />,
  AgentEditPage: () => <main aria-label="mock-agent-edit" />,
}));
jest.mock('../pages/SettingsPage', () => ({
  SettingsPage: () => <main aria-label="mock-settings" />,
}));
jest.mock('../components/auth/Callback', () => () => <main aria-label="mock-callback" />);
jest.mock('../api/auth');

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getAuthConfig).mockResolvedValue({
    enabled: false, authorize_url: null, client_id: null, redirect_uri: null,
  });
});

/** Render and wait for the login config, so no update lands after the test. */
const renderApp = async (route = '/') => {
  const result = renderWithProviders(<App />, { route });
  await waitFor(() => expect(result.store.getState().auth.config).not.toBeNull());
  return result;
};

test.each(['/', '/unknown', '/public/', '/profil', '/verwaltung'])('%s shows the header and the start page', async (route) => {
  await renderApp(route);
  expect(screen.getByRole('banner')).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'mock-home');
});

test.each([
  ['/institutions', 'mock-institutions'],
  [`/institutions/${uuid(3)}`, 'mock-institution'],
  [`/offers/${uuid(7)}`, 'mock-offer'],
  ['/institutions/new', 'mock-institution-create'],
  [`/institutions/${uuid(3)}/edit`, 'mock-institution-edit'],
  [`/institutions/${uuid(3)}/offers/new`, 'mock-offer-create'],
  [`/offers/${uuid(7)}/edit`, 'mock-offer-edit'],
  [`/institutions/${uuid(3)}/agents/new`, 'mock-agent-create'],
  [`/agents/${uuid(2)}/edit`, 'mock-agent-edit'],
  ['/settings', 'mock-settings'],
  ['/settings/offers', 'mock-settings'],
])('%s shows its page', async (route, label) => {
  await renderApp(route);
  expect(screen.getByRole('main')).toHaveAttribute('aria-label', label);
});

test('/callback shows the login callback', async () => {
  await renderApp('/callback?code=c&state=s');
  expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'mock-callback');
});

test('the app loads the login config', async () => {
  await renderApp();
  expect(getAuthConfig).toHaveBeenCalledTimes(1);
});
