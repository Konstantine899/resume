// ============================================
// StoreProvider — root RTK store (admin-panel plan WU-2)
// ============================================
//
// The provider cannot import slices itself (FSD matrix: app → shared only),
// so the reducer-map is injected from the composition root. These tests use
// a local probe slice to stay layer-clean and prove three things: injected
// reducers are readable, dispatch flows through them, and the store is NOT
// recreated on re-render (the classic prop-object footgun).

import { fireEvent, render, screen } from '@testing-library/react';
import { createSlice } from '@reduxjs/toolkit';
import type { ReactNode } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from './StoreProvider';

const listenerMocks = vi.hoisted(() => ({
  setupListeners: vi.fn(() => vi.fn()),
  unsubscribe: vi.fn(),
}));

vi.mock('@reduxjs/toolkit/query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@reduxjs/toolkit/query')>();
  return {
    ...actual,
    setupListeners: () => {
      listenerMocks.setupListeners();
      return listenerMocks.unsubscribe;
    },
  };
});

type ProbeState = { value: number };
type ProbeRootState = { probe: ProbeState };

const probe = createSlice({
  name: 'probe',
  initialState: { value: 0 },
  reducers: {
    bump(state) {
      state.value += 1;
    },
  },
});

// Module-level map: stable reference across renders (documented contract).
const PROBE_REDUCERS = { probe: probe.reducer };

// Job dates are real Date instances by contract (entity + storage revival);
// the root store exempts only `adminJobs.<index>.startDate/endDate` from the
// serializable check.
const jobsDates = createSlice({
  name: 'adminJobs',
  initialState: [{ startDate: new Date('2022-03-01'), endDate: null as Date | null }],
  reducers: {
    advance(state) {
      const job = state[0];
      if (job) job.endDate = new Date('2023-01-01');
    },
  },
});
const JOBS_DATE_REDUCERS = { adminJobs: jobsDates.reducer };

// Control slice: a Date outside the exempted paths must still be reported.
const dateProbe = createSlice({
  name: 'dateProbe',
  initialState: { value: new Date('2022-03-01') },
  reducers: {
    tick(state) {
      state.value = new Date(state.value.getTime() + 1);
    },
  },
});
const DATE_PROBE_REDUCERS = { dateProbe: dateProbe.reducer };

const ReadValue = () => {
  const value = useSelector((state: ProbeRootState) => state.probe.value);
  return <span data-testid="value">{value}</span>;
};

const BumpButton = () => {
  const dispatch = useDispatch();
  return (
    <button type="button" onClick={() => dispatch(probe.actions.bump())}>
      bump
    </button>
  );
};

const AdvanceDatesButton = () => {
  const dispatch = useDispatch();
  return (
    <button type="button" onClick={() => dispatch(jobsDates.actions.advance())}>
      advance dates
    </button>
  );
};

const TickDateButton = () => {
  const dispatch = useDispatch();
  return (
    <button type="button" onClick={() => dispatch(dateProbe.actions.tick())}>
      tick date
    </button>
  );
};

const serializableErrors = (spy: { mock: { calls: unknown[][] } }): unknown[][] =>
  spy.mock.calls.filter(([message]) =>
    String(message).includes('non-serializable value was detected')
  );

describe('StoreProvider', () => {
  it('enables RTK Query focus/reconnect listeners and cleans up on unmount', () => {
    listenerMocks.setupListeners.mockClear();
    listenerMocks.unsubscribe.mockClear();

    const { unmount } = render(
      <StoreProvider reducers={PROBE_REDUCERS}>
        <ReadValue />
      </StoreProvider>
    );

    expect(listenerMocks.setupListeners).toHaveBeenCalledTimes(1);
    unmount();
    expect(listenerMocks.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('exposes the initial state of injected reducers to the tree', () => {
    render(
      <StoreProvider reducers={PROBE_REDUCERS}>
        <ReadValue />
      </StoreProvider>
    );

    expect(screen.getByTestId('value')).toHaveTextContent('0');
  });

  it('routes dispatches through the injected reducer', () => {
    render(
      <StoreProvider reducers={PROBE_REDUCERS}>
        <ReadValue />
        <BumpButton />
      </StoreProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'bump' }));

    expect(screen.getByTestId('value')).toHaveTextContent('1');
  });

  it('keeps one store across re-renders (no prop-driven recreation)', () => {
    const seen: object[] = [];
    const GrabStore = ({ children }: { children?: ReactNode }) => {
      seen.push(useStore());
      return <>{children}</>;
    };

    const view = (children: ReactNode) => (
      <StoreProvider reducers={PROBE_REDUCERS}>
        <GrabStore>{children}</GrabStore>
      </StoreProvider>
    );

    const { rerender } = render(view(null));
    rerender(view(<ReadValue />));

    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(seen[0]).toBe(seen[seen.length - 1]);
  });

  it('exempts the Job entity Date fields of adminJobs from the serializable check', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <StoreProvider reducers={JOBS_DATE_REDUCERS}>
          <AdvanceDatesButton />
        </StoreProvider>
      );

      fireEvent.click(screen.getByRole('button', { name: 'advance dates' }));

      expect(serializableErrors(errorSpy)).toHaveLength(0);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('still reports Date values outside the exempted paths', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <StoreProvider reducers={DATE_PROBE_REDUCERS}>
          <TickDateButton />
        </StoreProvider>
      );

      fireEvent.click(screen.getByRole('button', { name: 'tick date' }));

      expect(serializableErrors(errorSpy).length).toBeGreaterThan(0);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
