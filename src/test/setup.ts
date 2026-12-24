import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// React Testing Library does not auto-clean when globals are disabled, which
// this project does (every test imports from vitest explicitly).
afterEach(() => {
  cleanup();
});
