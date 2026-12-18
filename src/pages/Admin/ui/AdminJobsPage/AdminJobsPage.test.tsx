// ============================================
// AdminJobsPage — page-level modal criteria (E2 §4.4, admin-jobs-refactor WU-5)
// ============================================
//
// The PAGE owns the form modal (A7 Save closes, A8 ESC close, A12 one open
// dialog at a time); JobsList.test.tsx owns the confirm modal's internals.
// This file wires the REAL storeReducers — the jobs slice is server-backed and
// hydrated ONLY by the `getJobs` query fulfilled action — and mocks the
// create/update/delete mutation endpoints at the shared/api boundary. Each
// mocked mutation replays the tag-invalidation refetch
// (`api/executeQuery/fulfilled`) against the updated DTO list. Harness:
// shared renderAdminPage (src/shared/tests).

import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicJobDto } from '@/shared/api';
import { renderAdminPage } from '@/shared/tests';
import { storeReducers } from '@/storeReducers';
import { AdminJobsPage } from './AdminJobsPage';

const apiMocks = vi.hoisted(() => ({
  createCalls: [] as unknown[],
  updateCalls: [] as Array<{ id: string; body: Record<string, unknown> }>,
  deleteCalls: [] as string[],
  /** Counts the invalidation refetches replayed by the mocked mutations. */
  refetchCount: 0,
  /** Latest server-side job DTOs (the read model's refetch payload). */
  dtos: [] as Array<Record<string, unknown> & { id: string }>,
  addToast: vi.fn(),
}));

// Partial mock of the API slice: keep the real endpoints/selectors for query
// status reads, but spy the three job mutations. Each mutation replays the
// tag-invalidation refetch (`api/executeQuery/fulfilled`) against the updated
// DTO list — the same action the real query produces.
vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();

  const ok = (value: unknown) => {
    const promise = Promise.resolve(value);
    return Object.assign(promise, { unwrap: () => promise });
  };

  const refetchAction = () => ({
    type: 'api/executeQuery/fulfilled',
    payload: apiMocks.dtos,
    meta: {
      arg: {
        endpointName: 'getJobs',
        originalArgs: undefined,
        queryCacheKey: 'getJobs(undefined)',
        type: 'query',
      },
      requestId: `admin-jobs-refetch-${apiMocks.refetchCount}`,
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });

  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        createJob: {
          ...actual.apiSlice.endpoints.createJob,
          initiate: ((arg: Record<string, unknown>) => {
            apiMocks.createCalls.push(arg);
            return (dispatch: (action: unknown) => unknown) => {
              const id = `created-${apiMocks.dtos.length + 1}`;
              apiMocks.dtos = [...apiMocks.dtos, { ...arg, id }];
              apiMocks.refetchCount += 1;
              dispatch(refetchAction());
              return ok({});
            };
          }) as unknown as typeof actual.apiSlice.endpoints.createJob.initiate,
        },
        updateJob: {
          ...actual.apiSlice.endpoints.updateJob,
          initiate: ((arg: { id: string; body: Record<string, unknown> }) => {
            apiMocks.updateCalls.push(arg);
            return (dispatch: (action: unknown) => unknown) => {
              apiMocks.dtos = apiMocks.dtos.map((dto) =>
                dto.id === arg.id ? { ...dto, ...arg.body } : dto
              );
              apiMocks.refetchCount += 1;
              dispatch(refetchAction());
              return ok({});
            };
          }) as unknown as typeof actual.apiSlice.endpoints.updateJob.initiate,
        },
        deleteJob: {
          ...actual.apiSlice.endpoints.deleteJob,
          initiate: ((id: string) => {
            apiMocks.deleteCalls.push(id);
            return (dispatch: (action: unknown) => unknown) => {
              apiMocks.dtos = apiMocks.dtos.filter((dto) => dto.id !== id);
              apiMocks.refetchCount += 1;
              dispatch(refetchAction());
              return ok(undefined);
            };
          }) as unknown as typeof actual.apiSlice.endpoints.deleteJob.initiate,
        },
      },
    },
  };
});

// Identity t(): raw keys in assertions; known options render as
// `${key}:${value}` (confirm subtitle `company`, field-modal title `field`).
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: { company?: string; number?: number; field?: string }) => {
      const parts = [options?.company, options?.number, options?.field].filter(
        (value) => value !== undefined
      );
      return parts.length > 0 ? `${key}:${parts.join(':')}` : key;
    },
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    isTransitioning: false,
  }),
}));

vi.mock('@/shared/lib/contexts/ToastContext', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/contexts/ToastContext')>()),
  useToast: () => ({ addToast: apiMocks.addToast, removeToast: vi.fn() }),
}));

