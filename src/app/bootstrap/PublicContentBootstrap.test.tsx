import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PublicContentBootstrap } from './PublicContentBootstrap';

const ENDPOINTS = [
  'getPublicAbout',
  'getProjects',
  'getSkills',
  'getJobs',
  'getTechnologies',
  'getContactContent',
  'getPublicSiteSettings',
] as const;

const h = vi.hoisted(() => ({
  initiate: new Map<string, ReturnType<typeof vi.fn>>(),
  unsubscribe: new Map<string, ReturnType<typeof vi.fn>>(),
  states: new Map<string, { status?: string } | undefined>(),
  failSiteSettings: { current: false },
  dispatch: vi.fn((action: unknown) => action),
}));

vi.mock('@/shared/api', () => {
  const endpoints: Record<string, unknown> = {};
  for (const name of [
    'getPublicAbout',
    'getProjects',
    'getSkills',
    'getJobs',
    'getTechnologies',
    'getContactContent',
    'getPublicSiteSettings',
  ]) {
    endpoints[name] = {
      select: () => () => h.states.get(name),
      initiate: (arg: unknown, options?: unknown) =>
        (h.initiate.get(name) as ((arg: unknown, options?: unknown) => unknown) | undefined)?.(
          arg,
          options
        ),
    };
  }
  return {
    apiSlice: { endpoints },
    PUBLIC_QUERY_SUBSCRIPTION_OPTIONS: {
      refetchOnFocus: true,
      refetchOnReconnect: true,
    },
  };
});

vi.mock('react-redux', () => ({
  useDispatch: () => h.dispatch,
  useStore: () => ({ getState: () => ({}) }),
}));

beforeEach(() => {
  h.initiate.clear();
  h.unsubscribe.clear();
  h.states.clear();
  h.failSiteSettings.current = false;
  h.dispatch.mockClear();

  for (const name of ENDPOINTS) {
    const unsubscribe = vi.fn();
    h.unsubscribe.set(name, unsubscribe);
    h.initiate.set(
      name,
      vi.fn((arg: unknown, options?: unknown) => {
        if (name === 'getPublicSiteSettings' && h.failSiteSettings.current) {
          return Promise.reject(new Error('offline'));
        }
        return { arg, options, unsubscribe };
      })
    );
  }
});

describe('PublicContentBootstrap', () => {
  it('initiates all 7 public queries once with focus/reconnect options', () => {
    render(<PublicContentBootstrap />);

    for (const name of ENDPOINTS) {
      expect(h.initiate.get(name)).toHaveBeenCalledTimes(1);
      expect(h.initiate.get(name)).toHaveBeenCalledWith(undefined, {
        subscriptionOptions: { refetchOnFocus: true, refetchOnReconnect: true },
      });
    }
  });

  it('does not re-initiate queries that are fulfilled or pending', () => {
    h.states.set('getPublicAbout', { status: 'fulfilled' });
    h.states.set('getProjects', { status: 'pending' });

    render(<PublicContentBootstrap />);

    expect(h.initiate.get('getPublicAbout')).not.toHaveBeenCalled();
    expect(h.initiate.get('getProjects')).not.toHaveBeenCalled();
    expect(h.initiate.get('getSkills')).toHaveBeenCalledTimes(1);
    expect(h.initiate.get('getPublicSiteSettings')).toHaveBeenCalledTimes(1);
  });

  it('initiates rejected/uninitialized queries', () => {
    h.states.set('getJobs', { status: 'rejected' });
    render(<PublicContentBootstrap />);
    expect(h.initiate.get('getJobs')).toHaveBeenCalledTimes(1);
  });

  it('isolates a site-settings initiation failure', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    h.failSiteSettings.current = true;

    expect(() => render(<PublicContentBootstrap />)).not.toThrow();
    await waitFor(() => expect(warn).toHaveBeenCalled());

    expect(h.initiate.get('getPublicAbout')).toHaveBeenCalledTimes(1);
    expect(h.initiate.get('getContactContent')).toHaveBeenCalledTimes(1);
    expect(h.initiate.get('getPublicSiteSettings')).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('does not re-initiate on re-render', () => {
    const { rerender } = render(<PublicContentBootstrap />);
    rerender(<PublicContentBootstrap />);

    expect(h.initiate.get('getPublicAbout')).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes all subscriptions on unmount', () => {
    const { unmount } = render(<PublicContentBootstrap />);
    unmount();

    for (const name of ENDPOINTS) {
      expect(h.unsubscribe.get(name)).toHaveBeenCalledTimes(1);
    }
  });
});
