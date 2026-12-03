import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Address } from '../../../types';
import { agent, institution, offer, renderWithProviders, uuid } from '../../../test/utils';
import { AddressBlock } from '../AddressBlock';
import { AgentCard } from '../AgentCard';
import { InstitutionCard } from '../InstitutionCard';
import { LinkAnchor } from '../LinkAnchor';
import { OfferCard } from '../OfferCard';
import { SdgBadges } from '../SdgBadges';

const address = (overrides: Partial<Address> = {}): Address => ({ ...institution().address, ...overrides });

describe('AddressBlock', () => {
  test('shows street, city and accessibility', () => {
    const { container } = render(<AddressBlock address={address()} />);
    expect(container.querySelector('address')).toHaveTextContent('Gartenweg 139104 MagdeburgBarrierefrei zugänglich');
  });

  test('shows recipient lines and missing accessibility', () => {
    render(
      <AddressBlock
        address={address({
          address_recipient: 'Umweltverein e.V.',
          address_recipient_addition: 'Raum 2',
          address_accessible: false,
        })}
      />,
    );
    expect(screen.getByText('Umweltverein e.V.')).toBeInTheDocument();
    expect(screen.getByText('Raum 2')).toBeInTheDocument();
    expect(screen.getByText('Nicht barrierefrei zugänglich')).toBeInTheDocument();
  });
});

