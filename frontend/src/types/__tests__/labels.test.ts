import {
  COST_TYPES,
  COST_TYPE_LABELS,
  INSTITUTION_TYPES,
  INSTITUTION_TYPE_LABELS,
  LINK_TYPES,
  LINK_TYPE_LABELS,
  LOCATIONS,
  LOCATION_LABELS,
  OFFER_TYPES,
  OFFER_TYPE_LABELS,
  RECURRENCE_UNITS,
  RECURRENCE_UNIT_LABELS,
  SDGS,
  SDG_LABELS,
  isInstitutionType,
  targetGroupLabel,
} from '..';

test.each([
  ['institution types', INSTITUTION_TYPES, INSTITUTION_TYPE_LABELS],
  ['offer types', OFFER_TYPES, OFFER_TYPE_LABELS],
  ['locations', LOCATIONS, LOCATION_LABELS],
  ['recurrence units', RECURRENCE_UNITS, RECURRENCE_UNIT_LABELS],
  ['cost types', COST_TYPES, COST_TYPE_LABELS],
  ['link types', LINK_TYPES, LINK_TYPE_LABELS],
  ['SDGs', SDGS, SDG_LABELS],
] as const)('every value of the %s has a label, and nothing else', (_name, values, labels) => {
  expect(Object.keys(labels).sort()).toEqual(values.map(String).sort());
});

test.each([
  ['grundschulkinder', 'Grundschulkinder'],
  ['pädagogen', 'Pädagog:innen'],
  ['junge_erwachsene', 'Junge erwachsene'],
  ['senioren', 'Senioren'],
])('targetGroupLabel(%p) -> %p', (value, expected) => {
  expect(targetGroupLabel(value)).toBe(expected);
});

test.each([
  ['verein', true],
  ['städtisches_unternehmen', true],
  ['raumstation', false],
  ['', false],
])('isInstitutionType(%p) -> %p', (value, expected) => {
  expect(isInstitutionType(value)).toBe(expected);
});
