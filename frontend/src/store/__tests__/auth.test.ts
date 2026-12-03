import { store } from '..';
import reducer, { loggedIn, loggedOut, setConfig } from '../slices/authSlice';
import { loadSession, saveSession } from '../sessionStorage';
import { authConfig, me, session, uuid } from '../../test/utils';

beforeEach(() => sessionStorage.clear());

describe('authSlice', () => {
  test('starts without config and session', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual({ config: null, session: null });
  });

  test('setConfig, loggedIn and loggedOut', () => {
    const current = session();
    let state = reducer(undefined, setConfig(authConfig()));
    state = reducer(state, loggedIn(current));
    expect(state).toEqual({ config: authConfig(), session: current });
    state = reducer(state, loggedOut());
    expect(state).toEqual({ config: authConfig(), session: null });
  });
});

describe('sessionStorage', () => {
  test('round trip', () => {
    const current = session();
    saveSession(current);
    expect(loadSession()).toEqual(current);
    saveSession(null);
    expect(sessionStorage.getItem('bne.session')).toBeNull();
    expect(loadSession()).toBeNull();
  });

  test('a user without agent row round-trips', () => {
    const current = session({ user: me({ is_redaktion: true, agent_id: null, institution_id: null }) });
    saveSession(current);
    expect(loadSession()).toEqual(current);
  });

  test('an expired session is not loaded', () => {
    saveSession(session({ expiresAt: 1000 }));
    expect(loadSession(1000)).toBeNull();
    expect(loadSession(999)).not.toBeNull();
  });

  test.each([
    ['not JSON', '{'],
    ['no token', JSON.stringify({ expiresAt: Date.now() + 1000, user: { agent_id: uuid(1), institution_id: uuid(1) } })],
    [
      'numeric ids from before the UUIDs',
      JSON.stringify({ token: 't', expiresAt: Date.now() + 1000, user: { agent_id: 1, institution_id: 1 } }),
    ],
    ['no user', JSON.stringify({ token: 't', expiresAt: Date.now() + 1000 })],
    ['user without agent fields', JSON.stringify({ token: 't', expiresAt: Date.now() + 1000, user: {} })],
    [
      'the old shape with institution_ids',
      JSON.stringify({ token: 't', expiresAt: Date.now() + 1000, user: { institution_ids: [1], institution_id: 1 } }),
    ],
  ])('a malformed entry is ignored: %s', (_name, stored) => {
    sessionStorage.setItem('bne.session', stored);
    expect(loadSession()).toBeNull();
  });

  test('storage errors are swallowed', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => saveSession(session())).not.toThrow();
    setItem.mockRestore();
  });
});

test('the app store writes the session to sessionStorage when it changes', () => {
  const current = session();
  store.dispatch(loggedIn(current));
  expect(loadSession()).toEqual(current);

  store.dispatch(setConfig(authConfig()));
  expect(loadSession()).toEqual(current);

  store.dispatch(loggedOut());
  expect(sessionStorage.getItem('bne.session')).toBeNull();
});
