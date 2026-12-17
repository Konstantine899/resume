// ============================================
// PublicContentBootstrap — starts + holds public content queries
// ============================================
//
// Mounted beside SessionBootstrap inside StoreProvider (App level), so it
// covers every route including /admin/*. It initiates each public query
// once unless the cache entry is already loading or fulfilled, keeps the
// subscriptions alive for refetchOnFocus/refetchOnReconnect, and isolates
// site-settings failures so bootstrap can never break rendering.

import { useEffect, useRef } from 'react';
import { useDispatch, useStore } from 'react-redux';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { apiSlice, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';

const PUBLIC_ENDPOINTS = [
  'getPublicAbout',
  'getProjects',
  'getSkills',
  'getJobs',
  'getTechnologies',
  'getContactContent',
  'getPublicSiteSettings',
] as const;

type PublicEndpointName = (typeof PUBLIC_ENDPOINTS)[number];

type QuerySelectResult = { status?: string } | undefined;

type PublicQueryEndpoint = {
  select: () => (state: unknown) => QuerySelectResult;
  initiate: (
    arg: undefined,
    options?: { subscriptionOptions?: typeof PUBLIC_QUERY_SUBSCRIPTION_OPTIONS }
  ) => { unsubscribe?: () => void } | Promise<unknown>;
};

const shouldInitiate = (state: QuerySelectResult): boolean => {
  const status = state?.status;
  return status !== 'fulfilled' && status !== 'pending';
};

const logBootstrapIssue = (message: string, error?: unknown): void => {
  // eslint-disable-next-line no-console
  console.warn(`[PublicContentBootstrap] ${message}`, error);
};

export const PublicContentBootstrap: React.FC = () => {
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const store = useStore<unknown>();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const subscriptions: Array<() => void> = [];

    for (const endpointName of PUBLIC_ENDPOINTS as readonly PublicEndpointName[]) {
      try {
        const endpoint = apiSlice.endpoints[endpointName] as unknown as PublicQueryEndpoint;
        const select = endpoint.select();
        if (!shouldInitiate(select(store.getState()))) continue;

        const result = dispatch(
          endpoint.initiate(undefined, {
            subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
          }) as never
        ) as unknown as { unsubscribe?: () => void } | Promise<unknown>;

        if (endpointName === 'getPublicSiteSettings') {
          // Site settings are optional chrome: a failure must stay isolated
          // and never reject the bootstrap or affect other queries.
          void Promise.resolve(result)
            .then((action) => {
              const meta = (action as { meta?: { requestStatus?: string } } | undefined)?.meta;
              if (meta?.requestStatus === 'rejected') {
                logBootstrapIssue('site settings query rejected');
              }
            })
            .catch((error: unknown) => {
              logBootstrapIssue('site settings initiation failed', error);
            });
        }

        if (
          result !== null &&
          typeof result === 'object' &&
          'unsubscribe' in result &&
          typeof (result as { unsubscribe?: unknown }).unsubscribe === 'function'
        ) {
          const unsubscribe = (result as { unsubscribe: () => void }).unsubscribe;
          subscriptions.push(() => unsubscribe());
        }
      } catch (error) {
        logBootstrapIssue(`${endpointName} initiation failed`, error);
      }
    }

    return () => {
      for (const unsubscribe of subscriptions) {
        try {
          unsubscribe();
        } catch {
          // Teardown must never throw.
        }
      }
    };
  }, [dispatch, store]);

  return null;
};
