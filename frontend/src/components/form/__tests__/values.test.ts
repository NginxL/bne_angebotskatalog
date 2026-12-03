import { institution, uuid } from '../../../test/utils';
import {
  addressInput,
  addressValues,
  amountText,
  hasErrors,
  linkInput,
  linkValues,
  optionalText,
  parseAmount,
  parseInteger,
  validateAddress,
  validateLink,
} from '../values';

test.each([
  ['', null],
  ['   ', null],
  [' Text ', 'Text'],
])('optionalText(%p) -> %p', (value, expected) => {
  expect(optionalText(value)).toBe(expected);
});

test.each([
  ['42', 42],
  [' 7 ', 7],
  ['0', 0],
  ['', null],
  ['1.5', null],
  ['-3', null],
  ['abc', null],
  ['1234567890', null],
])('parseInteger(%p) -> %p', (value, expected) => {
  expect(parseInteger(value)).toBe(expected);
});

test.each([
  ['3,50', 3.5],
  ['3.5', 3.5],
  ['12', 12],
  ['0', 0],
  ['', null],
  ['3,505', null],
  ['-1', null],
  ['1e3', null],
])('parseAmount(%p) -> %p', (value, expected) => {
  expect(parseAmount(value)).toBe(expected);
});

test.each([
  [null, ''],
  [3.5, '3,50'],
  [12, '12,00'],
])('amountText(%p) -> %p', (amount, expected) => {
  expect(amountText(amount)).toBe(expected);
});

test('addressValues of nothing starts in Magdeburg', () => {
  expect(addressValues(null)).toEqual({
    address_recipient: '',
    address_recipient_addition: '',
    address_street: '',
    address_city: 'Magdeburg',
    address_zip_code: '',
    address_accessible: false,
  });
});

test('addressValues and addressInput round-trip an address, trimming and nulling empty texts', () => {
  const values = addressValues({ ...institution().address, address_recipient: 'Verein' });
  expect(addressInput({ ...values, address_street: ' Gartenweg 1 ', address_recipient_addition: ' ' })).toEqual({
    address_recipient: 'Verein',
    address_recipient_addition: null,
    address_street: 'Gartenweg 1',
    address_city: 'Magdeburg',
    address_zip_code: '39104',
    address_accessible: true,
  });
});

test('validateAddress wants street, city and a five-digit zip code', () => {
  expect(validateAddress(addressValues(institution().address))).toEqual({});
  expect(validateAddress({ ...addressValues(null), address_city: ' ', address_zip_code: '391' })).toEqual({
    address_street: 'Bitte ausfüllen.',
    address_city: 'Bitte ausfüllen.',
    address_zip_code: 'Bitte eine fünfstellige Postleitzahl angeben.',
  });
});

test('links: an empty address means no link', () => {
  expect(linkValues(null)).toEqual({ link_type: 'website', value: '' });
  expect(linkInput({ link_type: 'instagram', value: '  ' })).toBeNull();
  const link = { id: uuid(1), link_type: 'mastodon' as const, value: 'https://m.example/@a' };
  expect(linkInput(linkValues(link))).toEqual({ link_type: 'mastodon', value: 'https://m.example/@a' });
});

test.each([
  ['', undefined],
  ['https://example.org', undefined],
  ['HTTP://example.org/x', undefined],
  ['example.org', 'Bitte eine vollständige Adresse mit https:// angeben.'],
  ['https://exa mple.org', 'Bitte eine vollständige Adresse mit https:// angeben.'],
])('validateLink(%p) -> %p', (value, expected) => {
  expect(validateLink({ link_type: 'website', value })).toBe(expected);
});

test('hasErrors looks at every group', () => {
  expect(hasErrors({}, { a: undefined })).toBe(false);
  expect(hasErrors({}, { a: 'Fehler' })).toBe(true);
});
