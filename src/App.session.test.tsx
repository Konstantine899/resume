// ============================================
// App session bootstrap + public content composition coverage
// ============================================
//
// `App.test.tsx` only proves that the tree mounts. This suite exercises the
// behaviours App owns now (E2 §4.6):
//   * SessionBootstrap wires `bootstrapSession(dispatch, { refresh, me })`;
//   * PublicContentBootstrap mounts at App level and initiates the 7 public
//     content queries once for every route;
//   * AuthPreferenceSync applies valid server preferences.
//
// The old About poll/merge loop (canonical About reload, BroadcastChannel,
// focus/visibility listeners, localStorage merge) is gone — `PublicContentBootstrap`
// and RTK Query own public content refresh now.
//
// Providers are mocked to passthrough components so the test never needs a
// real router, i18n detector, or theme engine; react-redux is reduced to the
// hooks App actually calls.

import { render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const h = vi.hoisted(() => ({
  bootstrapSession: vi.fn(),
  dispatch: vi.fn(),
  publicInitiate: vi.fn(),
  publicStatus: {} as Record<string, string | undefined>,
  unsubscribe: vi.fn(),
  subscriptionOptions: {
    refetchOnFocus: true,
    refetchOnReconnect: true,
  },
  setTheme: vi.fn(),
  setLanguage: vi.fn(),
  user: { current: null as unknown },
}));

vi.mock('@/app/providers', () => {
  const Passthrough = ({ children }: { children: ReactNode }) => children;
  return {
    StoreProvider: Passthrough,
    I18nProvider: Passthrough,
    ThemeProvider: Passthrough,
  };
});

vi.mock('react-redux', async () => {
  const React = await import('react');
  const store = { getState: () => ({}) };
  return {
    ReactReduxContext: React.createContext(null),
    useDispatch: () => h.dispatch,
    useSelector: () => h.user.current,
    useStore: () => store,
  } as unknown as typeof import('react-redux');
});

vi.mock('@/pages/AppRouter', () => ({ AppRouter: () => null }));

vi.mock('@/shared/api/apiSlice', () => {
  const unwrap = async () => ({});
  const publicQuery = (name: string) => ({
    select: () => () => ({ status: h.publicStatus[name] ?? 'uninitialized' }),
    initiate: (arg: unknown, options?: unknown) => {
      h.publicInitiate(name, arg, options);
      return { unsubscribe: h.unsubscribe };
    },
  });
  return {
    PUBLIC_QUERY_SUBSCRIPTION_OPTIONS: h.subscriptionOptions,
    apiSlice: {
      reducer: (state: unknown = {}) => state,
      middleware: () => (next: (action: unknown) => unknown) => next,
      endpoints: {
        refresh: { initiate: () => ({ unwrap }) },
        me: { initiate: () => ({ unwrap }) },
        getPublicAbout: publicQuery('getPublicAbout'),
        getProjects: publicQuery('getProjects'),
        getSkills: publicQuery('getSkills'),
        getJobs: publicQuery('getJobs'),
        getTechnologies: publicQuery('getTechnologies'),
        getContactContent: publicQuery('getContactContent'),
        getPublicSiteSettings: publicQuery('getPublicSiteSettings'),
      },
    },
    baseQuery: vi.fn(),
    baseQueryWithReauth: vi.fn(),
    reauthBaseQuery: vi.fn(),
  };
});

vi.mock('@/features/Auth/model/services/sessionBootstrap', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/features/Auth/model/services/sessionBootstrap')>();
  return { ...actual, bootstrapSession: h.bootstrapSession };
});

vi.mock('@/shared/lib/contexts/ThemeContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/lib/contexts/ThemeContext')>();
  return { ...actual, useTheme: () => ({ setTheme: h.setTheme }) };
});

vi.mock('@/shared/lib/i18n/hooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/lib/i18n/hooks')>();
  return { ...actual, useLanguage: () => ({ setLanguage: h.setLanguage }) };
});

