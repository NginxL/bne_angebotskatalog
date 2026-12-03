import { ApiError, fileForm, queryString, request } from '../request';
import { fakeResponse, jsonResponse, mockFetch } from '../../test/utils';

const fetchMock = mockFetch();

beforeEach(() => fetchMock.mockReset());

test('prefixes /api and sends JSON headers', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, [1, 2]));
  await expect(request('/offers/')).resolves.toEqual([1, 2]);
  expect(fetchMock).toHaveBeenCalledWith('/api/offers/', {
    headers: { 'Content-Type': 'application/json' },
  });
});

test('adds the bearer token and keeps the caller init', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, {}));
  await request('/x', { method: 'POST', headers: { 'X-Test': '1' } }, 'tok');
  expect(fetchMock.mock.calls[0][1]).toEqual({
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok', 'X-Test': '1' },
  });
});

test('errors carry status and the backend detail', async () => {
  fetchMock.mockResolvedValue(jsonResponse(404, { detail: 'Offer not found' }));
  const error = await request('/x').catch((e) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 404, detail: 'Offer not found', message: 'Offer not found' });
});

test.each([
  ['messages joined', { detail: [{ msg: 'Error 1' }, { loc: ['b'] }, { msg: 'Error 3' }] }, 'Error 1; Error 3'],
  ['no messages', { detail: [{ loc: ['a'] }] }, 'Request failed (422 Error)'],
  ['empty list', { detail: [] }, 'Request failed (422 Error)'],
  ['null detail', { detail: null }, 'Request failed (422 Error)'],
])('422 detail list: %s', async (_name, body, message) => {
  fetchMock.mockResolvedValue(jsonResponse(422, body));
  await expect(request('/x')).rejects.toThrow(message);
});

test('a non-JSON error body keeps the generic message', async () => {
  fetchMock.mockResolvedValue(fakeResponse(502, '<html>Bad Gateway</html>', 'Bad Gateway'));
  const error = await request('/x').catch((e) => e);
  expect(error).toMatchObject({ status: 502, detail: undefined, message: 'Request failed (502 Bad Gateway)' });
});

test('a FormData body gets no JSON content type', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, {}));
  const body = fileForm(new File(['x'], 'a.png', { type: 'image/png' }));
  await request('/x', { method: 'PUT', body }, 'tok');
  expect(fetchMock.mock.calls[0][1]).toEqual({ method: 'PUT', body, headers: { Authorization: 'Bearer tok' } });
  expect((body.get('file') as File).name).toBe('a.png');
});

test('204 resolves with undefined without reading the body', async () => {
  const json = jest.fn();
  fetchMock.mockResolvedValue({ ok: true, status: 204, statusText: 'No Content', json });
  await expect(request('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  expect(json).not.toHaveBeenCalled();
});

test.each([
  [{}, ''],
  [{ skip: undefined }, ''],
  [{ skip: 0 }, '?skip=0'],
  [{ limit: 10 }, '?limit=10'],
  [{ skip: 20, limit: 10 }, '?skip=20&limit=10'],
  [{ institution_id: 3, name: 'a b' }, '?institution_id=3&name=a+b'],
])('queryString(%j) -> %p', (params, expected) => {
  expect(queryString(params)).toBe(expected);
});
