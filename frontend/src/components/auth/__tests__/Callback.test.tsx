import { screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { Route, Routes } from 'react-router-dom';
import Callback from '../Callback';
import { completeLogin, LoginError } from '../loginFlow';
import { renderWithProviders, session } from '../../../test/utils';

jest.mock('../loginFlow', () => ({
  ...jest.requireActual('../loginFlow'),
  completeLogin: jest.fn(),
}));

const completeLoginMock = jest.mocked(completeLogin);

const renderCallback = () =>
  renderWithProviders(
    <Routes>
      <Route path="/callback" element={<Callback />} />
      <Route path="/angebote" element={<p>angebote</p>} />
    </Routes>,
    { route: '/callback?code=c&state=s' },
  );

beforeEach(() => jest.resetAllMocks());

test('logs in and returns to the remembered page', async () => {
  const current = session();
  completeLoginMock.mockResolvedValue({ session: current, returnTo: '/angebote' });

  const { store } = renderCallback();

  expect(screen.getByRole('status', { name: 'Anmeldung läuft' })).toBeInTheDocument();
  expect(await screen.findByText('angebote')).toBeInTheDocument();
  expect(store.getState().auth.session).toEqual(current);
  expect(completeLoginMock).toHaveBeenCalledWith('?code=c&state=s');
});

test('shows the reason of a LoginError', async () => {
  completeLoginMock.mockRejectedValue(new LoginError('Die Anmeldung wurde abgebrochen.'));

  const { store } = renderCallback();

  expect(await screen.findByRole('alert')).toHaveTextContent('Die Anmeldung wurde abgebrochen.');
  expect(screen.getByRole('link', { name: 'Zur Startseite' })).toHaveAttribute('href', '/');
  expect(store.getState().auth.session).toBeNull();
});

test('shows a generic message for other errors', async () => {
  completeLoginMock.mockRejectedValue(new Error('Login failed'));

  renderCallback();

  expect(await screen.findByRole('alert')).toHaveTextContent('Die Anmeldung ist fehlgeschlagen.');
});

test('exchanges the code only once, even under StrictMode', async () => {
  completeLoginMock.mockReturnValue(new Promise(() => {}));
  renderWithProviders(
    <StrictMode>
      <Callback />
    </StrictMode>,
    { route: '/callback?code=c&state=s' },
  );
  await waitFor(() => expect(completeLoginMock).toHaveBeenCalledTimes(1));
});
