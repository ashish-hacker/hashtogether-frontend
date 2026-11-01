import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node's Web Storage global can mask jsdom's browser storage.
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: globalThis.jsdom.window.localStorage,
});

afterEach(cleanup);
