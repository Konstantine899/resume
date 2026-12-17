// ============================================
// StoreProvider — global RTK store (admin-panel plan §8.2-A / WU-2)
// ============================================
//
// Placement: `app/providers` (FSD decision table: app-wide providers live
// in `app`). The FSD matrix forbids `app` → `features`, so the reducer-map
// is INJECTED from the composition root (`src/App.tsx`, outside slices):
// pass a module-level constant as `reducers` — a fresh object literal per
// render would rebuild the store (the map is a useMemo dependency).

import { configureStore } from '@reduxjs/toolkit';
import type { Middleware, ReducersMapObject } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { apiSlice } from '@/shared/api';

type StoreProviderProps = {
  children: ReactNode;
  /**
   * Reducer-map for the root store. Injected from the composition root —
   * this slice may only import `shared` + Redux Toolkit itself.
   */
  reducers: ReducersMapObject;
};

export const StoreProvider = ({ children, reducers }: StoreProviderProps) => {
  // RTK Query stub (migration plan rev.3 §3.7): apiSlice middleware is part
  // of the store from day one, so the real-server swap needs no wiring.
  // The injected ReducersMapObject is intentionally generic (FSD: the api
  // reducer rides the map from the composition root), so TS cannot see the
  // `api` state key when typing the middleware — the `Middleware` cast is a
  // TYPE-only widening, the runtime wiring is exact (reducer + middleware
  // pair, both from apiSlice).
  const store = useMemo(
    () =>
      configureStore({
        reducer: reducers,
        middleware: (getDefaultMiddleware) =>
          getDefaultMiddleware({
            serializableCheck: {
              // The Job entity contract stores real Date instances and
              // storage.ts revives them on read; period sort/format call
              // Date methods directly. Persistence still serializes to ISO,
              // so only these two state paths are exempt — every other
              // non-serializable value is still reported.
              ignoredPaths: [/^adminJobs\.\d+\.(startDate|endDate)$/],
              ignoredActionPaths: [
                'meta.arg',
                'meta.baseQueryMeta',
                'payload.startDate',
                'payload.endDate',
              ],
            },
          }).concat(apiSlice.middleware as Middleware),
      }),
    [reducers]
  );

  // Enables refetchOnFocus/refetchOnReconnect for RTK Query subscriptions.
  // setupListeners returns its own cleanup function.
  useEffect(() => setupListeners(store.dispatch), [store]);

  return <Provider store={store}>{children}</Provider>;
};
