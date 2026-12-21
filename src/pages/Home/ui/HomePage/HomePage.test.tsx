/* eslint-disable no-script-url */
import { configureStore } from '@reduxjs/toolkit';
import type { Middleware } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROJECTS } from '@/entities/Project';
import { About } from '@/features/About';
import { Contact } from '@/features/Contact';
import { createContactSeed } from '@/features/AdminContact';
import { MyWork } from '@/features/MyWork';
import { Skills } from '@/features/Skills';
import { WorkHistory } from '@/features/WorkHistory';
import { apiSlice, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';
import type {
  ContactContentDto,
  PublicAboutDto,
  PublicJobDto,
  PublicProjectDto,
  PublicSkillCategoryDto,
  PublicTechnologyDto,
} from '@/shared/api';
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
  aboutInitiate: vi.fn(() => () => undefined),
  skillsInitiate: vi.fn(() => () => undefined),
  jobsInitiate: vi.fn(() => () => undefined),
  contactInitiate: vi.fn(() => () => undefined),
  aboutQueryState: { status: 'uninitialized' as string | undefined, error: undefined as unknown },
  projectsQueryState: { status: 'uninitialized' as string | undefined },
  jobsQueryState: { status: 'uninitialized' as string | undefined },
  contactQueryState: { status: 'uninitialized' as string | undefined },
  skillsQueryState: { status: 'uninitialized' as string | undefined },
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  const getProjects = actual.apiSlice.endpoints.getProjects;
  const getJobs = actual.apiSlice.endpoints.getJobs;
  const getContactContent = actual.apiSlice.endpoints.getContactContent;
  const getPublicAbout = actual.apiSlice.endpoints.getPublicAbout;
  const getSkills = actual.apiSlice.endpoints.getSkills;
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        getPublicAbout: {
          ...getPublicAbout,
          select: () => () => apiMocks.aboutQueryState,
          initiate: apiMocks.aboutInitiate as unknown as typeof getPublicAbout.initiate,
        },
        getProjects: {
          ...getProjects,
          select: () => () => apiMocks.projectsQueryState,
          initiate: apiMocks.initiate as unknown as typeof getProjects.initiate,
        },
        getJobs: {
          ...getJobs,
          select: () => () => apiMocks.jobsQueryState,
          initiate: apiMocks.jobsInitiate as unknown as typeof getJobs.initiate,
        },
        getContactContent: {
          ...getContactContent,
          select: () => () => apiMocks.contactQueryState,
          initiate: apiMocks.contactInitiate as unknown as typeof getContactContent.initiate,
        },
        getSkills: {
          ...getSkills,
          select: () => () => apiMocks.skillsQueryState,
          initiate: apiMocks.skillsInitiate as unknown as typeof getSkills.initiate,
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

// Seed the adminJobs read model through the same fulfilled action the real
// getJobs query produces (api/executeQuery/fulfilled + endpointName).
const seedJobs = (store: HomeStore, jobs: PublicJobDto[]) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: jobs,
    meta: {
      arg: {
        endpointName: 'getJobs',
        originalArgs: undefined,
        queryCacheKey: 'getJobs(undefined)',
        type: 'query',
      },
      requestId: 'home-page-jobs-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

// Seed the technologies read model through the same fulfilled action the
// real getTechnologies query produces (E2 §4.1).
const seedTechnologies = (store: HomeStore, technologies: PublicTechnologyDto[]) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: technologies,
    meta: {
      arg: {
        endpointName: 'getTechnologies',
        originalArgs: undefined,
        queryCacheKey: 'getTechnologies(undefined)',
        type: 'query',
      },
      requestId: 'home-page-technologies-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

// Seed the adminSkills read model through the same fulfilled action the real
// getSkills query produces (E2 §4.3).
const seedSkills = (store: HomeStore, skills: PublicSkillCategoryDto[]) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: skills,
    meta: {
      arg: {
        endpointName: 'getSkills',
        originalArgs: undefined,
        queryCacheKey: 'getSkills(undefined)',
        type: 'query',
      },
      requestId: 'home-page-skills-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

// Seed the aboutContent read model through the same fulfilled action the
// real getPublicAbout query produces (E2 §4.6).
const seedAbout = (store: HomeStore, about: PublicAboutDto | null) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: about,
    meta: {
      arg: {
        endpointName: 'getPublicAbout',
        originalArgs: undefined,
        queryCacheKey: 'getPublicAbout(undefined)',
        type: 'query',
      },
      requestId: 'home-page-about-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

// Seed the contactContent read model through the same fulfilled action the
// real getContactContent query produces (E2 §4.5).
const seedContact = (store: HomeStore, contact: ContactContentDto | null) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: contact,
    meta: {
      arg: {
        endpointName: 'getContactContent',
        originalArgs: undefined,
        queryCacheKey: 'getContactContent(undefined)',
        type: 'query',
      },
      requestId: 'home-page-contact-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

// HomePage reads the redux store (About/Contact/Projects/Skills/Jobs/
// Technologies) — every render needs a real store with the root reducers.
const renderHome = (
  ui: ReactElement,
  options: {
    projects?: PublicProjectDto[];
    status?: string;
    jobs?: PublicJobDto[];
    jobsStatus?: string;
    technologies?: PublicTechnologyDto[];
    skills?: PublicSkillCategoryDto[];
    skillsStatus?: string;
    about?: PublicAboutDto | null;
    aboutStatus?: string;
    aboutError?: unknown;
    contact?: ContactContentDto | null;
    contactStatus?: string;
  } = {}
) => {
  const store = createHomeStore();
  if (options.projects) seedProjects(store, options.projects);
  if (options.jobs) seedJobs(store, options.jobs);
  if (options.technologies) seedTechnologies(store, options.technologies);
  if (options.skills) seedSkills(store, options.skills);
  if (options.about !== undefined) seedAbout(store, options.about);
  if (options.contact !== undefined) seedContact(store, options.contact);
  apiMocks.projectsQueryState.status = options.status ?? 'uninitialized';
  apiMocks.jobsQueryState.status = options.jobsStatus ?? 'uninitialized';
  apiMocks.contactQueryState.status = options.contactStatus ?? 'uninitialized';
  apiMocks.aboutQueryState.status = options.aboutStatus ?? 'uninitialized';
  apiMocks.aboutQueryState.error = options.aboutError;
  apiMocks.skillsQueryState.status = options.skillsStatus ?? 'uninitialized';
  const result = render(<Provider store={store}>{ui}</Provider>);
  return { ...result, store };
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

// E2 §4.6 (Design C): HomePage reads the server-backed aboutContent slice
// and passes the adapted document (nullable) into About — no localStorage
// hydration, no production seed fallback.

describe('HomePage: About content wiring (E2 §4.6)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  const ABOUT_DTO: PublicAboutDto = {
    fullName: 'WU2 Server Name',
    descriptions: [{ en: 'Server pitch EN', ru: 'WU2_PITCH_RU' }],
    stats: { aboutStatYears: { en: '5+ years', ru: 'WU2_STAT_YEARS_RU' } },
    ctaLabel: { en: 'Hire me', ru: 'WU2_CTA_RU' },
    stack: ['react', 'typescript'],
  };

  it('passes the getPublicAbout content from the store into About', () => {
    vi.mocked(About).mockClear(); // drop calls from earlier tests

    renderHome(<HomePage />, { about: ABOUT_DTO });

    const calls = vi.mocked(About).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content).toEqual({
      fullName: 'WU2 Server Name',
      descriptions: [{ en: 'Server pitch EN', ru: 'WU2_PITCH_RU' }],
      stats: { aboutStatYears: { en: '5+ years', ru: 'WU2_STAT_YEARS_RU' } },
      ctaLabel: { en: 'Hire me', ru: 'WU2_CTA_RU' },
      stack: ['react', 'typescript'],
    });
  });

  it('normalizes an absent stack in the getPublicAbout DTO to []', () => {
    const { stack: _stack, ...withoutStack } = ABOUT_DTO;
    void _stack;
    vi.mocked(About).mockClear();

    renderHome(<HomePage />, { about: withoutStack });

    const calls = vi.mocked(About).mock.calls;
    expect(calls[0]?.[0]?.content?.stack).toEqual([]);
  });

  it('passes null content (no seed) when no getPublicAbout data has arrived', () => {
    localStorage.setItem(
      'resume.about.content',
      JSON.stringify({
        v: 1,
        content: {
          fullName: 'Legacy localStorage Name',
          descriptions: [],
          stats: {},
          ctaLabel: null,
        },
      })
    );
    vi.mocked(About).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(About).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content).toBeNull();
  });

  it('passes null content when getPublicAbout fulfills with null', () => {
    vi.mocked(About).mockClear();

    renderHome(<HomePage />, { about: null });

    const calls = vi.mocked(About).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0]?.[0]?.content).toBeNull();
  });
});

// E2 §6: HomePage maps the getPublicAbout query status into About and logs
// an explicit HomePage-level error when the query is rejected without content
// (in addition to the baseQuery `[api] Request failed` log).
describe('HomePage: About query states and error logging (E2 §6)', () => {
  const ABOUT_DTO: PublicAboutDto = {
    fullName: 'State Server Name',
    descriptions: [{ en: 'State pitch EN', ru: 'STATE_PITCH_RU' }],
    stats: { aboutStatYears: { en: '5+ years', ru: 'STATE_STAT_RU' } },
    ctaLabel: { en: 'Hire me', ru: 'STATE_CTA_RU' },
    stack: ['react'],
  };

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it.each(['uninitialized', 'pending', 'fulfilled', 'rejected'] as const)(
    'maps getPublicAbout status %s into the About status prop',
    (status) => {
      vi.mocked(About).mockClear();

      renderHome(<HomePage />, { aboutStatus: status });

      const calls = vi.mocked(About).mock.calls;
      const props = calls[calls.length - 1]?.[0];
      expect(props?.status).toBe(status);
      expect(typeof props?.onRetry).toBe('function');
    }
  );

  it('retry initiates getPublicAbout with forceRefetch and public subscription options', () => {
    vi.mocked(About).mockClear();
    apiMocks.aboutInitiate.mockClear();

    renderHome(<HomePage />, { aboutStatus: 'rejected' });

    const calls = vi.mocked(About).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    props?.onRetry?.();

    expect(apiMocks.aboutInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
  });

  it('logs once when rejected without content and does not repeat on re-render', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = { status: 500, data: { message: 'boom' } };

    const { rerender, store } = renderHome(<HomePage />, {
      aboutStatus: 'rejected',
      aboutError: error,
    });

    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith('[home] About content failed to load', error);

    rerender(
      <Provider store={store}>
        <HomePage />
      </Provider>
    );

    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it('does not log when rejected but loaded content is retained', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    renderHome(<HomePage />, {
      about: ABOUT_DTO,
      aboutStatus: 'rejected',
      aboutError: { status: 500 },
    });

    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each(['pending', 'fulfilled', 'uninitialized'] as const)(
    'does not log for status %s without content',
    (status) => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      renderHome(<HomePage />, { aboutStatus: status });

      expect(consoleError).not.toHaveBeenCalled();
    }
  );
});

// WU-3 (contract v3, SPEC E-3): HomePage reads the Technology catalog and
// passes it down — the vitrina resolves `name ?? key` from this prop and
// stays store-free (Design C), same shape as every other content field.
describe('HomePage: stack catalog wiring (WU-3)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('passes the Technology catalog from the store into About and MyWork', () => {
    vi.mocked(About).mockClear();
    vi.mocked(MyWork).mockClear();

    renderHome(<HomePage />, {
      technologies: [{ key: 'rust', url: 'https://example.com/rust.svg' }],
    });

    const aboutCalls = vi.mocked(About).mock.calls;
    expect(aboutCalls.length).toBeGreaterThan(0);
    const technologies = aboutCalls[0]?.[0]?.technologies;
    expect(technologies).toHaveLength(1);
    expect(technologies?.[0]?.key).toBe('rust');

    const myWorkCalls = vi.mocked(MyWork).mock.calls;
    expect(myWorkCalls.length).toBeGreaterThan(0);
    expect(myWorkCalls[0]?.[0]?.technologies).toHaveLength(1);
  });
});

// E2 §4.5 (Design C): HomePage reads the server-backed contactContent slice
// and the getContactContent query state and passes content (nullable),
// status and onRetry into Contact — the vitrina itself stays store-free.
describe('HomePage: Contact content wiring (E2 §4.5)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  const CONTACT_DTO: ContactContentDto = createContactSeed();

  it('passes the getContactContent content, status and onRetry into Contact', () => {
    vi.mocked(Contact).mockClear();

    renderHome(<HomePage />, { contact: CONTACT_DTO, contactStatus: 'fulfilled' });

    const calls = vi.mocked(Contact).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content?.email).toBe(CONTACT_DTO.email);
    expect(props?.status).toBe('fulfilled');
    expect(typeof props?.onRetry).toBe('function');
  });

  it('passes null content (no seed) when the query is uninitialized', () => {
    vi.mocked(Contact).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(Contact).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content).toBeNull();
    expect(props?.status).toBe('uninitialized');
  });

  it('passes null content (no seed) when the query is rejected without data', () => {
    vi.mocked(Contact).mockClear();

    renderHome(<HomePage />, { contactStatus: 'rejected' });

    const calls = vi.mocked(Contact).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content).toBeNull();
    expect(props?.status).toBe('rejected');
  });

  it('retains loaded content when a background refetch is rejected', () => {
    vi.mocked(Contact).mockClear();

    renderHome(<HomePage />, { contact: CONTACT_DTO, contactStatus: 'rejected' });

    const calls = vi.mocked(Contact).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content?.email).toBe(CONTACT_DTO.email);
    expect(props?.status).toBe('rejected');
  });

  it.each(['uninitialized', 'pending', 'fulfilled', 'rejected'] as const)(
    'maps getContactContent status %s into the Contact status prop',
    (status) => {
      vi.mocked(Contact).mockClear();

      renderHome(<HomePage />, { contactStatus: status });

      const calls = vi.mocked(Contact).mock.calls;
      const props = calls[calls.length - 1]?.[0];
      expect(props?.status).toBe(status);
    }
  );

  it('retry initiates getContactContent with forceRefetch and public subscription options', () => {
    vi.mocked(Contact).mockClear();
    apiMocks.contactInitiate.mockClear();

    renderHome(<HomePage />, { contactStatus: 'rejected' });

    const calls = vi.mocked(Contact).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    props?.onRetry?.();

    expect(apiMocks.contactInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
  });

  it('filters unsafe social links from the DTO before passing content to Contact', () => {
    vi.mocked(Contact).mockClear();

    renderHome(<HomePage />, {
      contact: {
        ...CONTACT_DTO,
        socialLinks: {
          github: CONTACT_DTO.socialLinks['github'] ?? {
            name: 'GitHub',
            href: 'https://github.com/x',
          },
          xss: { name: 'XSS', href: 'javascript:alert(1)' },
        },
      },
      contactStatus: 'fulfilled',
    });

    const calls = vi.mocked(Contact).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content?.socialLinks['github']).toBeDefined();
    expect(props?.content?.socialLinks['xss']).toBeUndefined();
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

// Skills CRUD (E2 §4.3): Design C — pages/Home reads the server-backed
// adminSkills slice and hands it to the vitrina as `content`; the vitrina
// itself keeps no react-redux import (R-5 hook-free guard). The seed fallback
// lives ONLY inside `Skills` when `content` is omitted — never in HomePage.
describe('HomePage: Skills content wiring (E2 §4.3)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  const SKILL_DTOS: PublicSkillCategoryDto[] = [
    {
      category: 'frontend',
      categoryName: 'Server Frontend',
      technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
    },
  ];

  it('passes the getSkills DTOs from the store into Skills', () => {
    vi.mocked(Skills).mockClear();

    renderHome(<HomePage />, { skills: SKILL_DTOS });

    const calls = vi.mocked(Skills).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content?.[0]?.categoryName).toBe('Server Frontend');
    expect(props?.content?.[0]?.technologies?.[0]).toEqual({
      name: 'React',
      iconSvg: 'https://cdn.example/react.svg',
    });
  });

  it('passes an empty collection through as [] (empty state, NOT seed)', () => {
    vi.mocked(Skills).mockClear();

    renderHome(<HomePage />, { skills: [] });

    const calls = vi.mocked(Skills).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content).toEqual([]);
  });

  it('passes [] when no getSkills data has arrived (no seed fallback)', () => {
    vi.mocked(Skills).mockClear();

    renderHome(<HomePage />);

    const calls = vi.mocked(Skills).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content).toEqual([]);
  });

  it('passes [] when getSkills is rejected (no seed fallback)', () => {
    vi.mocked(Skills).mockClear();

    renderHome(<HomePage />, { skillsStatus: 'rejected' });

    const calls = vi.mocked(Skills).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content).toEqual([]);
    expect(props?.status).toBe('rejected');
  });
});