const makeJobDto = (patch: Partial<PublicJobDto> & { id: string }): PublicJobDto => ({
  company: 'Tech Corp International',
  position: { en: 'Senior Full-Stack Developer', ru: 'Старший Full-Stack разработчик' },
  period: '2020 — Present',
  startDate: '2020-05-01T00:00:00.000Z',
  endDate: null,
  description: { en: ['Led development'], ru: ['Руководил разработкой'] },
  technologies: ['React'],
  location: 'Remote',
  current: true,
  employmentType: 'full-time',
  level: 'senior',
  companyUrl: 'https://tech.example',
  featured: true,
  ...patch,
});

const JOB_DTOS: PublicJobDto[] = [
  makeJobDto({ id: '1' }),
  makeJobDto({
    id: '2',
    company: 'StartUp Innovations',
    position: { en: 'Frontend Developer', ru: 'Фронтенд-разработчик' },
    period: '2018 — 2020',
    startDate: '2018-05-01T00:00:00.000Z',
    endDate: '2020-01-01T00:00:00.000Z',
    location: 'Berlin',
    current: false,
    featured: false,
  }),
];

const createTestStore = () => configureStore({ reducer: storeReducers });
type TestStore = ReturnType<typeof createTestStore>;

/** Seed the jobs read model through the `getJobs` fulfilled action. */
const seedJobs = (store: TestStore, jobs: PublicJobDto[]) => {
  apiMocks.dtos = jobs as unknown as typeof apiMocks.dtos;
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
      requestId: 'admin-jobs-page-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

/** Build + seed the store, then render the page through the shared harness. */
const renderPage = (jobs: PublicJobDto[] = JOB_DTOS) => {
  const store = createTestStore();
  seedJobs(store, jobs);
  renderAdminPage(<AdminJobsPage />, { store });
  return store;
};

const jobsOf = (store: TestStore) => store.getState().adminJobs;

const openDialog = async () => screen.findByRole('dialog');

const openCreate = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'adminAddJob' }));
  return openDialog();
};

const editJob = async (id: string) => {
  // Cards are COLLAPSED by default (jobs-detail-table R-1): expand first,
  // then the header Pencil lives inside job-card-actions-<id>.
  const card = screen.getByTestId(`job-card-${id}`);
  fireEvent.click(within(card).getByRole('button', { name: /^adminJobExpand/ }));
  fireEvent.click(
    within(screen.getByTestId(`job-card-actions-${id}`)).getByRole('button', {
      name: 'adminEditJob',
    })
  );
  return openDialog();
};

/** Expand the card, then click a scalar-row Pencil → the FIELD modal. */
const editField = async (id: string, fieldKey: string, labelKey: string) => {
  const card = screen.getByTestId(`job-card-${id}`);
  fireEvent.click(within(card).getByRole('button', { name: /^adminJobExpand/ }));
  fireEvent.click(
    within(screen.getByTestId(`job-field-actions-${id}-${fieldKey}`)).getByRole('button', {
      name: `adminJobEditFieldTitle:${labelKey}`,
    })
  );
  return openDialog();
};

/** Expand a card if needed and confirm its delete through the list modal. */
const deleteRecord = async (id: string, company: string) => {
  if (!screen.queryByTestId(`job-card-actions-${id}`)) {
    fireEvent.click(
      within(screen.getByTestId(`job-card-${id}`)).getByRole('button', {
        name: /^adminJobExpand/,
      })
    );
  }
  fireEvent.click(
    within(screen.getByTestId(`job-card-actions-${id}`)).getByRole('button', {
      name: 'adminJobDelete',
    })
  );
  const dialogs = await screen.findAllByRole('dialog');
  const confirm = dialogs.find((dialog) =>
    within(dialog).queryByText(`adminJobConfirmDeleteName:${company}`)
  );
  expect(confirm).toBeDefined();
  fireEvent.click(within(confirm as HTMLElement).getByRole('button', { name: 'adminJobDelete' }));
  await waitFor(() =>
    expect(within(document.body).queryByText('adminJobConfirmDelete')).not.toBeInTheDocument()
  );
};

/** §7-valid create record — JobForm.test fillValidForm mirror. */
const fillValidForm = (modal: HTMLElement) => {
  fireEvent.change(within(modal).getByLabelText('adminJobPositionEn'), {
    target: { value: 'Senior Developer' },
  });
  fireEvent.change(within(modal).getByLabelText('adminJobPositionRu'), {
    target: { value: 'Старший разработчик' },
  });
  fireEvent.change(within(modal).getByLabelText('adminJobCompany'), {
    target: { value: 'New Co' },
  });
  fireEvent.change(within(modal).getByLabelText('adminJobStartDate'), {
    target: { value: '2023-05-01' },
  });
  fireEvent.change(within(modal).getByLabelText('adminJobEndDate'), {
    target: { value: '2024-05-01' },
  });
  fireEvent.change(within(modal).getByLabelText('adminJobLocation'), {
    target: { value: 'Berlin' },
  });
};

