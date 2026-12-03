const { TextEncoder, TextDecoder } = require('util');
const { webcrypto } = require('crypto');

Object.assign(global, {
  TextDecoder,
  TextEncoder,
});

// jsdom's crypto has no `subtle` (needed for the PKCE challenge)
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
