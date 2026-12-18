// ============================================
// JobsList tests (jobs-detail-table WU-2, E2 §4.4)
// ============================================
//
// One collapsed JobCard per record in the current sort order (recent default
// = selectSortedJobs date-desc; company/position via the header kit Select),
// the kit EmptyState on an empty list, Add/Edit callbacks for the page-owned
// form, and Delete through the card's header Trash2 → kit Modal confirm that
// dispatches the RTK Query `deleteJob` mutation (id in the URL arg only) with
// Toast feedback. A failure keeps the confirm modal open with a modal-level
// RFC 7807 message and an x-request-id log.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '@/entities/Job';
import { JobsList } from './JobsList';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    deleteCalls: [] as string[],
    deleteError: null as unknown,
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
        deleteJob: {
          ...actual.apiSlice.endpoints.deleteJob,
          initiate: ((id: string) => {
            requests.deleteCalls.push(id);
            const result =
              requests.deleteError !== null
                ? errorResult(requests.deleteError)
                : okResult(undefined);
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.deleteJob.initiate,
        },
      },
    },
  };
});

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
// The `company`/`number` options render as `${key}:${values}` (confirm
// subtitle names the entity; JobCard expand/collapse labels stay
// addressable).
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: { company?: string; number?: number }) => {
      const parts = [options?.company, options?.number].filter((value) => value !== undefined);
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

const makeJob = (patch: Partial<Job>): Job => ({
  id: 'j1',
  company: 'Acme',
  position: { en: 'Developer', ru: 'Разработчик' },
  period: '2020 — 2022',
  startDate: new Date(2020, 0, 1),
  endDate: new Date(2022, 0, 1),
  description: { en: ['Did things'], ru: ['Сделал вещи'] },
  technologies: ['React'],
  location: 'Remote',
  current: false,
  employmentType: 'full-time',
  level: 'middle',
  featured: false,
  ...patch,
});

const OLDER = makeJob({ id: 'older', company: 'Old Co', startDate: new Date(2018, 0, 1) });
const NEWER = makeJob({
  id: 'newer',
  company: 'New Co',
  position: { en: 'Lead Developer', ru: 'Тимлид' },
  period: '2022 — Present',
  startDate: new Date(2022, 0, 1),
  endDate: null,
  current: true,
  featured: true,
});
const MIDDLE = makeJob({
  id: 'middle',
  company: 'Mid Co',
  position: { en: 'Architect', ru: 'Архитектор' },
  startDate: new Date(2020, 5, 1),
  endDate: new Date(2020, 11, 1),
});

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (detail = 'Job is in use', status = 409, requestId = 'req-delete-1') => ({
  status,
  data: {
    title: 'Delete failed',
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

const renderList = (props: Partial<React.ComponentProps<typeof JobsList>> = {}) => {
  const defaults = {
    onAddJob: vi.fn(),
    onEditJob: vi.fn(),
    onJobDeleted: vi.fn(),
  };
  const merged = { ...defaults, ...props };
  render(<JobsList {...merged} />);
  return merged;
};

/** Company captions in DOM order — every job renders as a collapsed card. */
const captions = (): Array<string | null> =>
  screen.queryAllByTestId(/^job-card-caption-/).map((el) => el.textContent);

const changeSort = (value: string) =>
  fireEvent.change(screen.getByTestId('admin-jobs-sort'), { target: { value } });

/** Collapsed by default — expand the card so its header actions exist. */
const expandCard = (company: string) =>
  fireEvent.click(screen.getByRole('button', { name: `adminJobExpand:${company}` }));

/** Header Trash2 of an EXPANDED card → opens the list-level confirm modal. */
const openConfirmFromCard = (id: string) =>
  fireEvent.click(
    within(screen.getByTestId(`job-card-actions-${id}`)).getByRole('button', {
      name: 'adminJobDelete',
    })
  );

/** N distinct jobs: insertion order p1..pN, dates ascending. */
const makeJobs = (count: number): Job[] =>
  Array.from({ length: count }, (_, index) =>
    makeJob({
      id: `p${index + 1}`,
      company: `Co ${index + 1}`,
      startDate: new Date(2015 + index, 0, 1),
      endDate: new Date(2016 + index, 0, 1),
    })
  );

describe('JobsList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.deleteCalls.length = 0;
    requests.deleteError = null;
    holder.state = { adminJobs: [OLDER, NEWER, MIDDLE] };
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  // ---- R-5: cards + header ----

  it('renders one collapsed card per job in selectSortedJobs (date-desc) order', () => {
    renderList();

    // Recent default: NEWER (2022) → MIDDLE (2020-06) → OLDER (2018).
    expect(captions()).toEqual(['New Co', 'Mid Co', 'Old Co']);
    expect(screen.getByRole('heading', { level: 2, name: 'adminJobs' })).toBeInTheDocument();
    // Collapsed by default — no detail tables in the document.
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders ALL cards — pagination is gone with the DataTable (R-4)', () => {
    holder.state = { adminJobs: makeJobs(7) };
    renderList();

    // 7 > the old DEFAULT_PAGE_SIZE (5): every record is visible, no window.
    expect(captions()).toHaveLength(7);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('header add control is the kit IconButton and fires onAddJob', () => {
    const { onAddJob } = renderList();

    const add = screen.getByRole('button', { name: 'adminAddJob' });
    // The text button is gone — the kit icon-only button carries the name.
    expect(add).toHaveAttribute('data-testid', 'icon-button');

    fireEvent.click(add);
    expect(onAddJob).toHaveBeenCalledTimes(1);
  });

  it('expanded card Pencil fires onEditJob with the record', () => {
    const { onEditJob } = renderList();

    expandCard('New Co');
    fireEvent.click(
      within(screen.getByTestId('job-card-actions-newer')).getByRole('button', {
        name: 'adminEditJob',
      })
    );
    expect(onEditJob).toHaveBeenCalledWith(NEWER);
  });

  // ---- R-4: sort Select ----

  it('sort Select defaults to recent; company/position reorder the cards', () => {
    renderList();

    const select = screen.getByTestId('admin-jobs-sort');
    expect(select).toHaveValue('recent');
    expect(captions()).toEqual(['New Co', 'Mid Co', 'Old Co']);

    // Alpha by company: Mid < New < Old.
    changeSort('company');
    expect(captions()).toEqual(['Mid Co', 'New Co', 'Old Co']);

    // Alpha by position[lang='en']: Architect (Mid) < Developer (Old) < Lead (New).
    changeSort('position');
    expect(captions()).toEqual(['Mid Co', 'Old Co', 'New Co']);

    // Back to the selector order.
    changeSort('recent');
    expect(captions()).toEqual(['New Co', 'Mid Co', 'Old Co']);
  });

  // ---- R-5: EmptyState ----

  it('renders the kit EmptyState instead of cards (R-5)', () => {
    holder.state = { adminJobs: [] };
    renderList();

    const title = screen.getByText('adminJobsEmpty');
    // EmptyState's title slot is a div (kit).
    expect(title.tagName).toBe('DIV');
    expect(captions()).toHaveLength(0);
  });

  // ---- R-5: confirm-modal delete parity (E2 §4.4, card Trash2) ----

  it('confirm modal names the company in its subtitle and focuses Cancel (R-3)', async () => {
    renderList();

    expandCard('New Co');
    openConfirmFromCard('newer');
    const modal = await screen.findByRole('dialog');

    expect(within(modal).getByText('adminJobConfirmDeleteName:New Co')).toBeInTheDocument();
    const cancel = within(modal).getByRole('button', { name: 'adminJobCancel' });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
  });

  it('deletes through the Modal confirm: deleteJob(id) → toast → callback → close', async () => {
    const { onJobDeleted } = renderList();

    expandCard('New Co');
    openConfirmFromCard('newer');
    const modal = await screen.findByRole('dialog');

    fireEvent.click(within(modal).getByRole('button', { name: 'adminJobDelete' }));

    await waitFor(() => expect(requests.deleteCalls).toEqual(['newer']));
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobDeleted', type: 'success' });
    expect(onJobDeleted).toHaveBeenCalledWith('newer');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('failure keeps the confirm modal open with a problem message and logs x-request-id', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.deleteError = problemError('Job is in use', 409, 'req-delete-confirm-1');
    const { onJobDeleted } = renderList();

    expandCard('New Co');
    openConfirmFromCard('newer');
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'adminJobDelete' }));

    expect(await screen.findByTestId('jobs-list-delete-error')).toHaveTextContent(
      'Delete failed: Job is in use (409)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobDeleteError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job delete failed', {
      status: 409,
      requestId: 'req-delete-confirm-1',
    });
    expect(requests.deleteCalls).toEqual(['newer']);
    expect(onJobDeleted).not.toHaveBeenCalled();
    // The modal stays open for a retry and the confirm button is usable again.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(modal).getByRole('button', { name: 'adminJobDelete' })).toBeEnabled();
    expect(holder.state.adminJobs).toHaveLength(3);
    expect(screen.getByTestId('job-card-newer')).toBeInTheDocument();
  });
});
