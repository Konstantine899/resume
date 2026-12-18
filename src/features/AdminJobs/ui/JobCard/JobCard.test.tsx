// ============================================
// JobCard tests (jobs-detail-table WU-1, E2 §4.4)
// ============================================
//
// Default collapsed (caption outside the Card, no table in the DOM),
// expand/collapse ARA roundtrip (stable contentId), the record detail table
// (scalar rows + URL row presence + bullet rows), header/row action callbacks,
// bullet disabled states, and inline bullet updates through the RTK Query
// `updateJob` mutation with an exact `{ id, body: { description } }` payload;
// a failure toasts adminJobSaveError and logs the x-request-id.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '@/entities/Job';
import { JobCard } from './JobCard';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    updateCalls: [] as Array<{ id: string; body: Record<string, unknown> }>,
    updateError: null as unknown,
  },
  addToast: vi.fn(),
  holder: {
    state: {
      adminJobs: [] as Job[],
    },
  },
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();

  const okResult = (value: unknown) => {
    const promise = Promise.resolve(value);
    return Object.assign(promise, { unwrap: () => promise });
  };

  const errorResult = (error: unknown) => {
    const promise = Promise.reject(error);
    return Object.assign(promise, { unwrap: () => promise });
  };

  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        updateJob: {
          ...actual.apiSlice.endpoints.updateJob,
          initiate: ((arg: { id: string; body: Record<string, unknown> }) => {
            requests.updateCalls.push(arg);
            const result =
              requests.updateError !== null ? errorResult(requests.updateError) : okResult({});
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.updateJob.initiate,
        },
      },
    },
  };
});

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
// The `company`/`number`/`field` options render as `${key}:${values}`
// (expand/collapse aria-labels stay addressable).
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
  useToast: () => ({ addToast, removeToast: vi.fn() }),
}));

// Store holder instead of StoreProvider: `features → app` is a banned FSD
// hop. Dispatch executes the RTK Query thunk returned by the mocked initiate.
vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useSelector: (selector: (state: typeof holder.state) => unknown) => selector(holder.state),
    useDispatch: () => (action: unknown) =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  };
});

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (
  detail = 'Bullet update rejected',
  status = 422,
  requestId = 'req-bullet-1'
) => ({
  status,
  data: {
    title: 'Validation failed',
    detail,
    status,
  },
  meta: {
    response: new Response(null, {
      status,
      headers: { 'x-request-id': requestId },
    }),
  },
});

const makeJob = (patch: Partial<Job> = {}): Job => ({
  id: 'j1',
  company: 'Acme',
  position: { en: 'Developer', ru: 'Разработчик' },
  period: '2020 — 2022',
  startDate: new Date(2020, 0, 1),
  endDate: new Date(2022, 0, 1),
  description: {
    en: ['Shipped the billing rewrite', 'Mentored two juniors', 'Cut p95 latency 30%'],
    ru: ['Переписал биллинг'],
  },
  technologies: ['React', 'TypeScript'],
  location: 'Remote',
  current: false,
  employmentType: 'full-time',
  level: 'middle',
  companyUrl: 'https://acme.example',
  featured: false,
  ...patch,
});

const JOB = makeJob();

const renderCard = (job: Job = JOB, props: Partial<React.ComponentProps<typeof JobCard>> = {}) => {
  const defaults = { onEditJob: vi.fn(), onEditField: vi.fn(), onDeleteJob: vi.fn() };
  const merged = { ...defaults, ...props };
  render(<JobCard job={job} {...merged} />);
  return merged;
};

const expandCard = (company = JOB.company) =>
  fireEvent.click(screen.getByRole('button', { name: `adminJobExpand:${company}` }));

const updateCall = () => requests.updateCalls[0];

