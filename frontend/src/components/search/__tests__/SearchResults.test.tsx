import { fireEvent, screen, within } from '@testing-library/react';
import { searchCatalog } from '../../../api/search';
import { ApiError } from '../../../api/request';
import { currentLocation, institution, offer, renderWithProviders, uuid } from '../../../test/utils';
import { LocationProbe } from '../../../test/LocationProbe';
import { SearchResults } from '../SearchResults';

jest.mock('../../../api/search');

const searchMock = jest.mocked(searchCatalog);

beforeEach(() => jest.resetAllMocks());

const institutions = [institution({ id: uuid(1), name: 'Zoo' }), institution({ id: uuid(2), name: 'Gartenverein' })];
const offers = [
  offer({ id: uuid(10), institution_id: uuid(1), name: 'Führung', offer_type: 'exkursion', locations: ['bei_uns'] }),
  offer({ id: uuid(11), institution_id: uuid(1), name: 'Infostand', offer_type: 'infostand', locations: ['bei_euch'] }),
  offer({ id: uuid(20), institution_id: uuid(2), name: 'Beete anlegen', cost_type: 'paid', cost_amount: 8, locations: ['bei_uns'] }),
  offer({ id: uuid(30), institution_id: uuid(3), name: 'Ohne Institution' }),
];

const ALL_HITS = {
  results: [
    { offer_id: uuid(20), score: 1, reason: 'Passende Begriffe: beet.' },
    { offer_id: uuid(10), score: 0.5, reason: 'Passende Begriffe: exkursion.' },
    { offer_id: uuid(11), score: 0.5, reason: 'Passende Begriffe: zoo.' },
    { offer_id: uuid(30), score: 0.3, reason: 'r' },
  ],
};

const renderResults = (route = '/?search=Ausflug', query = 'Ausflug') =>
  renderWithProviders(
    <>
      <SearchResults query={query} institutions={institutions} offers={offers} />
      <LocationProbe />
    </>,
    { route },
  );

const names = () => screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);
const filter = (name: string) => screen.getByRole('combobox', { name });

test('shows the offers in the backend order with institution and reason', async () => {
  searchMock.mockResolvedValue(ALL_HITS);

  renderResults();

  expect(screen.getByRole('status', { name: 'Suche läuft' })).toBeInTheDocument();
  await screen.findAllByRole('article');
  expect(names()).toEqual(['Beete anlegen', 'Führung', 'Infostand', 'Ohne Institution']);
  expect(searchMock).toHaveBeenCalledWith('Ausflug');
  const first = screen.getAllByRole('article')[0];
  expect(within(first).getByText('Gartenverein')).toBeInTheDocument();
  expect(within(first).getByText('Passende Begriffe: beet.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Führung' })).toHaveAttribute('href', `/offers/${uuid(10)}`);
  expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
});

test('the filters offer what occurs in the results', async () => {
  searchMock.mockResolvedValue(ALL_HITS);
  renderResults();
  await screen.findAllByRole('article');

  const options = (name: string) => within(filter(name)).getAllByRole('option').map((option) => option.textContent);
  expect(options('Institution')).toEqual(['Alle', 'Gartenverein', 'Unbekannte Institution', 'Zoo']);
  expect(options('Art')).toEqual(['Alle', 'Exkursion', 'Infostand', 'Workshop']);
  expect(options('Ort')).toEqual(['Alle', 'Bei euch', 'Bei uns']);
  expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
});

test('filters live in the URL and narrow the offers', async () => {
  searchMock.mockResolvedValue(ALL_HITS);
  renderResults();
  await screen.findAllByRole('article');

  fireEvent.change(filter('Institution'), { target: { value: uuid(1) } });
  expect(currentLocation()).toBe(`/?search=Ausflug&institution=${uuid(1)}`);
  expect(names()).toEqual(['Führung', 'Infostand']);

  fireEvent.change(filter('Ort'), { target: { value: 'bei_uns' } });
  expect(names()).toEqual(['Führung']);

  fireEvent.change(filter('Institution'), { target: { value: '' } });
  fireEvent.change(filter('Ort'), { target: { value: '' } });
  fireEvent.change(filter('Art'), { target: { value: 'workshop' } });
  expect(names()).toEqual(['Beete anlegen', 'Ohne Institution']);

  fireEvent.change(screen.getByRole('textbox', { name: 'Preis ab (€)' }), { target: { value: '5' } });
  expect(names()).toEqual(['Beete anlegen']);
  expect(currentLocation()).toBe('/?search=Ausflug&type=workshop&price_from=5');

  fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
  expect(currentLocation()).toBe('/?search=Ausflug');
  expect(names()).toHaveLength(4);
});

test('starts with the filters from the URL and explains an empty result', async () => {
  searchMock.mockResolvedValue(ALL_HITS);
  renderResults('/?search=Ausflug&price_to=2&price_from=5');

  expect(await screen.findByText(/Keine Angebote passen zu diesen Filtern\./)).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Preis bis (€)' })).toHaveValue('2');

  fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
  expect(names()).toHaveLength(4);
});

test('marks an invalid price and ignores it', async () => {
  searchMock.mockResolvedValue(ALL_HITS);
  renderResults('/?search=Ausflug&price_to=billig');

  const input = await screen.findByRole('textbox', { name: 'Preis bis (€)' });
  expect(input).toHaveAccessibleDescription('Bitte einen Betrag angeben, z. B. 5 oder 3,50.');
  const from = screen.getByRole('textbox', { name: 'Preis ab (€)' });
  expect(from).not.toHaveAttribute('aria-invalid');
  fireEvent.change(from, { target: { value: '-3' } });
  expect(from).toHaveAccessibleDescription('Bitte einen Betrag angeben, z. B. 5 oder 3,50.');
  expect(names()).toHaveLength(4);
});

test('skips hits for offers the list does not have', async () => {
  searchMock.mockResolvedValue({
    results: [
      { offer_id: uuid(99), score: 1, reason: 'neu' },
      { offer_id: uuid(11), score: 0.5, reason: 'alt' },
    ],
  });

  renderResults();

  expect(await screen.findAllByRole('article')).toHaveLength(1);
  expect(screen.queryByText('neu')).not.toBeInTheDocument();
});

test('says so when nothing matches, with a link to all institutions', async () => {
  searchMock.mockResolvedValue({ results: [] });

  renderResults('/?search=Raumfahrt', 'Raumfahrt');

  expect(await screen.findByText(/Keine passenden Angebote gefunden/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'alle Institutionen ansehen' })).toHaveAttribute('href', '/institutions');
  expect(screen.queryByRole('group', { name: 'Filter' })).not.toBeInTheDocument();
});

test('shows a failed search', async () => {
  searchMock.mockRejectedValue(new ApiError(422, 'Unprocessable Entity', 'String should have at most 1000 characters'));

  renderResults();

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Die Suche ist fehlgeschlagen.');
  expect(alert).toHaveTextContent('String should have at most 1000 characters');
});
