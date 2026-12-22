import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// React Router's data router builds a Request with jsdom's AbortSignal, which
// Node's Request rejects. Drop the signal in tests (navigation is synchronous here).
const NodeRequest = globalThis.Request;
globalThis.Request = class extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const rest: RequestInit = { ...init };
    delete rest.signal;
    super(input, rest);
  }
} as typeof Request;

// jsdom has no scrolling; ScrollRestoration calls scrollTo.
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
});
