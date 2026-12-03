import { screen, within } from '@testing-library/react';
import { institution, offer, renderWithProviders, uuid } from '../../../test/utils';
import { InstitutionGrid } from '../InstitutionGrid';

const institutions = [
  institution({ id: uuid(1), name: 'Zoo', institution_type: 'städtisches_unternehmen' }),
  institution({ id: uuid(2), name: 'Ärztehaus', institution_type: 'verein' }),
  institution({ id: uuid(3), name: 'Bürgerverein', institution_type: 'verein' }),
];
const offers = [offer({ id: uuid(1), institution_id: uuid(1) }), offer({ id: uuid(2), institution_id: uuid(1) }), offer({ id: uuid(3), institution_id: uuid(3) })];

const names = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);

test('lists all institutions by name with their offer count, without a filter', () => {
  renderWithProviders(<InstitutionGrid institutions={institutions} offers={offers} />);
  expect(names()).toEqual(['Ärztehaus', 'Bürgerverein', 'Zoo']);
  const cards = screen.getAllByRole('article');
  expect(within(cards[0]).getByText('0 Angebote')).toBeInTheDocument();
  expect(within(cards[1]).getByText('1 Angebot')).toBeInTheDocument();
  expect(within(cards[2]).getByText('2 Angebote')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('says so when there is no institution', () => {
  renderWithProviders(<InstitutionGrid institutions={[]} offers={[]} />);
  expect(screen.getByText('Keine Institutionen gefunden.')).toBeInTheDocument();
});
