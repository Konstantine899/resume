// Slice/selector tests (E2 §4.4: server-backed read model — getJobs query
// fulfilled action builds the read model, `setAll` replaces it, no storage
// hydration and no UI-driven CRUD reducers).

import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it } from 'vitest';

import type { PublicJobDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { setAll } from './jobsSlice';
import { selectAllJobs, selectSortedJobs } from '../selectors/selectors';
import type { Job } from '@/entities/Job';

const DTO: PublicJobDto = {
  id: 'j1',
  company: 'Acme Corp',
  position: { en: 'Backend Developer', ru: 'Бэкенд-разработчик' },
  period: '2022 — Present',
  startDate: '2022-03-01T00:00:00.000Z',
  endDate: null,
  description: { en: ['Built APIs'], ru: ['Собрал API'] },
  technologies: ['Node.js'],
  location: 'Berlin, Germany',
  current: true,
  employmentType: 'full-time',
  level: 'senior',
  companyUrl: '  https://acme.example  ',
  featured: true,
};

const makeJob = (patch: Partial<Job>): Job => ({
  id: 'job',
  company: 'Acme',
  position: { en: 'Developer', ru: 'Разработчик' },
  period: '2020 — 2022',
  startDate: new Date(2020, 4, 1),
  endDate: new Date(2022, 4, 1),
  description: { en: ['Did things'], ru: ['Делал вещи'] },
  technologies: ['React'],
  location: 'Remote',
  current: false,
  employmentType: 'full-time',
  level: 'middle',
  companyUrl: null,
  featured: false,
  ...patch,
});

const makeStore = () => configureStore({ reducer: storeReducers });

const seedJobsAction = (jobs: PublicJobDto[]) => ({
  type: 'api/executeQuery/fulfilled',
  payload: jobs,
  meta: {
    arg: {
      endpointName: 'getJobs',
      originalArgs: undefined,
      queryCacheKey: 'getJobs(undefined)',
      type: 'query',
    },
    requestId: 'jobs-slice-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: Date.now(),
  },
});

beforeEach(() => {
  localStorage.clear();
});

describe('storeReducers injection', () => {
  it('exposes the jobs slice under its plan key', () => {
    expect(storeReducers).toHaveProperty('adminJobs');
  });
});

describe('server-backed read model (E2 §4.4)', () => {
  it('starts empty without respecting a stale resume.jobs localStorage value', () => {
    localStorage.setItem('resume.jobs', JSON.stringify({ v: 1, data: [] }));
    const store = makeStore();
    expect(selectAllJobs(store.getState())).toEqual([]);

    localStorage.setItem('resume.jobs', '{broken');
    const secondStore = makeStore();
    expect(selectAllJobs(secondStore.getState())).toEqual([]);
  });

  it('getJobs fulfilled adapts DTOs (ISO dates → Date, companyUrl normalized)', () => {
    const store = makeStore();
    store.dispatch(seedJobsAction([DTO]));

    const [job] = selectAllJobs(store.getState());
    expect(job).toMatchObject({
      id: 'j1',
      company: 'Acme Corp',
      position: { en: 'Backend Developer', ru: 'Бэкенд-разработчик' },
      period: '2022 — Present',
      location: 'Berlin, Germany',
      current: true,
      employmentType: 'full-time',
      level: 'senior',
      companyUrl: 'https://acme.example',
      featured: true,
    });
    expect(job?.startDate).toBeInstanceOf(Date);
    expect(job?.startDate.toISOString()).toBe('2022-03-01T00:00:00.000Z');
    expect(job?.endDate).toBeNull();
  });

  it('setAll replaces the read model and accepts an empty list', () => {
    const store = makeStore();
    const records = [makeJob({ id: 'a' }), makeJob({ id: 'b' })];
    store.dispatch(setAll(records));
    expect(selectAllJobs(store.getState())).toEqual(records);

    store.dispatch(setAll([]));
    expect(selectAllJobs(store.getState())).toEqual([]);
  });

  it('getJobs fulfilled with [] clears the read model', () => {
    const store = makeStore();
    store.dispatch(seedJobsAction([DTO]));
    store.dispatch(seedJobsAction([]));
    expect(selectAllJobs(store.getState())).toEqual([]);
  });

  it('a rejected getJobs refetch preserves the previously loaded jobs', () => {
    const store = makeStore();
    store.dispatch(seedJobsAction([DTO]));
    const before = selectAllJobs(store.getState());

    store.dispatch({
      type: 'api/executeQuery/rejected',
      error: { message: 'network error' },
      meta: {
        arg: {
          endpointName: 'getJobs',
          originalArgs: undefined,
          queryCacheKey: 'getJobs(undefined)',
          type: 'query',
        },
        requestId: 'jobs-slice-rejected',
        requestStatus: 'rejected',
        rejectedWithValue: false,
        requestState: 'complete',
        aborted: false,
        condition: false,
      },
    });

    expect(selectAllJobs(store.getState())).toBe(before);
    expect(selectAllJobs(store.getState())).toHaveLength(1);
  });
});

describe('selectors', () => {
  it('selectAllJobs reads the adminJobs key of the root state', () => {
    const store = makeStore();
    expect(selectAllJobs(store.getState())).toBe(store.getState().adminJobs);
  });

  it('selectSortedJobs orders newest first (startDate desc) and handles endDate null', () => {
    const store = makeStore();
    const older = makeJob({ id: 'older', startDate: new Date(2018, 4, 1) });
    const middle = makeJob({ id: 'middle', startDate: new Date(2020, 4, 1) });
    const newer = makeJob({
      id: 'newer',
      startDate: new Date(2024, 4, 1),
      endDate: null,
      current: true,
    });
    store.dispatch(setAll([middle, older, newer]));

    const sorted = selectSortedJobs(store.getState());

    expect(sorted.map((job) => job.id)).toEqual(['newer', 'middle', 'older']);
    expect(sorted[0]?.endDate).toBeNull();
  });

  it('selectSortedJobs returns a stable reference for an unchanged state', () => {
    const store = makeStore();
    store.dispatch(setAll([makeJob({ id: 'a' })]));
    const state = store.getState();

    expect(selectSortedJobs(state)).toBe(selectSortedJobs(state));
  });
});
