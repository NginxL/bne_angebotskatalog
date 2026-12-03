import { screen } from '@testing-library/react';
import { Header } from '../Header';
import { getAuthConfig } from '../../../api/auth';
import { authConfig, renderWithProviders } from '../../../test/utils';

jest.mock('../../../api/auth');

test('shows the app name as a link to the start page, and the user menu', async () => {
  jest.mocked(getAuthConfig).mockResolvedValue(authConfig());
  renderWithProviders(<Header />, { route: '/somewhere', withAuth: true });
  expect(screen.getByRole('banner')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'BNE Angebotskatalog' })).toHaveAttribute('href', '/');
  expect(screen.getByText('Bildung für nachhaltige Entwicklung in Magdeburg.')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Anmelden' })).toBeInTheDocument();
});