describe('JobCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.updateCalls.length = 0;
    requests.updateError = null;
    holder.state.adminJobs = [JOB];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  // ---- R-1: collapse chrome ----

  it('is collapsed by default: caption outside the Card, no table in the document', () => {
    renderCard();

    expect(screen.getByTestId('job-card-caption-j1')).toHaveTextContent('Acme');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('row')).toHaveLength(0);

    // The strip IS the whole Card body (Skills rev.4 parity quirk included).
    expect(screen.getByTestId('job-card-j1')).toBeInTheDocument();
    const strip = screen.getByRole('button', { name: 'adminJobExpand:Acme' });
    expect(strip).toHaveAttribute('aria-expanded', 'true');
  });

  it('expanding shows the detail table with every scalar row and resolves aria-controls', () => {
    renderCard();
    expandCard();

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByTestId('job-card-caption-j1')).not.toBeInTheDocument();

    // Columns [Данные | Значение | Действия] (R-2).
    expect(screen.getByRole('columnheader', { name: 'adminJobsTableField' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'adminJobsTableValue' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'adminJobsTableActions' })).toBeInTheDocument();

    // Scalar labels + values (language 'en').
    expect(screen.getByText('adminJobsTablePosition')).toBeInTheDocument();
    expect(screen.getByText('adminJobsTablePeriod')).toBeInTheDocument();
    expect(screen.getByText('adminJobLocation')).toBeInTheDocument();
    expect(screen.getByText('adminJobTechnologies')).toBeInTheDocument();
    expect(screen.getByText('Developer')).toBeInTheDocument();
    expect(screen.getByText('2020 — 2022')).toBeInTheDocument();
    expect(screen.getByText('Remote')).toBeInTheDocument();
    expect(screen.getByText('React, TypeScript')).toBeInTheDocument();

    // Bullet rows: one per description[lang] item; the description label
    // rides the FIRST bullet row only (cleaner than repeating it).
    expect(screen.getByText('Shipped the billing rewrite')).toBeInTheDocument();
    expect(screen.getByText('Mentored two juniors')).toBeInTheDocument();
    expect(screen.getByText('Cut p95 latency 30%')).toBeInTheDocument();
    expect(screen.getAllByText('adminJobDescription')).toHaveLength(1);

    // ARA: the Minus control points at a REAL id (roundtrip test below).
    const collapseBtn = screen.getByRole('button', { name: 'adminJobCollapse:Acme' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'false');
    const contentId = collapseBtn.getAttribute('aria-controls');
    expect(contentId).toBe('job-card-content-j1');
    expect(document.getElementById(contentId ?? '')).not.toBeNull();
  });

  it('collapse roundtrip: expand → collapse → caption back → re-expand restores contentId (ARA)', () => {
    renderCard();
    expandCard();

    fireEvent.click(screen.getByRole('button', { name: 'adminJobCollapse:Acme' }));
    expect(screen.getByTestId('job-card-caption-j1')).toHaveTextContent('Acme');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    expandCard();
    expect(screen.getByRole('table')).toBeInTheDocument();
    const collapseBtn = screen.getByRole('button', { name: 'adminJobCollapse:Acme' });
    expect(collapseBtn).toHaveAttribute('aria-controls', 'job-card-content-j1');
    expect(document.getElementById('job-card-content-j1')).not.toBeNull();
  });

  // ---- R-2: honest-data rows ----

  it('omits the URL row when the record has no companyUrl', () => {
    renderCard(makeJob({ companyUrl: undefined }));
    expandCard();

    expect(screen.queryByText('adminJobCompanyUrl')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('renders the kit Link in the URL row when companyUrl exists', () => {
    renderCard();
    expandCard();

    expect(screen.getByText('adminJobCompanyUrl')).toBeInTheDocument();
    // The kit appends an sr-only "Opens in new tab" to the accessible name.
    const link = screen.getByRole('link', { name: /https:\/\/acme\.example/ });
    expect(link).toHaveAttribute('href', 'https://acme.example');
  });

  it('renders an unsafe companyUrl as plain text, never a link', () => {
    const unsafe = ['java', 'script:alert(1)'].join('');
    renderCard(makeJob({ companyUrl: unsafe }));
    expandCard();

    expect(screen.getByText('adminJobCompanyUrl')).toBeInTheDocument();
    expect(screen.getByText(unsafe)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  // ---- R-1/R-2: action callbacks ----

  it('fires onEditJob from the header, onEditField from scalar rows, onDeleteJob from Trash2', () => {
    const { onEditJob, onEditField, onDeleteJob } = renderCard();
    expandCard();

    const headerActions = screen.getByTestId('job-card-actions-j1');
    fireEvent.click(within(headerActions).getByRole('button', { name: 'adminEditJob' }));
    expect(onEditJob).toHaveBeenCalledWith(JOB);
    // Scope honesty (job-field-edit R-3 r4): the header Pencil is the ONLY
    // trigger of the full-record form.
    expect(onEditField).not.toHaveBeenCalled();

    // Scalar-row Pencil (position row) → field-scoped callback with its key.
    const positionRow = screen.getByText('Developer').closest('tr') as HTMLElement;
    fireEvent.click(
      within(positionRow).getByRole('button', {
        name: 'adminJobEditFieldTitle:adminJobsTablePosition',
      })
    );
    expect(onEditField).toHaveBeenCalledWith(JOB, 'position');
    expect(onEditJob).toHaveBeenCalledTimes(1);

    fireEvent.click(within(headerActions).getByRole('button', { name: 'adminJobDelete' }));
    expect(onDeleteJob).toHaveBeenCalledWith('j1');
  });

  // ---- R-2: bullet disabled states ----

  it('disables ↑ on the first bullet and ↓ on the last bullet', () => {
    renderCard(); // 3 bullets
    expandCard();

    const first = screen.getByTestId('job-bullet-actions-j1-0');
    expect(within(first).getByRole('button', { name: 'adminJobBulletUp' })).toBeDisabled();
    expect(within(first).getByRole('button', { name: 'adminJobBulletDown' })).toBeEnabled();

    const last = screen.getByTestId('job-bullet-actions-j1-2');
    expect(within(last).getByRole('button', { name: 'adminJobBulletDown' })).toBeDisabled();
    expect(within(last).getByRole('button', { name: 'adminJobBulletUp' })).toBeEnabled();
  });

  it('disables Trash2 when the record has a single bullet', () => {
    renderCard(makeJob({ description: { en: ['Only one'], ru: ['Один'] } }));
    expandCard();

    expect(screen.getByTestId('job-bullet-actions-j1-0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'adminJobRemoveBullet' })).toBeDisabled();
  });

  // ---- E2 §4.4: inline bullet updates through updateJob ----

  it('moveBullet dispatches { id, body: { description } } with the reordered array', async () => {
    renderCard();
    expandCard();

    fireEvent.click(
      within(screen.getByTestId('job-bullet-actions-j1-0')).getByRole('button', {
        name: 'adminJobBulletDown',
      })
    );

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({
      id: 'j1',
      body: {
        description: {
          en: ['Mentored two juniors', 'Shipped the billing rewrite', 'Cut p95 latency 30%'],
          ru: ['Переписал биллинг'],
        },
      },
    });
    expect(addToast).not.toHaveBeenCalled();
  });

  it('removeBullet dispatches { id, body: { description } } without the removed paragraph', async () => {
    renderCard();
    expandCard();

    fireEvent.click(
      within(screen.getByTestId('job-bullet-actions-j1-1')).getByRole('button', {
        name: 'adminJobRemoveBullet',
      })
    );

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({
      id: 'j1',
      body: {
        description: {
          en: ['Shipped the billing rewrite', 'Cut p95 latency 30%'],
          ru: ['Переписал биллинг'],
        },
      },
    });
    expect(addToast).not.toHaveBeenCalled();
  });

  it('failure toasts adminJobSaveError, logs x-request-id and leaves the record intact', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.updateError = problemError('Bullet update rejected', 422, 'req-bullet-fail-1');
    renderCard();
    expandCard();

    fireEvent.click(
      within(screen.getByTestId('job-bullet-actions-j1-1')).getByRole('button', {
        name: 'adminJobRemoveBullet',
      })
    );

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaveError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job bullet update failed', {
      status: 422,
      requestId: 'req-bullet-fail-1',
    });
    expect(requests.updateCalls).toHaveLength(1);
    expect(updateCall()?.body).toEqual({
      description: {
        en: ['Shipped the billing rewrite', 'Cut p95 latency 30%'],
        ru: ['Переписал биллинг'],
      },
    });
    // No alert and the store record keeps all three bullets.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(holder.state.adminJobs[0]?.description.en).toHaveLength(3);
    expect(screen.getByText('Mentored two juniors')).toBeInTheDocument();
  });
});
