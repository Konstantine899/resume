import { loadRu } from '@/shared/lib/i18n/config/i18n';
import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// The i18n import above must stay first: it initializes the
// global i18next instance for EVERY unit test. Components like Image used
// to do this transitively (side-effect import), so removing the Hero broke
// tests that assert translated text without rendering Image at all.
//
// The ru locale bundle is lazy in the app (config/i18n.ts), but every unit
// test gets it eagerly: test/story mocks call i18n.changeLanguage('ru') and
// must never race the dynamic import (top-level await is fine in a vitest
// setup module).

await loadRu();

// jsdom does not implement Element.scrollIntoView — stub it once so
// components may call it (e.g. MyWork pagination nav-parity scroll) and
// individual tests may spy on the element instance.
Element.prototype.scrollIntoView = vi.fn();

// Node 26 exposes a global `localStorage` getter that warns and returns
// undefined unless `--localstorage-file` is provided. It shadows jsdom's
// Storage, so i18n/hook tests get `undefined` instead of a working storage.
// Patch Storage.prototype itself so tests that spy on it (quota/SecurityError
// cases) intercept calls, then expose an instance via the prototype.
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  Object.defineProperties(Storage.prototype, {
    length: {
      configurable: true,
      get() {
        return store.size;
      },
    },
    clear: {
      configurable: true,
      value: () => store.clear(),
    },
    getItem: {
      configurable: true,
      value: (key: string) => {
        const value = store.get(String(key));
        return value === undefined ? null : value;
      },
    },
    key: {
      configurable: true,
      value: (index: number) => Array.from(store.keys())[index] ?? null,
    },
    removeItem: {
      configurable: true,
      value: (key: string) => {
        store.delete(String(key));
      },
    },
    setItem: {
      configurable: true,
      value: (key: string, value: string) => {
        store.set(String(key), String(value));
      },
    },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: Object.create(Storage.prototype) as Storage,
  });
}