describe('LinkAnchor', () => {
  test('a website shows the short URL and opens in a new tab', () => {
    render(<LinkAnchor link={{ id: uuid(1), link_type: 'website', value: 'https://www.example.org/' }} />);
    const link = screen.getByRole('link', { name: 'example.org' });
    expect(link).toHaveAttribute('href', 'https://www.example.org/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('other types name the network', () => {
    render(<LinkAnchor link={{ id: uuid(1), link_type: 'mastodon', value: 'https://mastodon.social/@anna' }} />);
    expect(screen.getByRole('link', { name: 'Mastodon: mastodon.social/@anna' })).toBeInTheDocument();
  });

  test.each(['@anna@mastodon.social', 'javascript:alert(1)'])('%p is shown as text, not as a link', (value) => {
    render(<LinkAnchor link={{ id: uuid(1), link_type: 'mastodon', value }} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(`Mastodon: ${value}`)).toBeInTheDocument();
  });
});

describe('SdgBadges', () => {
  test.each([false, true])('lists the goals sorted, as icons named by their alt text (compact: %p)', (compact) => {
    render(<SdgBadges sdgs={[17, 1]} compact={compact} />);
    const list = screen.getByRole('list', { name: 'Nachhaltigkeitsziele' });
    expect(within(list).getAllByRole('img').map((img) => [img.getAttribute('alt'), img.getAttribute('src')])).toEqual([
      ['SDG 1: Keine Armut', '/sdg/sdg-01.png'],
      ['SDG 17: Partnerschaften zur Erreichung der Ziele', '/sdg/sdg-17.png'],
    ]);
    expect(list.textContent).toBe('');
  });

  test('compact icons are smaller', () => {
    const { rerender } = render(<SdgBadges sdgs={[4]} />);
    expect(screen.getByRole('img')).toHaveClass('h-28');
    rerender(<SdgBadges sdgs={[4]} compact />);
    expect(screen.getByRole('img')).toHaveClass('h-8');
  });

  test('an icon that fails to load falls back to the number in the goal colour', () => {
    render(<SdgBadges sdgs={[13]} compact />);
    fireEvent.error(screen.getByRole('img'));
    const fallback = screen.getByRole('img', { name: 'SDG 13: Maßnahmen zum Klimaschutz' });
    expect(fallback.tagName).toBe('DIV');
    expect(fallback).toHaveTextContent('13');
    expect(fallback.firstChild).toHaveStyle({ backgroundColor: '#3F7E44' });
  });

  test('renders nothing without goals', () => {
    const { container } = render(<SdgBadges sdgs={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('InstitutionCard', () => {
  test('links the name to the institution page and shows type and description', () => {
    renderWithProviders(
      <InstitutionCard institution={institution({ id: uuid(7), institution_type: 'städtisches_unternehmen' })}>
        <p>Extra</p>
      </InstitutionCard>,
    );
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Umweltverein');
    expect(screen.getByRole('link', { name: 'Umweltverein' })).toHaveAttribute('href', `/institutionen/${uuid(7)}`);
    expect(screen.getByText('Städtisches Unternehmen')).toBeInTheDocument();
    expect(screen.getByText('Ein Verein')).toBeInTheDocument();
    expect(screen.getByText('Extra')).toBeInTheDocument();
  });

  test('shows the logo and takes a heading level', () => {
    const { container } = renderWithProviders(
      <InstitutionCard institution={institution({ logo_url: '/public/logo.png' })} headingLevel="h2" />,
    );
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('src', '/public/logo.png');
  });
});

describe('OfferCard', () => {
  test('links to the offer and shows type, duration and cost', () => {
    renderWithProviders(<OfferCard offer={offer({ id: uuid(3), image_url: '/public/o.png' })} headingLevel="h4" />);
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('Kompost-Workshop');
    expect(screen.getByRole('link', { name: 'Kompost-Workshop' })).toHaveAttribute('href', `/angebote/${uuid(3)}`);
    expect(screen.getByText('Workshop')).toBeInTheDocument();
    expect(screen.getByText('1 Stunde 30 Minuten')).toBeInTheDocument();
    expect(screen.getByText('Kostenlos')).toBeInTheDocument();
  });

  test('defaults to an h3, without institution and extras', () => {
    const { container } = renderWithProviders(<OfferCard offer={offer()} />);
    expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
    expect(container.querySelectorAll('article p')).toHaveLength(1);
  });

  test('has a fixed width', () => {
    renderWithProviders(<OfferCard offer={offer()} />);
    expect(screen.getByRole('article')).toHaveClass('w-72');
  });

  test('shows the goals as small icons', () => {
    renderWithProviders(<OfferCard offer={offer({ sdgs: [4] })} />);
    expect(screen.getByRole('img', { name: 'SDG 4: Hochwertige Bildung' })).toHaveAttribute('src', '/sdg/sdg-04.png');
  });

  test('shows the institution with its logo left of the name, and extra content', () => {
    const { container } = renderWithProviders(
      <OfferCard offer={offer()} institution={{ name: 'Zoo', logo_url: '/public/zoo.png' }}>
        <p>Grund</p>
      </OfferCard>,
    );
    const name = screen.getByText('Zoo');
    const logo = container.querySelector('img[src="/public/zoo.png"]');
    expect(logo).not.toBeNull();
    expect(logo!.nextElementSibling).toBe(name);
    expect(screen.getByText('Grund')).toBeInTheDocument();
  });

  test('an institution without logo gets a placeholder', () => {
    renderWithProviders(<OfferCard offer={offer()} institution={{ name: 'Zoo', logo_url: null }} />);
    expect(screen.getByText('Zoo').previousElementSibling).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('AgentCard', () => {
  test('shows name, photo fallback, email and phone', () => {
    render(<AgentCard agent={agent({ phone: '0391 0000-100' })} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Anna Beispiel' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Foto von Anna Beispiel' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'anna@example.org' })).toHaveAttribute('href', 'mailto:anna@example.org');
    expect(screen.getByRole('link', { name: '0391 0000-100' })).toHaveAttribute('href', 'tel:03910000100');
  });

  test('the public view has no phone; a link is shown', () => {
    const { phone, ...publicAgent } = agent({
      link: { id: uuid(4), link_type: 'website', value: 'https://anna.example.org' },
    });
    expect(phone).not.toBeNull();
    render(<AgentCard agent={publicAgent} headingLevel="h2" />);
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /0391/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'anna.example.org' })).toBeInTheDocument();
  });

  test('an editor view without a phone number shows none', () => {
    render(<AgentCard agent={agent({ phone: null })} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
