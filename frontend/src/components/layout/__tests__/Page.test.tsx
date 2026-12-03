import { render, screen } from '@testing-library/react';
import { Page } from '../Page';

describe('Page', () => {
  beforeEach(() => {
    document.title = 'initial';
  });

  it('sets the document title and updates it when the title changes', () => {
    const { rerender } = render(<Page title="Angebote" description="d" />);
    expect(document.title).toBe('Angebote');

    rerender(<Page title="Institutionen" description="d" />);
    expect(document.title).toBe('Institutionen');
  });

  it('renders a ReactNode description', () => {
    render(<Page title="T" description={<a href="/hilfe">Hilfe</a>} />);
    expect(screen.getByRole('link', { name: 'Hilfe' })).toHaveAttribute('href', '/hilfe');
  });

  it('renders no description box without a description', () => {
    const { container } = render(
      <Page title="T">
        <p>Inhalt</p>
      </Page>,
    );
    expect(container.querySelector('main')?.children).toHaveLength(1);
  });

  it('renders children instead of the placeholder', () => {
    render(
      <Page title="T" description="d">
        <p>Inhalt</p>
      </Page>,
    );
    expect(screen.getByText('Inhalt')).toBeInTheDocument();
    expect(screen.queryByText('In Vorbereitung')).not.toBeInTheDocument();
  });

  it('shows the placeholder without children', () => {
    render(<Page title="T" description="d" />);
    expect(screen.getByText('In Vorbereitung')).toBeInTheDocument();
  });
});
