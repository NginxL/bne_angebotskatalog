import { codeChallenge, randomString } from '../pkce';

test('randomString is URL-safe and 43 characters for 32 bytes', () => {
  const value = randomString();
  expect(value).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(randomString()).not.toBe(value);
});

test('randomString length follows the byte length', () => {
  expect(randomString(64)).toHaveLength(86);
});

test('codeChallenge matches the RFC 7636 example', async () => {
  // RFC 7636, Appendix B
  await expect(codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).resolves.toBe(
    'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  );
});