describe('AdminJobsPage (modal criteria, E2 §4.4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.createCalls.length = 0;
    apiMocks.updateCalls.length = 0;
    apiMocks.deleteCalls.length = 0;
    apiMocks.refetchCount = 0;
    apiMocks.dtos = [];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('«Add position» opens ONE create modal with the job form (A12)', async () => {
    renderPage();

    const modal = await openCreate();

    expect(
      within(modal).getByRole('heading', { level: 2, name: 'adminAddJob' })
    ).toBeInTheDocument();
    expect(within(modal).getByTestId('job-form')).toBeInTheDocument();
    // A12: the page renders a single dialog for its single `form` state.
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('edit opens the modal prefilled with the record', async () => {
    renderPage();

    const modal = await editJob('1');

    expect(
      within(modal).getByRole('heading', { level: 2, name: 'adminEditJob' })
    ).toBeInTheDocument();
    expect(within(modal).getByTestId('job-form')).toBeInTheDocument();
    expect(within(modal).getByLabelText('adminJobCompany')).toHaveValue('Tech Corp International');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  // ---- job-field-edit R-3 r4: field-scoped modals ------------------------

  it('period row Pencil opens ONLY the period field modal with the field title', async () => {
    renderPage();

    const modal = await editField('1', 'period', 'adminJobsTablePeriod');

    expect(
      within(modal).getByRole('heading', {
        level: 2,
        name: 'adminJobEditFieldTitle:adminJobsTablePeriod',
      })
    ).toBeInTheDocument();
    expect(within(modal).getByTestId('job-field-form')).toBeInTheDocument();
    expect(within(modal).getByLabelText('adminJobStartDate')).toBeInTheDocument();
    expect(within(modal).getByLabelText('adminJobEndDate')).toBeInTheDocument();
    // Scope honesty: the full form's fields do NOT leak in.
    expect(within(modal).queryByLabelText('adminJobCompany')).not.toBeInTheDocument();
    expect(within(modal).queryByLabelText('adminJobLocation')).not.toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('location field modal saves ONE field: exact update body, in-place refetch, closes', async () => {
    const store = renderPage();
    const before = jobsOf(store).find((job) => job.id === '1');
    expect(before).toBeDefined();
    const pageRoot = screen.getByTestId('admin-jobs');

    const modal = await editField('1', 'location', 'adminJobLocation');
    fireEvent.change(within(modal).getByLabelText('adminJobLocation'), {
      target: { value: 'Berlin' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const updated = jobsOf(store).find((job) => job.id === '1');
    expect(updated?.location).toBe('Berlin');
    expect(updated?.company).toBe(before?.company); // untouched
    expect(updated?.position).toEqual(before?.position); // untouched
    expect(updated?.description).toEqual(before?.description); // untouched

    expect(apiMocks.updateCalls).toHaveLength(1);
    const call = apiMocks.updateCalls[0];
    expect(call?.id).toBe('1');
    expect(call?.body).toEqual({ location: 'Berlin' });
    expect(call?.body).not.toHaveProperty('id');
    // Tag invalidation refetched into the SAME store/page in place.
    expect(apiMocks.refetchCount).toBeGreaterThan(0);
    expect(screen.getByTestId('admin-jobs')).toBe(pageRoot);
  });

  it('stale-guard: deleting the record being edited closes the modal', async () => {
    const store = renderPage();

    const modal = await editJob('1');
    expect(within(modal).getByLabelText('adminJobCompany')).toHaveValue('Tech Corp International');
    const pageRoot = screen.getByTestId('admin-jobs');

    await deleteRecord('1', 'Tech Corp International');

    expect(apiMocks.deleteCalls).toEqual(['1']);
    expect(apiMocks.refetchCount).toBeGreaterThan(0);
    await waitFor(() => expect(jobsOf(store).some((job) => job.id === '1')).toBe(false));
    await waitFor(() => expect(screen.queryAllByRole('dialog')).toHaveLength(0));
    expect(screen.getByTestId('admin-jobs')).toBe(pageRoot);
  });

  it('ESC closes the modal (A8)', async () => {
    renderPage();
    await openCreate();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('create Save: exact create DTO, refetch, toast, modal closes (A7)', async () => {
    const store = renderPage();
    const pageRoot = screen.getByTestId('admin-jobs');

    const modal = await openCreate();
    fillValidForm(modal);
    fireEvent.click(within(modal).getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() =>
      expect(apiMocks.addToast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'adminJobSaved' })
      )
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(apiMocks.createCalls).toHaveLength(1);
    const body = apiMocks.createCalls[0] as Record<string, unknown>;
    expect(body).toMatchObject({
      company: 'New Co',
      position: { en: 'Senior Developer', ru: 'Старший разработчик' },
      period: '2023 — 2024',
      startDate: new Date('2023-05-01').toISOString(),
      endDate: new Date('2024-05-01').toISOString(),
      location: 'Berlin',
      current: false,
      featured: false,
    });
    expect(body).not.toHaveProperty('id');
    expect(apiMocks.refetchCount).toBeGreaterThan(0);
    expect(jobsOf(store).some((job) => job.company === 'New Co')).toBe(true);
    expect(screen.getByTestId('admin-jobs')).toBe(pageRoot);
  });
});
