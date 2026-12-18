// Slice/selector tests (E2 §4.1: server-backed read model — getTechnologies
// query fulfilled action builds the read model, `setAll` replaces it, no
// storage hydration and no UI-driven CRUD reducers).

import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it } from 'vitest';

import type { PublicTechnologyDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { TECHNOLOGIES_SEED } from '../constants/constants';
import { selectAllTechnologies, selectTechnologyKeys } from '../selectors/selectors';
import { setAll } from './technologiesSlice';

const DTO: PublicTechnologyDto = {
  key: 'react',
  url: 'https://cdn.example/react.svg',
  invertInDark: true,
};

const MEDIA_KEY_DTO: PublicTechnologyDto = {
  key: 'custom',
  url: '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp',
};

const makeStore = () => configureStore({ reducer: storeReducers });

const seedTechnologiesAction = (technologies: PublicTechnologyDto[]) => ({
  type: 'api/executeQuery/fulfilled',
  payload: technologies,
  meta: {
    arg: {
      endpointName: 'getTechnologies',
      originalArgs: undefined,
      queryCacheKey: 'getTechnologies(undefined)',
      type: 'query',
    },
    requestId: 'technologies-slice-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: Date.now(),
  },
});

beforeEach(() => {
  localStorage.clear();
});

describe('storeReducers injection', () => {
  it('exposes the technologies slice under its plan key', () => {
    expect(storeReducers).toHaveProperty('technologies');
  });
});

describe('server-backed read model (E2 §4.1)', () => {
  it('starts empty without respecting a stale localStorage catalog', () => {
    localStorage.setItem('technologies', JSON.stringify({ v: 2, technologies: TECHNOLOGIES_SEED }));
    const store = makeStore();
    expect(selectAllTechnologies(store.getState())).toEqual([]);
  });

  it('getTechnologies fulfilled adapts DTOs (name ?? key, raw url, invertInDark)', () => {
    const store = makeStore();
    store.dispatch(seedTechnologiesAction([DTO, MEDIA_KEY_DTO]));

    expect(selectAllTechnologies(store.getState())).toEqual([
      {
        key: 'react',
        name: 'react',
        url: 'https://cdn.example/react.svg',
        invertInDark: true,
      },
      {
        key: 'custom',
        name: 'custom',
        url: '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp',
      },
    ]);
  });

  it('setAll replaces the read model and accepts an empty list', () => {
    const store = makeStore();
    const records = [{ key: 'vue', name: 'vue', url: 'https://cdn.example/vue.svg' }];
    store.dispatch(setAll(records));
    expect(selectAllTechnologies(store.getState())).toEqual(records);

    store.dispatch(setAll([]));
    expect(selectAllTechnologies(store.getState())).toEqual([]);
  });

  it('getTechnologies fulfilled with [] clears the read model', () => {
    const store = makeStore();
    store.dispatch(seedTechnologiesAction([DTO]));
    store.dispatch(seedTechnologiesAction([]));
    expect(selectAllTechnologies(store.getState())).toEqual([]);
  });

  it('a rejected getTechnologies refetch preserves the previously loaded catalog', () => {
    const store = makeStore();
    store.dispatch(seedTechnologiesAction([DTO]));
    const before = selectAllTechnologies(store.getState());

    store.dispatch({
      type: 'api/executeQuery/rejected',
      error: { message: 'network error' },
      meta: {
        arg: {
          endpointName: 'getTechnologies',
          originalArgs: undefined,
          queryCacheKey: 'getTechnologies(undefined)',
          type: 'query',
        },
        requestId: 'technologies-slice-rejected',
        requestStatus: 'rejected',
        rejectedWithValue: false,
        requestState: 'complete',
        aborted: false,
        condition: false,
      },
    });

    expect(selectAllTechnologies(store.getState())).toBe(before);
    expect(selectAllTechnologies(store.getState())).toHaveLength(1);
  });
});

describe('selectors', () => {
  it('selectAllTechnologies reads the technologies key of the root state', () => {
    const store = makeStore();
    expect(selectAllTechnologies(store.getState())).toBe(store.getState().technologies);
  });

  it('selectAllTechnologies reads an empty catalog when the slice is absent (no seed fallback)', () => {
    expect(selectAllTechnologies({})).toEqual([]);
  });

  it('selectTechnologyKeys returns keys in catalog order', () => {
    const store = makeStore();
    store.dispatch(setAll([...TECHNOLOGIES_SEED]));
    expect(selectTechnologyKeys(store.getState())).toEqual(TECHNOLOGIES_SEED.map((t) => t.key));
  });

  it('selectTechnologyKeys never throws without the slice', () => {
    expect(selectTechnologyKeys({})).toEqual([]);
  });
});
