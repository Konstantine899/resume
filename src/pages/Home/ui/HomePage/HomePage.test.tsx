import { configureStore } from '@reduxjs/toolkit';
import type { Middleware } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKILLS_DATA } from '@/entities/Skill';
import { persistTechnologies, TECHNOLOGIES_STORAGE_KEY } from '@/entities/Technology';
import { PROJECTS } from '@/entities/Project';
import { About } from '@/features/About';
import { Contact } from '@/features/Contact';
import { createAboutSeed, persistAboutContent, removeAboutContent } from '@/features/AdminAbout';
import {
  createContactSeed,
  persistContactContent,
  removeContactContent,
} from '@/features/AdminContact';
import { createJobsSeed, persistJobs } from '@/features/AdminJobs';
import { persistSkills, removeSkills } from '@/features/AdminSkills';
import { MyWork } from '@/features/MyWork';
import { Skills } from '@/features/Skills';
import { WorkHistory } from '@/features/WorkHistory';
import { apiSlice, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';
import type { PublicProjectDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { HomePage } from './HomePage';
import styles from './HomePage.module.scss';

// Heavy composed features/widgets are out of scope for this integration test —
// we exercise the HomePage skip link only. About/Contact are captured as
// spies so the WU-2 wiring tests can assert the content props they receive
// from the store. MyWork is a spy too (WU-3 wiring test below), Skills the
// same for WU-4.
vi.mock('@/features/About', () => ({ About: vi.fn(() => null) }));
vi.mock('@/features/Contact', () => ({ Contact: vi.fn(() => null) }));
vi.mock('@/features/MyWork', () => ({ MyWork: vi.fn(() => null) }));
vi.mock('@/features/Skills', () => ({ Skills: vi.fn(() => null) }));
vi.mock('@/features/WorkHistory', () => ({ WorkHistory: vi.fn(() => null) }));
// The Nav right-side switches (T4) are provider-dependent slices out of this
// skip-link test's scope — same null-mock style as the features above.
vi.mock('@/features/LanguageSwitch', () => ({ LanguageSwitch: () => null }));
vi.mock('@/features/ThemeSwitch', () => ({ ThemeSwitch: () => null }));

// Partial mock of the API slice: keep the real reducer/middleware for the
// store, but control the getProjects query status (read by HomePage) and
// capture the retry initiation without a network request.
const apiMocks = vi.hoisted(() => ({
  // Return a thunk so HomePage's `dispatch(initiate(...))` is a no-op
  // without touching the network.
  initiate: vi.fn(() => () => undefined),
  projectsQueryState: { status: 'uninitialized' as string | undefined },
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  const getProjects = actual.apiSlice.endpoints.getProjects;
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        getProjects: {
          ...getProjects,
          select: () => () => apiMocks.projectsQueryState,
          initiate: apiMocks.initiate as unknown as typeof getProjects.initiate,
        },
      },
    },
  };
});

const createHomeStore = () =>
  configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: {
          ignoredPaths: [/^adminJobs\.\d+\.(startDate|endDate)$/],
          ignoredActionPaths: [
            'meta.arg',
            'meta.baseQueryMeta',
            'payload.startDate',
            'payload.endDate',
          ],
        },
      }).concat(apiSlice.middleware as Middleware),
  });

type HomeStore = ReturnType<typeof createHomeStore>;

// Seed the myWork read model through the same fulfilled action the real
// getProjects query produces (api/executeQuery/fulfilled + endpointName).
const seedProjects = (store: HomeStore, projects: PublicProjectDto[]) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: projects,
    meta: {
      arg: {
        endpointName: 'getProjects',
        originalArgs: undefined,
        queryCacheKey: 'getProjects(undefined)',
        type: 'query',
      },
      requestId: 'home-page-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

// HomePage reads the redux store (About/Contact/Projects/Skills/Jobs/
// Technologies) — every render needs a real store with the root reducers.
const renderHome = (
  ui: ReactElement,
  options: { projects?: PublicProjectDto[]; status?: string } = {}
) => {
  const store = createHomeStore();
  if (options.projects) seedProjects(store, options.projects);
  apiMocks.projectsQueryState.status = options.status ?? 'uninitialized';
  return render(<Provider store={store}>{ui}</Provider>);
};

describe('HomePage: skip-link integration (R3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a skip link with href="#main-content"', () => {
    renderHome(<HomePage />);

    const skip = screen.getByRole('link', { name: /skip to main content/i });
    expect(skip).toHaveAttribute('href', '#main-content');
  });

  it('is keyboard-focusable', () => {
    renderHome(<HomePage />);

    const skip = screen.getByRole('link', { name: /skip to main content/i });
    skip.focus();
    expect(document.activeElement).toBe(skip);
  });

  it('carries the hidden-until-focus off-screen class (R3/fix 6)', () => {
    renderHome(<HomePage />);

    const skip = screen.getByRole('link', { name: /skip to main content/i });
    // jsdom does not apply the SCSS module; the class carries `left:-9999px`
    // until `:focus` — guards against the cascade being dropped on migration.
    expect(skip.className).toContain(styles.skipToMain);
  });
});

