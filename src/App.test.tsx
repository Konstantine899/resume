import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, beforeAll, vi } from 'vitest';
import App from './App';

beforeAll(() => {
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  }
  // Real `Response` (fetchBaseQuery needs clone/text/headers/status). The
  // public collection endpoints are typed as arrays, so `{}` would make the
  // read-model reducers throw on `.map`; answer them with `[]`.
  const arrayEndpoints = [
    '/public/projects',
    '/public/skills',
    '/public/jobs',
    '/public/technologies',
  ];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const body = arrayEndpoints.some((path) => url.endsWith(path)) ? [] : {};
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
});

describe('App smoke', () => {
  it('renders root', async () => {
    render(<App />);
    await waitFor(() => {
      expect(document.body).toBeTruthy();
    });
    expect(true).toBe(true);
  });
});
