import { fireEvent, render, screen } from '@testing-library/react';
import { ApiError } from '../../../api/request';
import { renderWithProviders } from '../../../test/utils';
import { ErrorMessage } from '../ErrorMessage';
import { errorText } from '../errorText';
import { ImageWithFallback } from '../ImageWithFallback';
import { NotFound } from '../NotFound';
import { Tag } from '../Tag';

describe('ImageWithFallback', () => {
  test('shows the image', () => {
    render(<ImageWithFallback src="/public/a.png" alt="Logo" fallback="F" className="h-4" />);
    const image = screen.getByRole('img', { name: 'Logo' });
    expect(image).toHaveAttribute('src', '/public/a.png');
    expect(image).toHaveClass('object-cover', 'h-4');
    expect(screen.queryByText('F')).not.toBeInTheDocument();
  });

  test('shows the fallback without a source, labelled like the image', () => {
    render(<ImageWithFallback src={null} alt="Logo" fallback="F" />);
    expect(screen.getByRole('img', { name: 'Logo' })).toHaveTextContent('F');
  });

  test('a decorative fallback is hidden from assistive technology', () => {
    const { container } = render(<ImageWithFallback src={null} alt="" fallback="F" />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('switches to the fallback when the image fails, and back for a new source', () => {
    const { rerender } = render(<ImageWithFallback src="/public/broken.png" alt="Bild" fallback="F" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('img', { name: 'Bild' })).toHaveTextContent('F');

    rerender(<ImageWithFallback src="/public/new.png" alt="Bild" fallback="F" />);
    expect(screen.getByRole('img', { name: 'Bild' })).toHaveAttribute('src', '/public/new.png');
  });
});

describe('errorText', () => {
  test.each([
    ['a known detail in German', new ApiError(409, 'Conflict', 'Email already used by another agent'), 'Diese E-Mail-Adresse hat schon eine andere Ansprechperson.'],
    ['404', new ApiError(404, 'Not Found', 'Offer not found'), 'Dieses Angebot gibt es nicht.'],
    ['401', new ApiError(401, 'Unauthorized', 'Invalid token'), 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.'],
    ['another 403', new ApiError(403, 'Forbidden', "Requires the 'redaktion' group"), 'Dafür fehlt Ihnen die Berechtigung.'],
    ['422', new ApiError(422, 'Unprocessable', 'Field required'), 'Die Angaben sind ungültig: Field required'],
    ['5xx', new ApiError(500, 'Error', 'Internal server error'), 'Der Server hat einen Fehler gemeldet. Bitte später noch einmal versuchen.'],
    ['503 without detail', new ApiError(503, 'Unavailable'), 'Der Server hat einen Fehler gemeldet. Bitte später noch einmal versuchen.'],
    ['another 4xx', new ApiError(413, 'Too Large', 'Request too large'), 'Request too large'],
    ['no response', new TypeError('Failed to fetch'), 'Der Server ist nicht erreichbar. Bitte später noch einmal versuchen.'],
  ])('%s', (_name, error, expected) => {
    expect(errorText(error)).toBe(expected);
  });
});

test('ErrorMessage is an alert with title and message', () => {
  render(<ErrorMessage message="Kaputt" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Etwas ist schiefgelaufen.Kaputt');
});

test('ErrorMessage takes another title', () => {
  render(<ErrorMessage title="Suche fehlgeschlagen" message="Kaputt" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Suche fehlgeschlagen');
});

test('NotFound shows the message and a link home', () => {
  renderWithProviders(<NotFound message="Diese Institution gibt es nicht." />);
  expect(screen.getByRole('heading', { level: 1, name: 'Nicht gefunden' })).toBeInTheDocument();
  expect(screen.getByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Zur Startseite' })).toHaveAttribute('href', '/');
  expect(document.title).toBe('Nicht gefunden – BNE Angebotskatalog');
});

test('NotFound has a default message', () => {
  renderWithProviders(<NotFound />);
  expect(screen.getByText('Diese Seite gibt es nicht.')).toBeInTheDocument();
});

test('Tag shows its content', () => {
  render(<Tag>Verein</Tag>);
  expect(screen.getByText('Verein')).toBeInTheDocument();
});