// WU-2 (plan About CRUD §10): HomePage reads the AboutContent slice and
// passes it down — the vitrina itself stays store-free (Design C).
describe('HomePage: About content wiring (WU-2)', () => {
  afterEach(() => {
    removeAboutContent();
    vi.clearAllMocks();
  });

  it('passes the persisted About content from the store into About', () => {
    const seeded = createAboutSeed();
    seeded.fullName = 'WU2 Store Name';
    persistAboutContent(seeded);
    vi.mocked(About).mockClear(); // drop calls from the skip-link tests above

    renderHome(<HomePage />);

    const calls = vi.mocked(About).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content?.fullName).toBe('WU2 Store Name');
  });

  it('falls back to the seed when localStorage is empty', () => {
    vi.mocked(About).mockClear(); // drop calls from the skip-link tests above

    renderHome(<HomePage />);

    const calls = vi.mocked(About).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content?.fullName).toBe(createAboutSeed().fullName);
  });
});

// WU-3 (contract v3, SPEC E-3): HomePage reads the Technology catalog and
// passes it down — the vitrina resolves `name ?? key` from this prop and
// stays store-free (Design C), same shape as every other content field.
describe('HomePage: stack catalog wiring (WU-3)', () => {
  afterEach(() => {
    localStorage.removeItem(TECHNOLOGIES_STORAGE_KEY);
    vi.clearAllMocks();
  });

  it('passes the persisted Technology catalog from the store into About', () => {
    persistTechnologies([{ key: 'rust', url: 'https://example.com/rust.svg' }]);
    vi.mocked(About).mockClear(); // drop calls from the tests above

    renderHome(<HomePage />);

    const calls = vi.mocked(About).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const technologies = calls[0]?.[0]?.technologies;
    expect(technologies).toHaveLength(1);
    expect(technologies?.[0]?.key).toBe('rust');
  });
});

// Contact CRUD stage-1 (plan_contact_crud §10 WU-4): the same wiring for
// the Contact vitrina — store → prop, the vitrina itself stays store-free.
describe('HomePage: Contact content wiring (WU-4)', () => {
  afterEach(() => {
    removeContactContent();
    vi.clearAllMocks();
  });

  it('passes the persisted Contact content from the store into Contact', () => {
    const seeded = createContactSeed();
    seeded.email = 'wired@example.com';
    persistContactContent(seeded);
    vi.mocked(Contact).mockClear(); // drop calls from the tests above

    renderHome(<HomePage />);

    const calls = vi.mocked(Contact).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content?.email).toBe('wired@example.com');
  });

  it('falls back to the seed when localStorage is empty', () => {
    vi.mocked(Contact).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(Contact).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content?.email).toBe(createContactSeed().email);
  });
});

