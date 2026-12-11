import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// jsdom has no ResizeObserver, but the charts on the analytics page use one. Without this,
// a chart that is still rendering after a test's own stub is removed crashes the run.
// Tests can still stub a richer version with vi.stubGlobal('ResizeObserver', ...).
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}