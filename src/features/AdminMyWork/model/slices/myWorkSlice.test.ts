// Slice/selector tests (E2 §4.2: server-backed read model, no storage/seed).

import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Project } from '@/entities/Project';
import type { PublicProjectDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { myWorkReducer, setAll } from './myWorkSlice';
import {
  selectAllProjects,
  selectFeaturedProjects,
  selectProjectById,
} from '../selectors/selectors';

const DTOS: PublicProjectDto[] = [
  {
    id: '1',
    title: 'Dragonfly',
    description: { en: 'First project', ru: 'Первый проект' },
    techIcons: ['react'],
    link: 'https://example.com',
    image: '/images/projects/dragonfly.webp',
    category: 'ecommerce',
    status: 'completed',
    featured: true,
    year: 2023,
  },
  {
    id: '2',
    title: 'Blog',
    description: { en: 'Second project', ru: 'Второй проект' },
    techIcons: [],
    link: null,
    image: '',
    featured: false,
  },
];

const PROJECTS: Project[] = [
  {
    id: '10',
    title: 'Local',
    description: { en: 'Local', ru: 'Локальный' },
    techIcons: [],
    link: null,
    image: '',
    featured: true,
  },
];

const makeStore = () => configureStore({ reducer: storeReducers });

/**
 * The `getProjects` query fulfilled/rejected actions as RTK Query emits
 * them. `endpoint.matchFulfilled` is a matcher (predicate), not an action
 * creator — the slice listens for `api/executeQuery/fulfilled` filtered by
 * `meta.arg.endpointName` + `meta.requestStatus`.
 */
const getProjectsFulfilled = (payload: PublicProjectDto[], requestId = 'req-1') => ({
  type: 'api/executeQuery/fulfilled',
  payload,
  meta: {
    arg: { type: 'query', endpointName: 'getProjects', originalArgs: undefined },
    requestId,
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: 1,
    baseQueryMeta: {},
  },
});

const getProjectsRejected = (error: unknown, requestId = 'req-2') => ({
  type: 'api/executeQuery/rejected',
  error,
  meta: {
    arg: { type: 'query', endpointName: 'getProjects', originalArgs: undefined },
    requestId,
    requestStatus: 'rejected',
    rejectedWithValue: false,
    baseQueryMeta: {},
  },
});

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('storeReducers injection', () => {
  it('exposes the myWork slice under its plan key', () => {
    expect(storeReducers).toHaveProperty('myWork');
  });
});

describe('myWorkSlice: server-backed initialState', () => {
  it('starts empty without reading localStorage', () => {
    localStorage.setItem('resume.projects', JSON.stringify({ v: 1, projects: DTOS }));
    const store = makeStore();

    expect(selectAllProjects(store.getState())).toEqual([]);
  });

  it('getProjects matchFulfilled adapts public DTOs to Project[]', () => {
    const store = makeStore();

    store.dispatch(getProjectsFulfilled(DTOS, 'req-1'));

    const all = selectAllProjects(store.getState());
    expect(all).toHaveLength(2);
    expect(all[0]).toEqual({
      id: '1',
      title: 'Dragonfly',
      description: { en: 'First project', ru: 'Первый проект' },
      techIcons: ['react'],
      link: 'https://example.com',
      image: '/images/projects/dragonfly.webp',
      category: 'ecommerce',
      status: 'completed',
      featured: true,
      year: 2023,
    });
    expect(all[1]).toEqual({
      id: '2',
      title: 'Blog',
      description: { en: 'Second project', ru: 'Второй проект' },
      techIcons: [],
      link: null,
      image: '',
      featured: false,
    });
  });

  it('matchRejected keeps already loaded projects (no wipe)', () => {
    const store = makeStore();
    store.dispatch(getProjectsFulfilled(DTOS, 'req-1'));
    const before = selectAllProjects(store.getState());

    store.dispatch(getProjectsRejected({ status: 'FETCH_ERROR', error: 'offline' }, 'req-2'));

    expect(selectAllProjects(store.getState())).toEqual(before);
  });

  it('setAll replaces the collection', () => {
    const store = makeStore();
    store.dispatch(setAll(PROJECTS));

    expect(selectAllProjects(store.getState())).toEqual(PROJECTS);
  });

  it('empty fulfilled payload [] is the empty state, not an error', () => {
    const store = makeStore();
    store.dispatch(setAll(PROJECTS));
    store.dispatch(getProjectsFulfilled([], 'req-3'));

    expect(selectAllProjects(store.getState())).toEqual([]);
  });

  it('reducer handles undefined state as []', () => {
    expect(myWorkReducer(undefined, { type: '@@init' })).toEqual([]);
  });
});

describe('selectors', () => {
  it('selectAllProjects reads the myWork key of the root state', () => {
    const store = makeStore();
    expect(selectAllProjects(store.getState())).toBe(store.getState().myWork);
  });

  it('selectFeaturedProjects returns only featured records', () => {
    const store = makeStore();
    store.dispatch(getProjectsFulfilled(DTOS, 'req-1'));

    const featured = selectFeaturedProjects(store.getState());
    expect(featured).toHaveLength(1);
    expect(featured[0]?.id).toBe('1');
  });

  it('selectProjectById finds and misses', () => {
    const store = makeStore();
    store.dispatch(getProjectsFulfilled(DTOS, 'req-1'));

    expect(selectProjectById(store.getState(), '1')?.title).toBe('Dragonfly');
    expect(selectProjectById(store.getState(), 'nope')).toBeUndefined();
  });
});
