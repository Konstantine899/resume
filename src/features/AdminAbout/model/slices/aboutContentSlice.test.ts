// Slice/selector tests (E2 §4.6: server-backed nullable About read model).

import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it } from 'vitest';

import type { AboutContent } from '@/entities/AboutContent';
import type { PublicAboutDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';

import * as sliceModule from './aboutContentSlice';
import { aboutContentReducer, setDocument } from './aboutContentSlice';
import { selectAboutContent } from '../selectors/selectors';

const CHANGED: AboutContent = {
  fullName: 'Другое Имя',
  descriptions: [
    { en: 'P1', ru: 'А1' },
    { en: 'P2', ru: 'А2' },
    { en: 'P3', ru: 'А3' },
  ],
  stats: {
    aboutStatYears: { en: 'y', ru: 'г' },
    aboutStatProjects: { en: 'p', ru: 'п' },
    aboutStatUsers: { en: 'u', ru: 'ю' },
    aboutStatRemote: { en: 'r', ru: 'у' },
  },
  ctaLabel: { en: 'Go', ru: 'Пойдём' },
  stack: ['react', 'typescript'],
};

const DTO: PublicAboutDto = {
  fullName: 'Ada Lovelace',
  descriptions: [{ en: 'Hello', ru: 'Привет' }],
  stats: { aboutStatYears: { en: '6+', ru: '6+' } },
  statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
  ctaLabel: { en: 'Hire', ru: 'Наймите' },
  portrait: '/media/portrait.webp',
  stack: ['react'],
};

const makeStore = () => configureStore({ reducer: storeReducers });

const fulfilledAction = (payload: PublicAboutDto | null) => ({
  type: 'api/executeQuery/fulfilled',
  payload,
  meta: {
    arg: {
      endpointName: 'getPublicAbout',
      originalArgs: undefined,
      queryCacheKey: 'getPublicAbout(undefined)',
      type: 'query',
    },
    requestId: 'about-slice-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: 0,
  },
});

const rejectedAction = () => ({
  type: 'api/executeQuery/rejected',
  error: { message: 'network error' },
  meta: {
    arg: {
      endpointName: 'getPublicAbout',
      originalArgs: undefined,
      queryCacheKey: 'getPublicAbout(undefined)',
      type: 'query',
    },
    requestId: 'about-slice-test-rejected',
    requestStatus: 'rejected',
    rejectedWithValue: false,
    requestState: 'complete',
    aborted: false,
    condition: false,
  },
});

beforeEach(() => {
  localStorage.clear();
});

describe('storeReducers injection', () => {
  it('exposes the aboutContent slice under its plan key', () => {
    expect(storeReducers).toHaveProperty('aboutContent');
  });
});

describe('initial state and server hydration (E2 §4.6)', () => {
  it('starts null — no seed fallback and no localStorage hydration', () => {
    localStorage.setItem('resume.about.content', JSON.stringify({ v: 1, content: CHANGED }));
    const store = makeStore();
    expect(store.getState().aboutContent).toBeNull();
    expect(selectAboutContent(store.getState())).toBeNull();
  });

  it('setDocument replaces the document and accepts null', () => {
    const store = makeStore();
    store.dispatch(setDocument(CHANGED));
    expect(selectAboutContent(store.getState())).toEqual(CHANGED);
    store.dispatch(setDocument(null));
    expect(selectAboutContent(store.getState())).toBeNull();
  });

  it('adapts a getPublicAbout fulfilled DTO without updatedAt', () => {
    const store = makeStore();
    store.dispatch(
      fulfilledAction({ ...DTO, updatedAt: '2026-10-28T10:00:00.000Z' } as PublicAboutDto)
    );

    const content = selectAboutContent(store.getState());
    expect(content).toEqual({
      fullName: 'Ada Lovelace',
      descriptions: [{ en: 'Hello', ru: 'Привет' }],
      stats: { aboutStatYears: { en: '6+', ru: '6+' } },
      statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
      ctaLabel: { en: 'Hire', ru: 'Наймите' },
      portrait: '/media/portrait.webp',
      stack: ['react'],
    });
    expect(content).not.toHaveProperty('updatedAt');
  });

  it('maps a getPublicAbout DTO with absent stack to []', () => {
    const store = makeStore();
    const { stack: _stack, ...withoutStack } = DTO;
    void _stack;
    store.dispatch(fulfilledAction(withoutStack));
    expect(selectAboutContent(store.getState())?.stack).toEqual([]);
  });

  it('stores null when getPublicAbout fulfilled carries null', () => {
    const store = makeStore();
    store.dispatch(setDocument(CHANGED));
    store.dispatch(fulfilledAction(null));
    expect(selectAboutContent(store.getState())).toBeNull();
  });

  it('keeps the loaded document when a getPublicAbout query rejects', () => {
    const store = makeStore();
    store.dispatch(setDocument(CHANGED));
    store.dispatch(rejectedAction());
    expect(selectAboutContent(store.getState())).toEqual(CHANGED);
  });

  it('does not seed a rejected unloaded query', () => {
    const store = makeStore();
    store.dispatch(rejectedAction());
    expect(selectAboutContent(store.getState())).toBeNull();
  });
});

describe('removed legacy surface', () => {
  it('ignores legacy client-side CRUD/reset action types', () => {
    const store = makeStore();
    store.dispatch({ type: 'aboutContent/updateAboutContent', payload: CHANGED });
    store.dispatch({ type: 'aboutContent/resetToDefaults' });
    store.dispatch({ type: 'aboutContent/updateAboutPortrait', payload: CHANGED });
    expect(selectAboutContent(store.getState())).toBeNull();
  });

  it('does not expose the removed CRUD/reset actions', () => {
    const exported = sliceModule as unknown as Record<string, unknown>;
    for (const name of ['updateAboutContent', 'resetToDefaults', 'updateAboutPortrait']) {
      expect(exported).not.toHaveProperty(name);
    }
  });

  it('replaces the whole document on setDocument (full replace, no merge)', () => {
    const store = makeStore();
    store.dispatch(setDocument(CHANGED));
    store.dispatch(
      setDocument({
        fullName: 'Next Name',
        descriptions: [],
        stats: {},
        ctaLabel: null,
      })
    );
    expect(selectAboutContent(store.getState())).toEqual({
      fullName: 'Next Name',
      descriptions: [],
      stats: {},
      ctaLabel: null,
    });
  });
});

describe('aboutContentReducer', () => {
  it('initializes to null', () => {
    expect(aboutContentReducer(undefined, { type: '@@INIT' })).toBeNull();
  });

  it('replaces state with the payload document', () => {
    const doc: AboutContent = JSON.parse(JSON.stringify(CHANGED));
    const state = aboutContentReducer(undefined, setDocument(doc));
    expect(state).toEqual(CHANGED);
    expect(state?.fullName).toBe('Другое Имя');
  });
});
