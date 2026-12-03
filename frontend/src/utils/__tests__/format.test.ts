import { costLabel, durationLabel, participantsLabel, recurrenceLabel } from '../format';
import { offer } from '../../test/utils';

test.each([
  [0, '0 Minuten'],
  [1, '1 Minute'],
  [45, '45 Minuten'],
  [60, '1 Stunde'],
  [90, '1 Stunde 30 Minuten'],
  [121, '2 Stunden 1 Minute'],
  [480, '8 Stunden'],
])('durationLabel(%d) -> %p', (minutes, expected) => {
  expect(durationLabel(minutes)).toBe(expected);
});

test.each([
  [null, null, null],
  [1, null, null],
  [null, 'woche', null],
  [1, 'woche', 'jede Woche'],
  [1, 'monat', 'jeden Monat'],
  [1, 'jahr', 'jedes Jahr'],
  [2, 'woche', 'alle 2 Wochen'],
  [3, 'monat', 'alle 3 Monate'],
  [5, 'jahr', 'alle 5 Jahre'],
] as const)('recurrenceLabel(%p, %p) -> %p', (interval, unit, expected) => {
  expect(recurrenceLabel(interval, unit)).toBe(expected);
});

test.each([
  ['free', offer(), 'Kostenlos'],
  ['paid with unit', offer({ cost_type: 'paid', cost_amount: 3.5, cost_unit: 'pro Person' }), '3,50 € pro Person'],
  ['paid without unit', offer({ cost_type: 'paid', cost_amount: 1200 }), '1.200,00 €'],
  ['paid without amount', offer({ cost_type: 'paid' }), 'Kostenpflichtig'],
])('costLabel: %s', (_name, value, expected) => {
  expect(costLabel(value)).toBe(expected);
});

test.each([
  [1, 1, '1 Person'],
  [2, 2, '2 Personen'],
  [5, 25, '5–25 Personen'],
])('participantsLabel(%d, %d) -> %p', (min, max, expected) => {
  expect(participantsLabel(min, max)).toBe(expected);
});
