import { webcrypto } from 'node:crypto'

// jsdom's own `crypto` can lack `subtle` depending on version; fall back to Node's webcrypto
// so PKCE code (SHA-256 + randomUUID) works the same in tests as in a real browser.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
}
