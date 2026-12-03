import { screen } from '@testing-library/react';
import { renderWithProviders, uuid } from '../../../test/utils';
import { EditActions } from '../EditActions';

test('renders nothing without actions', () => {
  const { container } = renderWithProviders(<EditActions />);
  expect(container).toBeEmptyDOMElement();
});

test('an edit link alone', () => {
  renderWithProviders(<EditActions editTo={`/angebote/${uuid(1)}/bearbeiten`} />);
  expect(screen.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute('href', `/angebote/${uuid(1)}/bearbeiten`);
});

test('other actions alone', () => {
  renderWithProviders(
    <EditActions>
      <a href="/neu">Neu</a>
    </EditActions>,
  );
  expect(screen.getByRole('link', { name: 'Neu' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Bearbeiten' })).not.toBeInTheDocument();
});
