import { completeLogin, LoginError, startLogin } from '../loginFlow';
import { exchangeCode, getMe } from '../../../api/auth';
import { codeChallenge } from '../../../utils/pkce';
import { authConfig, me } from '../../../test/utils';

jest.mock('../../../api/auth');

const exchangeCodeMock = jest.mocked(exchangeCode);
const getMeMock = jest.mocked(getMe);

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
});

const pending = () => JSON.parse(sessionStorage.getItem('bne.login') ?? 'null');

describe('startLogin', () => {
  test('builds the authorize URL with state and S256 challenge', async () => {
    const url = new URL(await startLogin(authConfig(), '/angebote'));

    expect(`${url.origin}${url.pathname}`).toBe('https://auth.example.org/application/o/authorize/');
    const params = Object.fromEntries(url.searchParams);
    expect(params).toEqual({
      client_id: 'bne-client',
      redirect_uri: 'http://localhost/callback',
      response_type: 'code',
      scope: 'openid profile email',
      state: pending().state,
      code_challenge: await codeChallenge(pending().verifier),
      code_challenge_method: 'S256',
    });
    expect(pending().returnTo).toBe('/angebote');
  });

  test('a fresh state and verifier per login', async () => {
    await startLogin(authConfig(), '/');
    const first = pending();
    await startLogin(authConfig(), '/');
    expect(pending().state).not.toBe(first.state);
    expect(pending().verifier).not.toBe(first.verifier);
  });

  test.each(['//evil.example', 'https://evil.example', 'relative'])('returnTo %p becomes /', async (path) => {
    await startLogin(authConfig(), path);
    expect(pending().returnTo).toBe('/');
  });

  test.each([
    ['disabled', { enabled: false }],
    ['no client id', { client_id: null }],
  ])('rejects an unusable config: %s', async (_name, overrides) => {
    await expect(startLogin(authConfig(overrides), '/')).rejects.toBeInstanceOf(LoginError);
    expect(sessionStorage.getItem('bne.login')).toBeNull();
  });
});

describe('completeLogin', () => {
  const now = () => 1_000_000;

  const start = async (returnTo = '/') => {
    await startLogin(authConfig(), returnTo);
    return pending() as { state: string; verifier: string };
  };

  test('exchanges the code with the verifier and loads the user', async () => {
    const { state, verifier } = await start('/zurueck');
    exchangeCodeMock.mockResolvedValue({ access_token: 'tok', token_type: 'Bearer', expires_in: 300, scope: null });
    getMeMock.mockResolvedValue(me());

    const result = await completeLogin(`?code=c0de&state=${state}`, now);

    expect(exchangeCodeMock).toHaveBeenCalledWith('c0de', verifier);
    expect(getMeMock).toHaveBeenCalledWith('tok');
    expect(result).toEqual({
      session: { token: 'tok', expiresAt: 1_000_000 + 300_000, user: me() },
      returnTo: '/zurueck',
    });
    expect(sessionStorage.getItem('bne.login')).toBeNull();
  });

  test.each([
    ['state mismatch', (state: string) => `?code=c&state=${state}x`, 'ungültig'],
    ['no code', (state: string) => `?state=${state}`, 'ungültig'],
    ['error from Authentik', (state: string) => `?error=access_denied&state=${state}`, 'abgebrochen'],
  ])('%s is rejected without exchanging', async (_name, query, message) => {
    const { state } = await start();

    await expect(completeLogin(query(state), now)).rejects.toThrow(message);

    expect(exchangeCodeMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('bne.login')).toBeNull();
  });

  test('without a pending login (e.g. a replayed callback URL)', async () => {
    await expect(completeLogin('?code=c&state=s', now)).rejects.toBeInstanceOf(LoginError);
  });

  test('a malformed pending login', async () => {
    sessionStorage.setItem('bne.login', '{');
    await expect(completeLogin('?code=c&state=s', now)).rejects.toBeInstanceOf(LoginError);
  });

  test('a failed exchange propagates', async () => {
    const { state } = await start();
    exchangeCodeMock.mockRejectedValue(new Error('Login failed'));

    await expect(completeLogin(`?code=c&state=${state}`, now)).rejects.toThrow('Login failed');
  });
});