beforeEach(() => {
  h.publicStatus = {};
  h.bootstrapSession.mockReset().mockResolvedValue(undefined);
  h.dispatch.mockReset().mockImplementation((action: unknown) => action);
  h.publicInitiate.mockReset();
  h.unsubscribe.mockReset();
  h.setTheme.mockReset();
  h.setLanguage.mockReset();
  h.user.current = null;
});

afterEach(() => {
  localStorage.clear();
});

describe('SessionBootstrap — server session bootstrap', () => {
  it('calls bootstrapSession with dispatch and the refresh/me API', async () => {
    render(<App />);

    await waitFor(() => expect(h.bootstrapSession).toHaveBeenCalledTimes(1));

    const [dispatch, api] = h.bootstrapSession.mock.calls[0] as [
      unknown,
      { refresh: () => Promise<unknown>; me: () => Promise<unknown> },
    ];
    expect(dispatch).toBe(h.dispatch);
    expect(typeof api.refresh).toBe('function');
    expect(typeof api.me).toBe('function');

    h.dispatch.mockClear();
    await expect(api.refresh()).resolves.toEqual({});
    await expect(api.me()).resolves.toEqual({});
    expect(h.dispatch).toHaveBeenCalledTimes(2);
  });
});

describe('PublicContentBootstrap — App-level public queries', () => {
  it('mounts at App level and initiates all 7 public queries once', async () => {
    render(<App />);

    await waitFor(() => expect(h.publicInitiate).toHaveBeenCalledTimes(7));

    const names = h.publicInitiate.mock.calls.map(([name]) => name).sort();
    expect(names).toEqual(
      [
        'getPublicAbout',
        'getProjects',
        'getSkills',
        'getJobs',
        'getTechnologies',
        'getContactContent',
        'getPublicSiteSettings',
      ].sort()
    );

    for (const call of h.publicInitiate.mock.calls) {
      expect(call[1]).toBeUndefined();
      expect(call[2]).toEqual({ subscriptionOptions: h.subscriptionOptions });
    }
  });

  it('skips public queries that are already fulfilled or pending', async () => {
    h.publicStatus.getPublicAbout = 'fulfilled';
    h.publicStatus.getProjects = 'pending';

    render(<App />);

    await waitFor(() => expect(h.publicInitiate).toHaveBeenCalledTimes(5));
    const names = h.publicInitiate.mock.calls.map(([name]) => name);
    expect(names).not.toContain('getPublicAbout');
    expect(names).not.toContain('getProjects');
    expect(names).toContain('getContactContent');
  });

  it('unsubscribes all public subscriptions on unmount', async () => {
    const { unmount } = render(<App />);
    await waitFor(() => expect(h.publicInitiate).toHaveBeenCalledTimes(7));

    unmount();
    expect(h.unsubscribe).toHaveBeenCalledTimes(7);
  });
});

describe('AuthPreferenceSync — server preferences', () => {
  it('applies a valid server theme and language', async () => {
    h.user.current = { id: 'u1', theme: 'dark', language: 'ru' };

    render(<App />);

    await waitFor(() => expect(h.setTheme).toHaveBeenCalledWith('dark'));
    expect(h.setLanguage).toHaveBeenCalledWith('ru');
  });

  it('applies light and english preferences', async () => {
    h.user.current = { id: 'u1', theme: 'light', language: 'en' };

    render(<App />);

    await waitFor(() => expect(h.setTheme).toHaveBeenCalledWith('light'));
    expect(h.setLanguage).toHaveBeenCalledWith('en');
  });

  it('ignores unknown preference values', async () => {
    h.user.current = { id: 'u1', theme: 'oled', language: 'de' };

    render(<App />);

    await waitFor(() => expect(h.bootstrapSession).toHaveBeenCalledTimes(1));
    expect(h.setTheme).not.toHaveBeenCalled();
    expect(h.setLanguage).not.toHaveBeenCalled();
  });

  it('does nothing for an anonymous session', async () => {
    render(<App />);

    await waitFor(() => expect(h.bootstrapSession).toHaveBeenCalledTimes(1));
    expect(h.setTheme).not.toHaveBeenCalled();
    expect(h.setLanguage).not.toHaveBeenCalled();
  });
});