// MyWork pagination (spec src/features/MyWork, 2026-10-08): Design C —
// pages/Home is the only layer that reads the myWork slice, the vitrina
// receives ALL projects as a prop and stays store-free.
describe('HomePage: MyWork content wiring (WU-3)', () => {
  afterEach(() => {
    apiMocks.initiate.mockClear();
    vi.clearAllMocks();
  });

  it('passes ALL projects from the store into MyWork (not just featured)', () => {
    vi.mocked(MyWork).mockClear();

    renderHome(<HomePage />, { projects: PROJECTS, status: 'fulfilled' });

    const calls = vi.mocked(MyWork).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const content = calls[0]?.[0]?.content;
    expect(content).toHaveLength(PROJECTS.length);
    expect(content?.map((project) => project.title)).toEqual(
      PROJECTS.map((project) => project.title)
    );
  });

  it('passes content, status and onRetry into MyWork', () => {
    vi.mocked(MyWork).mockClear();

    renderHome(<HomePage />, { projects: PROJECTS, status: 'rejected' });

    const props = vi.mocked(MyWork).mock.calls[0]?.[0];
    expect(props?.content).toHaveLength(PROJECTS.length);
    expect(props?.status).toBe('rejected');
    expect(typeof props?.onRetry).toBe('function');
  });

  it('maps the getProjects query status into the MyWork status prop', () => {
    vi.mocked(MyWork).mockClear();
    renderHome(<HomePage />, { status: 'pending' });
    expect(vi.mocked(MyWork).mock.calls[0]?.[0]?.status).toBe('pending');

    vi.mocked(MyWork).mockClear();
    renderHome(<HomePage />, { status: 'uninitialized' });
    expect(vi.mocked(MyWork).mock.calls[0]?.[0]?.status).toBe('uninitialized');
  });

  it('retry initiates getProjects with forceRefetch and public subscription options', () => {
    vi.mocked(MyWork).mockClear();
    apiMocks.initiate.mockClear();

    renderHome(<HomePage />, { projects: [], status: 'rejected' });

    const props = vi.mocked(MyWork).mock.calls[0]?.[0];
    props?.onRetry?.();

    expect(apiMocks.initiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
  });
});

// Skills CRUD WU-4 (plan_skills_crud §12 WU-4): Design C — pages/Home reads
// the adminSkills slice and hands it to the vitrina as `content`; the vitrina
// itself keeps no react-redux import (R-5 hook-free guard).
describe('HomePage: Skills content wiring (WU-4)', () => {
  afterEach(() => {
    removeSkills();
    vi.clearAllMocks();
  });

  it('passes the persisted Skills data from the store into Skills', () => {
    persistSkills([
      {
        category: 'frontend',
        categoryName: 'WU4 Frontend',
        technologies: [{ name: 'React', iconSvg: '/icons/react.svg' }],
      },
    ]);
    vi.mocked(Skills).mockClear(); // drop calls from the tests above

    renderHome(<HomePage />);

    const calls = vi.mocked(Skills).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content?.[0]?.categoryName).toBe('WU4 Frontend');
  });

  it('falls back to the seed when localStorage is empty', () => {
    removeSkills();
    vi.mocked(Skills).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(Skills).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const content = calls[0]?.[0]?.content;
    expect(content?.length).toBeGreaterThan(0);
    expect(content?.[0]?.categoryName).toBe(SKILLS_DATA[0]?.categoryName);
  });
});

// WU-1 (plan_workhistory_crud §8): recruiter-audit order — About → Skills →
// MyWork → WorkHistory → Contact. Assertion via React render (invocation)
// order of the feature spies; mockClear keeps invocationCallOrder history,
// so read the index of the LAST call per spy.
describe('HomePage: recruiter section order (§8)', () => {
  it('renders the five content blocks in the canonical order', () => {
    renderHome(<HomePage />);

    const lastCallOrder = (mock: { mock: { calls: unknown[]; invocationCallOrder: number[] } }) =>
      mock.mock.invocationCallOrder[mock.mock.calls.length - 1] as number;

    const order = [
      lastCallOrder(vi.mocked(About)),
      lastCallOrder(vi.mocked(Skills)),
      lastCallOrder(vi.mocked(MyWork)),
      lastCallOrder(vi.mocked(WorkHistory)),
      lastCallOrder(vi.mocked(Contact)),
    ];

    // strictly increasing → rendered in JSX order
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(5);
  });
});

// WorkHistory CRUD WU-4 (plan §12, store-aware cases): HomePage is the only
// useSelector owner — the store value must land in the WorkHistory `content`
// prop untouched ([] stays [], corrupt storage hydrates to the seed).
describe('HomePage: WorkHistory store read-path (WU-4)', () => {
  it('passes the persisted jobs from the store into WorkHistory', () => {
    // Two seed records are enough to prove wiring + selector sorting.
    persistJobs(createJobsSeed().slice(0, 2));
    vi.mocked(WorkHistory).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(WorkHistory).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const content = calls[calls.length - 1]?.[0]?.content;
    expect(content?.map((job) => job.id)).toEqual(['1', '2']);
  });

  it('passes an empty collection through as [] (empty state, NOT seed)', () => {
    persistJobs([]);
    vi.mocked(WorkHistory).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(WorkHistory).mock.calls;
    const content = calls[calls.length - 1]?.[0]?.content;
    expect(content).toEqual([]);
  });

  it('hydrates the seed when the envelope is corrupt', () => {
    localStorage.setItem('resume.jobs', '{broken');
    vi.mocked(WorkHistory).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(WorkHistory).mock.calls;
    const content = calls[calls.length - 1]?.[0]?.content;
    expect(content?.map((job) => job.id)).toEqual(['1', '2', '3']);
  });
});
