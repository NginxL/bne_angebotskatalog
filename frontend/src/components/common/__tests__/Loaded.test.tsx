import { screen } from '@testing-library/react';
import { ApiError } from '../../../api/request';
import { renderWithProviders } from '../../../test/utils';
import { Loaded } from '../Loaded';

const renderLoaded = (load: () => Promise<string>, inline: boolean) =>
  renderWithProviders(
    <Loaded load={load} inline={inline} notFound="Gibt es nicht." errorTitle="Laden fehlgeschlagen.">
      {(data) => <p>Daten: {data}</p>}
    </Loaded>,
  );

describe.each([true, false])('inline %s', (inline) => {
  test('shows the children once loaded', async () => {
    renderLoaded(() => Promise.resolve('x'), inline);
    expect(await screen.findByText('Daten: x')).toBeInTheDocument();
  });

  test('a 404 shows the not-found message', async () => {
    renderLoaded(() => Promise.reject(new ApiError(404, 'Not Found')), inline);
    expect(await screen.findByText('Gibt es nicht.')).toBeInTheDocument();
    // Inline it's an error box inside the page; otherwise a page of its own
    expect(screen.queryByRole('heading', { level: 1, name: 'Nicht gefunden' }) === null).toBe(inline);
  });

  test('another failure shows the error', async () => {
    renderLoaded(() => Promise.reject(new ApiError(500, 'Error')), inline);
    expect(await screen.findByRole('alert')).toHaveTextContent('Laden fehlgeschlagen.');
    expect(screen.queryByRole('main') === null).toBe(inline);
  });
});

test.each([true, false])('inline %s: loading shows a page of its own only when not inline', (inline) => {
  renderLoaded(() => new Promise(() => {}), inline);
  expect(screen.queryByRole('main') === null).toBe(inline);
});
