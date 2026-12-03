import { routeId } from '../routeId';
import { uuid } from '../../test/utils';

const ID = '3f2b8c1e-9d4a-4c7b-8e2f-1a2b3c4d5e6f';

test.each([
  [ID, ID],
  [ID.toUpperCase(), ID],
  [uuid(1), uuid(1)],
  [undefined, null],
  ['', null],
  ['1', null],
  ['abc', null],
  [ID.replaceAll('-', ''), null],
  [`${ID}0`, null],
  [` ${ID}`, null],
  ['3f2b8c1e-9d4a-4c7b-8e2f-1a2b3c4d5e6g', null],
])('routeId(%p) -> %p', (value, expected) => {
  expect(routeId(value)).toBe(expected);
});
