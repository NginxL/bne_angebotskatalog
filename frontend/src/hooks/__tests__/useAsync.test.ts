import { act, renderHook, waitFor } from '@testing-library/react';
import { useAsync } from '../useAsync';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

test('null loads nothing', () => {
  const { result } = renderHook(() => useAsync(null));
  expect(result.current).toEqual({ data: undefined, error: undefined, failed: false, loading: false });
});

test('loads and keeps the data', async () => {
  const load = () => Promise.resolve(42);
  const { result } = renderHook(() => useAsync(load));
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current).toEqual({ data: 42, error: undefined, failed: false, loading: false });
});

test('keeps the error', async () => {
  const error = new Error('kaputt');
  const load = () => Promise.reject(error);
  const { result } = renderHook(() => useAsync(load));
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current).toEqual({ data: undefined, error, failed: true, loading: false });
});

test('a new load function starts over and drops the outdated result', async () => {
  const first = deferred<string>();
  const second = deferred<string>();
  const loadFirst = () => first.promise;
  const loadSecond = () => second.promise;
  const { result, rerender } = renderHook(({ load }) => useAsync(load), { initialProps: { load: loadFirst } });

  rerender({ load: loadSecond });
  await act(async () => first.resolve('alt'));
  expect(result.current).toMatchObject({ data: undefined, loading: true });

  await act(async () => second.resolve('neu'));
  expect(result.current).toMatchObject({ data: 'neu', loading: false });
});

test('an outdated failure is dropped too', async () => {
  const first = deferred<string>();
  const loadFirst = () => first.promise;
  const loadSecond = () => Promise.resolve('neu');
  const { result, rerender } = renderHook(({ load }) => useAsync(load), { initialProps: { load: loadFirst } });

  rerender({ load: loadSecond });
  await act(async () => first.reject(new Error('alt')));
  await waitFor(() => expect(result.current.data).toBe('neu'));
  expect(result.current.failed).toBe(false);
});
