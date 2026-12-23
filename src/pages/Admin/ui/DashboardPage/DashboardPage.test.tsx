// ============================================
// DashboardPage — derived metrics + query states
// ============================================

import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';
import type { PublicProjectDto, PublicSkillCategoryDto } from '@/shared/api';
import { renderAdminPage } from '@/shared/tests';
import { storeReducers } from '@/storeReducers';
import { NAV_ITEMS } from '@/widgets/Nav';
import { DashboardPage } from './DashboardPage';

const apiMocks = vi.hoisted(() => ({
  projectsInitiate: vi.fn(() => () => undefined),
  skillsInitiate: vi.fn(() => () => undefined),
  projectsQueryState: {
    status: 'uninitialized' as string | undefined,
    data: undefined as unknown,
  },
  skillsQueryState: {
    status: 'uninitialized' as string | undefined,
    data: undefined as unknown,
  },
}));

// Partial mock of the API slice: keep the real reducer for the store, but
// control the getProjects/getSkills query states read by DashboardPage and
// capture retry initiation without a network request.
vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  const getProjects = actual.apiSlice.endpoints.getProjects;
  const getSkills = actual.apiSlice.endpoints.getSkills;
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        getProjects: {
          ...getProjects,
          select: () => () => apiMocks.projectsQueryState,
          initiate: apiMocks.projectsInitiate as unknown as typeof getProjects.initiate,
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

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    t: (key: string) => key,
    isTransitioning: false,
  }),
}));

const PROJECT_DTO = (id: string, featured: boolean): PublicProjectDto => ({
  id,
  title: `Project ${id}`,
  description: { en: 'EN', ru: 'RU' },
  techIcons: [],
  link: null,
  image: '',
  featured,
});

const SKILLS_DTO: PublicSkillCategoryDto[] = [
  {
    category: 'frontend',
    categoryName: 'Frontend',
    technologies: [
      { name: 'React', iconSvg: '' },
      { name: 'TypeScript', iconSvg: '' },
    ],
  },
  {
    category: 'backend',
    categoryName: 'Backend',
    technologies: [{ name: 'Node.js', iconSvg: '' }],
  },
];

const createDashboardStore = () => configureStore({ reducer: storeReducers });
type DashboardStore = ReturnType<typeof createDashboardStore>;

