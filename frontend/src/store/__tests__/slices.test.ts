import { makeStore, type AppStore } from '..';
import { fetchInstitutions } from '../slices/institutionsSlice';
import { fetchOffers } from '../slices/offersSlice';
import { getInstitutions } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import { institution, offer, uuid } from '../../test/utils';

jest.mock('../../api/institutions');
jest.mock('../../api/offers');

beforeEach(() => jest.resetAllMocks());

test('a new store starts empty', () => {
  const empty = { items: [], loaded: false, loading: false, error: null };
  expect(makeStore().getState()).toEqual({
    auth: { config: null, session: null },
    institutions: empty,
    offers: empty,
  });
});

describe.each([
  {
    name: 'institutions' as const,
    run: (store: AppStore) => store.dispatch(fetchInstitutions()),
    api: jest.mocked(getInstitutions) as jest.Mock,
    items: [institution(), institution({ id: uuid(2) })],
    fallback: 'Institutionen konnten nicht geladen werden',
  },
  {
    name: 'offers' as const,
    run: (store: AppStore) => store.dispatch(fetchOffers()),
    api: jest.mocked(getOffers) as jest.Mock,
    items: [offer()],
    fallback: 'Angebote konnten nicht geladen werden',
  },
])('$name slice', ({ name, run, api, items, fallback }) => {
  test('is loading while the request runs', () => {
    api.mockReturnValue(new Promise(() => {}));
    const store = makeStore({ [name]: { items: [], loaded: false, loading: false, error: 'old error' } });
    run(store);
    expect(store.getState()[name]).toEqual({ items: [], loaded: false, loading: true, error: null });
  });

  test('stores the fetched items', async () => {
    api.mockResolvedValue(items);
    const store = makeStore();
    await run(store);
    expect(store.getState()[name]).toEqual({ items, loaded: true, loading: false, error: null });
  });

  test('keeps the old items and stores the error message on failure', async () => {
    api.mockRejectedValue(new ApiError(500, 'Internal Server Error', 'Internal server error'));
    const store = makeStore({ [name]: { items, loaded: true, loading: false, error: null } });
    await run(store);
    expect(store.getState()[name]).toEqual({ items, loaded: true, loading: false, error: 'Internal server error' });
  });

  test('falls back to a German message when the error has none', async () => {
    api.mockRejectedValue({});
    const store = makeStore();
    await run(store);
    expect(store.getState()[name].error).toBe(fallback);
  });
});