// E2 §6: HomePage maps the getSkills query status into the Skills status prop
// and wires retry (skeleton/error/empty states live in the vitrina).
describe('HomePage: Skills query states (E2 §6)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each(['uninitialized', 'pending', 'fulfilled', 'rejected'] as const)(
    'maps getSkills status %s into the Skills status prop',
    (status) => {
      vi.mocked(Skills).mockClear();

      renderHome(<HomePage />, { skillsStatus: status });

      const calls = vi.mocked(Skills).mock.calls;
      const props = calls[calls.length - 1]?.[0];
      expect(props?.status).toBe(status);
      expect(typeof props?.onRetry).toBe('function');
    }
  );

  it('retry initiates getSkills with forceRefetch and public subscription options', () => {
    vi.mocked(Skills).mockClear();
    apiMocks.skillsInitiate.mockClear();

    renderHome(<HomePage />, { skillsStatus: 'rejected' });

    const calls = vi.mocked(Skills).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    props?.onRetry?.();

    expect(apiMocks.skillsInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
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

// E2 §4.4 (Design C): HomePage is the only useSelector owner — getJobs query
// DTOs land in the WorkHistory `content` prop via the entity seed/read model
// selector sorted date-desc, and query status maps into WorkHistory `status`.
const makeJobDto = (id: string, company: string, startDate: string): PublicJobDto => ({
  id,
  company,
  position: { en: 'Developer', ru: 'Разработчик' },
  period: '2020 — Present',
  startDate,
  endDate: null,
  description: { en: ['Built things'], ru: ['Строил вещи'] },
  technologies: ['React'],
  location: 'Remote',
  current: true,
  employmentType: 'full-time',
  level: 'middle',
  companyUrl: 'https://acme.example',
  featured: false,
});

const JOB_DTOS: PublicJobDto[] = [
  makeJobDto('older', 'Old Co', '2018-05-01T00:00:00.000Z'),
  makeJobDto('newer', 'New Co', '2024-05-01T00:00:00.000Z'),
  makeJobDto('middle', 'Mid Co', '2020-05-01T00:00:00.000Z'),
];

describe('HomePage: WorkHistory getJobs wiring (E2 §4.4)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('passes the getJobs jobs sorted date-desc from the store into WorkHistory', () => {
    vi.mocked(WorkHistory).mockClear();

    renderHome(<HomePage />, { jobs: JOB_DTOS, jobsStatus: 'fulfilled' });

    const calls = vi.mocked(WorkHistory).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content?.map((job) => job.id)).toEqual(['newer', 'middle', 'older']);
    expect(props?.status).toBe('fulfilled');
    expect(typeof props?.onRetry).toBe('function');
  });

  it.each(['uninitialized', 'pending', 'fulfilled', 'rejected'] as const)(
    'maps getJobs status %s into the WorkHistory status prop',
    (status) => {
      vi.mocked(WorkHistory).mockClear();

      renderHome(<HomePage />, { jobsStatus: status });

      const calls = vi.mocked(WorkHistory).mock.calls;
      const props = calls[calls.length - 1]?.[0];
      expect(props?.status).toBe(status);
      expect(typeof props?.onRetry).toBe('function');
    }
  );

  it('retry initiates getJobs with forceRefetch and public subscription options', () => {
    vi.mocked(WorkHistory).mockClear();
    apiMocks.jobsInitiate.mockClear();

    renderHome(<HomePage />, { jobsStatus: 'rejected' });

    const calls = vi.mocked(WorkHistory).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    props?.onRetry?.();

    expect(apiMocks.jobsInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
  });

  it('passes an empty collection through as [] (empty state, NOT seed)', () => {
    vi.mocked(WorkHistory).mockClear();

    renderHome(<HomePage />, { jobs: [], jobsStatus: 'fulfilled' });

    const calls = vi.mocked(WorkHistory).mock.calls;
    const props = calls[calls.length - 1]?.[0];
    expect(props?.content).toEqual([]);
  });
});
