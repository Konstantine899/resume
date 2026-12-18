// ============================================
// FieldEditForm tests (job-field-edit WU-1 / E2 §4.4)
// ============================================
//
// One field at a time (no foreign inputs leak in), per-field zod from the
// SHARED lib slices, Save disabled while pristine, updateJob mutation with a
// ONE-field partial ({ id, body } — id in the URL arg only), period recompute
// with ISO dates (A5), current ⇄ endDate (A6), RFC 7807 failure keeps the form
// open with a toast + x-request-id log, technologies chips parity.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '@/entities/Job';
import { FieldEditForm } from './FieldEditForm';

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

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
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

const EXISTING: Job = {
  id: 'job-1',
  company: 'Acme Corp',
  position: { en: 'Developer', ru: 'Разработчик' },
  period: '2020 — 2022',
  startDate: new Date(2020, 4, 1),
  endDate: new Date(2022, 4, 1),
  description: { en: ['Built things'], ru: ['Строил вещи'] },
  technologies: ['React'],
  location: 'Remote',
  current: false,
  employmentType: 'full-time',
  level: 'middle',
  companyUrl: 'https://acme.example',
  featured: false,
};

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (detail = 'Location is denied', status = 422, requestId = 'req-field-1') => ({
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

const updateCall = () => requests.updateCalls[0];
const updateBody = () => requests.updateCalls[0]?.body;

describe('FieldEditForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.updateCalls.length = 0;
    requests.updateError = null;
    holder.state.adminJobs = [EXISTING];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  // ---- R-2 r4: scope honesty (one field at a time) ----------------------

  it('position renders ONLY the two locale inputs and no other field', () => {
    render(<FieldEditForm job={EXISTING} field="position" />);
    expect(screen.getByLabelText('adminJobPositionEn')).toBeInTheDocument();
    expect(screen.getByLabelText('adminJobPositionRu')).toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobLocation')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobCompanyUrl')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobTechnologies')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobStartDate')).not.toBeInTheDocument();
  });

  it('period renders ONLY the date inputs + current checkbox', () => {
    render(<FieldEditForm job={EXISTING} field="period" />);
    expect(screen.getByLabelText('adminJobStartDate')).toBeInTheDocument();
    expect(screen.getByLabelText('adminJobEndDate')).toBeInTheDocument();
    expect(screen.getByLabelText('adminJobCurrent')).toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobLocation')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobPositionEn')).not.toBeInTheDocument();
  });

  it('location renders ONLY the location input', () => {
    render(<FieldEditForm job={EXISTING} field="location" />);
    expect(screen.getByLabelText('adminJobLocation')).toHaveValue('Remote');
    expect(screen.queryByLabelText('adminJobCompany')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobPositionEn')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobStartDate')).not.toBeInTheDocument();
  });

  it('companyUrl renders ONLY the url input prefilled from the record', () => {
    render(<FieldEditForm job={EXISTING} field="companyUrl" />);
    expect(screen.getByLabelText('adminJobCompanyUrl')).toHaveValue('https://acme.example');
    expect(screen.queryByLabelText('adminJobLocation')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobPositionEn')).not.toBeInTheDocument();
  });

  it('technologies renders ONLY the chip editor prefilled from the record', () => {
    render(<FieldEditForm job={EXISTING} field="technologies" />);
    const chips = screen.getByTestId('job-field-tech-chips');
    expect(within(chips).getByText('React')).toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobLocation')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('adminJobPositionEn')).not.toBeInTheDocument();
  });

  // ---- pristine / validation (shared lib slices) ------------------------

  it('Save is disabled while pristine and after render', () => {
    render(<FieldEditForm job={EXISTING} field="location" />);
    expect(screen.getByRole('button', { name: 'adminJobSave' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'adminJobCancel' })).toBeInTheDocument();
  });

  it('location: a 1-char value surfaces adminJobErrLocation and skips update', async () => {
    render(<FieldEditForm job={EXISTING} field="location" />);
    fireEvent.change(screen.getByLabelText('adminJobLocation'), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));
    await waitFor(() => expect(screen.getByText('adminJobErrLocation')).toBeInTheDocument());
    expect(requests.updateCalls).toHaveLength(0);
  });

  it('position: a 2-char EN value surfaces adminJobErrPosition', async () => {
    render(<FieldEditForm job={EXISTING} field="position" />);
    fireEvent.change(screen.getByLabelText('adminJobPositionEn'), { target: { value: 'Ab' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));
    await waitFor(() => expect(screen.getByText('adminJobErrPosition')).toBeInTheDocument());
    expect(requests.updateCalls).toHaveLength(0);
  });

  it('period: a non-current record with a cleared end date surfaces adminJobErrEndDate', async () => {
    render(<FieldEditForm job={EXISTING} field="period" />);
    fireEvent.change(screen.getByLabelText('adminJobEndDate'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));
    await waitFor(() => expect(screen.getByText('adminJobErrEndDate')).toBeInTheDocument());
    expect(requests.updateCalls).toHaveLength(0);
  });

  // ---- A6: current ⇄ endDate -------------------------------------------

  it('period: checking current disables the endDate input', () => {
    render(<FieldEditForm job={EXISTING} field="period" />);
    const endDate = screen.getByLabelText('adminJobEndDate');
    expect(endDate).toBeEnabled();
    fireEvent.click(screen.getByLabelText('adminJobCurrent'));
    expect(endDate).toBeDisabled();
  });

  // ---- save pipeline (updateJob mutation with ONE-field partial) -------

  it('location save: dispatches exact { id, body:{location} }, toast + exit', async () => {
    const onExitEdit = vi.fn();
    render(<FieldEditForm job={EXISTING} field="location" onExitEdit={onExitEdit} />);

    fireEvent.change(screen.getByLabelText('adminJobLocation'), { target: { value: 'Berlin' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({ id: 'job-1', body: { location: 'Berlin' } });
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaved', type: 'success' });
    expect(onExitEdit).toHaveBeenCalledTimes(1);
  });

  it('period save: recomputes period and sends ISO dates (A5)', async () => {
    const onExitEdit = vi.fn();
    render(<FieldEditForm job={EXISTING} field="period" onExitEdit={onExitEdit} />);

    fireEvent.change(screen.getByLabelText('adminJobStartDate'), {
      target: { value: '2021-05-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({
      id: 'job-1',
      body: {
        startDate: new Date('2021-05-01').toISOString(),
        endDate: new Date('2022-05-01').toISOString(),
        current: false,
        period: '2021 — 2022',
      },
    });
    expect(onExitEdit).toHaveBeenCalledTimes(1);
  });

  it('period save while current: endDate rides as null in the partial', async () => {
    render(<FieldEditForm job={EXISTING} field="period" />);
    fireEvent.click(screen.getByLabelText('adminJobCurrent'));
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({
      id: 'job-1',
      body: {
        startDate: new Date('2020-05-01').toISOString(),
        endDate: null,
        current: true,
        period: '2020 — Present',
      },
    });
  });

  it('companyUrl save: blank input dispatches companyUrl: null', async () => {
    render(<FieldEditForm job={EXISTING} field="companyUrl" />);
    fireEvent.change(screen.getByLabelText('adminJobCompanyUrl'), { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({ id: 'job-1', body: { companyUrl: null } });
  });

  it('technologies save: chips ride the partial in order', async () => {
    render(<FieldEditForm job={EXISTING} field="technologies" />);
    fireEvent.change(screen.getByLabelText('adminJobTechnologies'), {
      target: { value: 'TypeScript' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobAddTech' }));
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()).toEqual({
      id: 'job-1',
      body: { technologies: ['React', 'TypeScript'] },
    });
  });

  it('technologies: add + remove chips (JobForm parity)', () => {
    render(<FieldEditForm job={EXISTING} field="technologies" />);
    fireEvent.change(screen.getByLabelText('adminJobTechnologies'), {
      target: { value: 'TypeScript' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobAddTech' }));
    const chips = screen.getByTestId('job-field-tech-chips');
    expect(within(chips).getByText('TypeScript')).toBeInTheDocument();

    fireEvent.click(within(chips).getByRole('button', { name: 'adminJobRemoveTech-TypeScript' }));
    expect(within(chips).queryByText('TypeScript')).not.toBeInTheDocument();
  });

  it('failure: RFC 7807 error, toast, log, no exit, form stays open with values', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.updateError = problemError('Location is denied', 422, 'req-field-update-1');
    const onExitEdit = vi.fn();
    render(<FieldEditForm job={EXISTING} field="location" onExitEdit={onExitEdit} />);

    fireEvent.change(screen.getByLabelText('adminJobLocation'), { target: { value: 'Berlin' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    expect(await screen.findByTestId('job-field-form-error')).toHaveTextContent(
      'Validation failed: Location is denied (422)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job field update (location) failed', {
      status: 422,
      requestId: 'req-field-update-1',
    });
    expect(requests.updateCalls).toHaveLength(1);
    expect(updateBody()).toEqual({ location: 'Berlin' });
    expect(onExitEdit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('adminJobLocation')).toHaveValue('Berlin');
    expect(holder.state.adminJobs[0]?.location).toBe('Remote');
  });

  it('Cancel exits without dispatching an update', () => {
    const onExitEdit = vi.fn();
    render(<FieldEditForm job={EXISTING} field="location" onExitEdit={onExitEdit} />);
    fireEvent.click(screen.getByRole('button', { name: 'adminJobCancel' }));
    expect(onExitEdit).toHaveBeenCalledTimes(1);
    expect(requests.updateCalls).toHaveLength(0);
  });
});
