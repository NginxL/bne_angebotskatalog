import {
  filterOffers,
  filterOptions,
  hasFilters,
  invalidPrice,
  offerPrice,
  readFilterValues,
  withFilter,
  withoutFilters,
  type FilterValues,
} from '../offerFilters';
import { offer, uuid } from '../../test/utils';

const NONE: FilterValues = { institution: '', type: '', location: '', priceFrom: '', priceTo: '' };

const free = offer({ id: uuid(1), institution_id: uuid(1), offer_type: 'workshop', locations: ['bei_uns'] });
const cheap = offer({
  id: uuid(2),
  institution_id: uuid(2),
  offer_type: 'exkursion',
  locations: ['bei_euch', 'online'],
  cost_type: 'paid',
  cost_amount: 3.5,
});
const dear = offer({ id: uuid(3), institution_id: uuid(2), offer_type: 'kino', cost_type: 'paid', cost_amount: 12 });
const ALL = [free, cheap, dear];
const ids = (values: Partial<FilterValues>) => filterOffers(ALL, { ...NONE, ...values }).map((o) => o.id);

test('reads the filters from the URL', () => {
  expect(readFilterValues(new URLSearchParams(`search=x&institution=${uuid(2)}&type=kino&location=online&price_from=1&price_to=5`))).toEqual({
    institution: uuid(2),
    type: 'kino',
    location: 'online',
    priceFrom: '1',
    priceTo: '5',
  });
  expect(readFilterValues(new URLSearchParams('search=x'))).toEqual(NONE);
});

test('sets and removes filters, keeping the query', () => {
  const params = new URLSearchParams('search=Zoo');
  const set = withFilter(params, 'type', 'kino');
  expect(set.toString()).toBe('search=Zoo&type=kino');
  expect(params.toString()).toBe('search=Zoo');
  expect(withFilter(set, 'type', '').toString()).toBe('search=Zoo');
  expect(withoutFilters(new URLSearchParams('search=Zoo&location=online&price_to=3')).toString()).toBe('search=Zoo');
});

test('hasFilters', () => {
  expect(hasFilters(NONE)).toBe(false);
  expect(hasFilters({ ...NONE, priceTo: '3' })).toBe(true);
});

test.each([
  ['', false],
  ['  ', false],
  ['3,50', false],
  ['abc', true],
  ['-1', true],
])('invalidPrice(%p) -> %p', (value, expected) => {
  expect(invalidPrice(value)).toBe(expected);
});

test('free offers cost 0', () => {
  expect(offerPrice(free)).toBe(0);
  expect(offerPrice(cheap)).toBe(3.5);
  expect(offerPrice(offer({ cost_type: 'paid', cost_amount: null }))).toBe(0);
});

test.each([
  ['nothing', {}, [uuid(1), uuid(2), uuid(3)]],
  ['institution', { institution: uuid(2) }, [uuid(2), uuid(3)]],
  ['type', { type: 'kino' }, [uuid(3)]],
  ['location', { location: 'online' }, [uuid(2)]],
  ['price from', { priceFrom: '3,50' }, [uuid(2), uuid(3)]],
  ['price to', { priceTo: '5' }, [uuid(1), uuid(2)]],
  ['only free', { priceTo: '0' }, [uuid(1)]],
  ['combined', { institution: uuid(2), priceTo: '10' }, [uuid(2)]],
  ['invalid values filter nothing', { institution: 'x', priceFrom: 'billig' }, [uuid(1), uuid(2), uuid(3)]],
])('filters by %s', (_name, values, expected) => {
  expect(ids(values)).toEqual(expected);
});

test('offers the types (by label) and locations (in list order) that occur', () => {
  expect(filterOptions(ALL)).toEqual({
    types: [
      { value: 'exkursion', label: 'Exkursion' },
      { value: 'kino', label: 'Kino' },
      { value: 'workshop', label: 'Workshop' },
    ],
    locations: [
      { value: 'bei_euch', label: 'Bei euch' },
      { value: 'bei_uns', label: 'Bei uns' },
      { value: 'online', label: 'Online' },
    ],
  });
});
