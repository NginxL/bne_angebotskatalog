import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError } from '../../api/request';
import { makeStore } from '../../store';
import { session } from '../../test/utils';
import { useDelete } from '../useDelete';

const navigated = jest.fn();

const wrapper =
  (loggedIn: boolean) =>
  ({ children }: { children: ReactNode }) => (
    <Provider store={makeStore({ auth: { config: null, session: loggedIn ? session() : null } })}>
      <MemoryRouter initialEntries={['/x']}>
        <Routes>
          <Route path="/x" element={children} />
          <Route path="/ziel" element={<Navigated />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );

const Navigated = () => {
  navigated();
  return null;
};

beforeEach(() => navigated.mockReset());

test('does nothing without a session', async () => {
  const run = jest.fn();
  const { result } = renderHook(() => useDelete(run, '/ziel'), { wrapper: wrapper(false) });

  await act(() => result.current.remove());

  expect(run).not.toHaveBeenCalled();
  expect(result.current).toMatchObject({ busy: false, error: null });
});

test('is busy while the delete runs, with the token of the session', async () => {
  const run = jest.fn(() => new Promise(() => {}));
  const { result } = renderHook(() => useDelete(run, '/ziel'), { wrapper: wrapper(true) });

  act(() => void result.current.remove());

  expect(run).toHaveBeenCalledWith('access-token');
  expect(result.current).toMatchObject({ busy: true, error: null });
});

test('goes to the target afterwards', async () => {
  const { result } = renderHook(() => useDelete(() => Promise.resolve(), '/ziel'), { wrapper: wrapper(true) });

  await act(() => result.current.remove());

  expect(navigated).toHaveBeenCalled();
});

test('keeps a failure in German until reset', async () => {
  const run = () => Promise.reject(new ApiError(403, 'Forbidden', 'Not allowed to edit this institution'));
  const { result } = renderHook(() => useDelete(run, '/ziel'), { wrapper: wrapper(true) });

  await act(() => result.current.remove());
  expect(result.current).toMatchObject({ busy: false, error: 'Sie dürfen diese Institution nicht bearbeiten.' });

  act(() => result.current.reset());
  expect(result.current).toMatchObject({ busy: false, error: null });
});