const seedProjects = (store: DashboardStore, projects: PublicProjectDto[]) => {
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
      requestId: 'dashboard-projects-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

const seedSkills = (store: DashboardStore, skills: PublicSkillCategoryDto[]) => {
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
      requestId: 'dashboard-skills-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

interface RenderOptions {
  projectsStatus?: string;
  projectsData?: unknown;
  skillsStatus?: string;
  skillsData?: unknown;
  projects?: PublicProjectDto[];
  skills?: PublicSkillCategoryDto[];
}

const renderDashboard = (options: RenderOptions = {}) => {
  const store = createDashboardStore();
  if (options.projects) seedProjects(store, options.projects);
  if (options.skills) seedSkills(store, options.skills);
  apiMocks.projectsQueryState.status = options.projectsStatus ?? 'uninitialized';
  apiMocks.projectsQueryState.data = options.projectsData;
  apiMocks.skillsQueryState.status = options.skillsStatus ?? 'uninitialized';
  apiMocks.skillsQueryState.data = options.skillsData;
  renderAdminPage(<DashboardPage />, { store });
  return store;
};

const metricValue = (labelKey: string): string | null | undefined =>
  screen.getByText(labelKey).parentElement?.querySelectorAll('p')[1]?.textContent;

beforeEach(() => {
  vi.clearAllMocks();
  apiMocks.projectsQueryState.status = 'uninitialized';
  apiMocks.projectsQueryState.data = undefined;
  apiMocks.skillsQueryState.status = 'uninitialized';
  apiMocks.skillsQueryState.data = undefined;
});

describe('DashboardPage', () => {
  it.each(['uninitialized', 'pending'] as const)(
    'shows a localized loading state when queries are %s without data',
    (status) => {
      renderDashboard({ projectsStatus: status, skillsStatus: status });

      expect(
        screen.getByRole('heading', { level: 1, name: 'adminNavDashboard' })
      ).toBeInTheDocument();
      expect(screen.getByTestId('admin-dashboard-loading')).toHaveTextContent(
        'adminDashboardLoading'
      );
      expect(screen.queryByText('adminMetricProjects')).not.toBeInTheDocument();
      expect(screen.queryByTestId('admin-dashboard-error')).not.toBeInTheDocument();
    }
  );

  it('derives project, technology and section counts from the loaded read models', () => {
    renderDashboard({
      projectsStatus: 'fulfilled',
      skillsStatus: 'fulfilled',
      projects: [PROJECT_DTO('1', true), PROJECT_DTO('2', false)],
      skills: SKILLS_DTO,
    });

    expect(metricValue('adminMetricProjects')).toBe('2');
    expect(metricValue('adminMetricSkills')).toBe('3');
    expect(metricValue('adminMetricSections')).toBe(String(NAV_ITEMS.length));
    expect(screen.queryByTestId('admin-dashboard-loading')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-dashboard-error')).not.toBeInTheDocument();
  });

  it('shows zero cards for fulfilled empty lists while sections still shows its count', () => {
    renderDashboard({ projectsStatus: 'fulfilled', skillsStatus: 'fulfilled' });

    expect(metricValue('adminMetricProjects')).toBe('0');
    expect(metricValue('adminMetricSkills')).toBe('0');
    expect(metricValue('adminMetricSections')).toBe(String(NAV_ITEMS.length));
    expect(screen.queryByTestId('admin-dashboard-error')).not.toBeInTheDocument();
  });

  it('shows the localized error and retry action when rejected without cached data', () => {
    renderDashboard({ projectsStatus: 'rejected', skillsStatus: 'rejected' });

    expect(screen.getByTestId('admin-dashboard-error')).toHaveTextContent(
      'adminDashboardLoadError'
    );
    expect(screen.getByRole('button', { name: 'adminDashboardRetry' })).toBeInTheDocument();
    expect(screen.queryByTestId('admin-dashboard-loading')).not.toBeInTheDocument();
    expect(screen.queryByText('adminMetricProjects')).not.toBeInTheDocument();
  });

  it('retry re-initiates getProjects and getSkills with forceRefetch and public options', () => {
    renderDashboard({ projectsStatus: 'rejected', skillsStatus: 'rejected' });

    fireEvent.click(screen.getByRole('button', { name: 'adminDashboardRetry' }));

    expect(apiMocks.projectsInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
    expect(apiMocks.skillsInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
  });

  it('shows loaded values and an em dash for the failed source in a partial load', () => {
    renderDashboard({
      projectsStatus: 'fulfilled',
      projects: [PROJECT_DTO('1', true), PROJECT_DTO('2', false)],
      skillsStatus: 'rejected',
    });

    expect(metricValue('adminMetricProjects')).toBe('2');
    expect(metricValue('adminMetricSkills')).toBe('—');
    expect(metricValue('adminMetricSections')).toBe(String(NAV_ITEMS.length));
    expect(screen.getByTestId('admin-dashboard-error')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'adminDashboardRetry' })).toBeInTheDocument();
  });

  it('keeps cards with an em dash when one source is loaded and the other is pending', () => {
    renderDashboard({
      projectsStatus: 'pending',
      skillsStatus: 'fulfilled',
      skills: SKILLS_DTO,
    });

    expect(metricValue('adminMetricProjects')).toBe('—');
    expect(metricValue('adminMetricSkills')).toBe('3');
    expect(metricValue('adminMetricSections')).toBe(String(NAV_ITEMS.length));
    expect(screen.queryByTestId('admin-dashboard-loading')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-dashboard-error')).not.toBeInTheDocument();
  });

  it.each(['pending', 'rejected'] as const)(
    'preserves cached counts while a background refetch is %s',
    (status) => {
      renderDashboard({
        projectsStatus: status,
        skillsStatus: status,
        projects: [PROJECT_DTO('1', true), PROJECT_DTO('2', false)],
        skills: SKILLS_DTO,
      });

      expect(metricValue('adminMetricProjects')).toBe('2');
      expect(metricValue('adminMetricSkills')).toBe('3');
      expect(metricValue('adminMetricSections')).toBe(String(NAV_ITEMS.length));
      expect(screen.queryByTestId('admin-dashboard-loading')).not.toBeInTheDocument();
      expect(screen.queryByTestId('admin-dashboard-error')).not.toBeInTheDocument();
    }
  );

  it('preserves cached empty lists when a background refetch is rejected', () => {
    renderDashboard({
      projectsStatus: 'rejected',
      projectsData: [],
      skillsStatus: 'rejected',
      skillsData: [],
    });

    expect(metricValue('adminMetricProjects')).toBe('0');
    expect(metricValue('adminMetricSkills')).toBe('0');
    expect(screen.queryByTestId('admin-dashboard-error')).not.toBeInTheDocument();
  });
});
