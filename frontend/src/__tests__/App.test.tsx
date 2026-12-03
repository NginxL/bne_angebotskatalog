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
  ProfilePage: () => <main aria-label="mock-profile" />,
}));
jest.mock('../pages/ManagementPage', () => ({
  ManagementPage: () => <main aria-label="mock-management" />,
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

test.each(['/', '/unknown', '/public/'])('%s shows the header and the start page', async (route) => {
  await renderApp(route);
  expect(screen.getByRole('banner')).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'mock-home');
});

test.each([
  ['/institutionen', 'mock-institutions'],
  [`/institutionen/${uuid(3)}`, 'mock-institution'],
  [`/angebote/${uuid(7)}`, 'mock-offer'],
  ['/institutionen/neu', 'mock-institution-create'],
  [`/institutionen/${uuid(3)}/bearbeiten`, 'mock-institution-edit'],
  [`/institutionen/${uuid(3)}/angebote/neu`, 'mock-offer-create'],
  [`/angebote/${uuid(7)}/bearbeiten`, 'mock-offer-edit'],
  [`/institutionen/${uuid(3)}/agenten/neu`, 'mock-agent-create'],
  [`/agenten/${uuid(2)}/bearbeiten`, 'mock-agent-edit'],
  ['/profil', 'mock-profile'],
  ['/verwaltung', 'mock-management'],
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
