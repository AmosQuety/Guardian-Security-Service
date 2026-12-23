import '@testing-library/jest-dom/vitest';
import { webcrypto } from 'node:crypto';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// The device fingerprint uses Web Crypto, which jsdom does not fully provide.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

// No network in tests: the public-IP lookup fails quietly, as it would offline.
globalThis.fetch = vi.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});
