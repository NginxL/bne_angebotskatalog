// Authorization-code flow with PKCE against Authentik. The client secret stays
// in the backend, which exchanges the code (POST /api/auth/token).
import { exchangeCode, getMe, type AuthConfig } from '../../api/auth';
import type { Session } from '../../store/slices/authSlice';
import { codeChallenge, randomString } from '../../utils/pkce';

const PENDING_LOGIN_KEY = 'bne.login';

interface PendingLogin {
  state: string;
  verifier: string;
  returnTo: string;
}

export class LoginError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoginError';
  }
}

/** Leaving the app for Authentik; an object so tests can replace it (jsdom can't navigate). */
export const browser = {
  assign: (url: string) => window.location.assign(url),
};

/** Only same-origin paths; anything else returns to the start page. */
const safePath = (path: unknown): string =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : '/';

/** Remember state and verifier, and return the Authentik URL to redirect to. */
export const startLogin = async (config: AuthConfig, returnTo: string): Promise<string> => {
  if (!config.enabled || !config.authorize_url || !config.client_id || !config.redirect_uri) {
    throw new LoginError('Die Anmeldung ist nicht eingerichtet.');
  }
  const pending: PendingLogin = {
    state: randomString(),
    verifier: randomString(),
    returnTo: safePath(returnTo),
  };
  sessionStorage.setItem(PENDING_LOGIN_KEY, JSON.stringify(pending));
  const params = new URLSearchParams({
    client_id: config.client_id,
    redirect_uri: config.redirect_uri,
    response_type: 'code',
    // `profile` carries the groups claim in Authentik's default mappings
    scope: 'openid profile email',
    state: pending.state,
    code_challenge: await codeChallenge(pending.verifier),
    code_challenge_method: 'S256',
  });
  return `${config.authorize_url}?${params}`;
};

/** Read and forget the pending login: a code can only be used once. */
const takePendingLogin = (): PendingLogin | null => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(PENDING_LOGIN_KEY) ?? 'null');
    return stored && typeof stored.state === 'string' && typeof stored.verifier === 'string'
      ? stored
      : null;
  } catch {
    return null;
  } finally {
    sessionStorage.removeItem(PENDING_LOGIN_KEY);
  }
};

/** Finish the login from the callback URL's query string. */
export const completeLogin = async (
  search: string,
  now: () => number = Date.now,
): Promise<{ session: Session; returnTo: string }> => {
  const params = new URLSearchParams(search);
  const pending = takePendingLogin();
  if (params.get('error')) {
    throw new LoginError('Die Anmeldung wurde abgebrochen.');
  }
  const code = params.get('code');
  if (!pending || !code || params.get('state') !== pending.state) {
    throw new LoginError('Die Anmeldung ist ungültig oder abgelaufen. Bitte erneut anmelden.');
  }
  const token = await exchangeCode(code, pending.verifier);
  const user = await getMe(token.access_token);
  return {
    session: { token: token.access_token, expiresAt: now() + token.expires_in * 1000, user },
    returnTo: safePath(pending.returnTo),
  };
};
