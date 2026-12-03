// PKCE (RFC 7636) and the OAuth `state`, for the login redirect to Authentik.

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** A random, URL-safe string (43 characters for the default 32 bytes). */
export const randomString = (byteLength = 32): string =>
  base64url(crypto.getRandomValues(new Uint8Array(byteLength)));

/** S256 code challenge of a code verifier. */
export const codeChallenge = async (verifier: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
};
