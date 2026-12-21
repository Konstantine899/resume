// ============================================
// JobForm tests (E2 §4.4: RTK Query mutation-backed CRUD)
// ============================================
//
// Field labels are i18n keys, §7 errors surface inline as keys, current ⇄
// endDate (disabled input while current), bullet/chip editors, and the WIRE
// contracts:
// - create sends a flat create DTO (no id/timestamps, empty companyUrl omitted),
// - update sends `{ id, body }` (period recomputed, endDate null while current),
// - a problem surfaces at form level with an x-request-id log and keeps values.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '@/entities/Job';
import { i18n } from '@/shared/lib/i18n';
import { JobForm } from './JobForm';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    createCalls: [] as unknown[],
    updateCalls: [] as Array<{ id: string; body: Record<string, unknown> }>,
    createError: null as unknown,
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

  const createResult = () =>
    requests.createError !== null ? errorResult(requests.createError) : okResult({});
  const updateResult = () =>
    requests.updateError !== null ? errorResult(requests.updateError) : okResult({});

  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        createJob: {
          ...actual.apiSlice.endpoints.createJob,
          initiate: ((arg: unknown) => {
            requests.createCalls.push(arg);
            const result = createResult();
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.createJob.initiate,
        },
        updateJob: {
          ...actual.apiSlice.endpoints.updateJob,
          initiate: ((arg: { id: string; body: Record<string, unknown> }) => {
            requests.updateCalls.push(arg);
            const result = updateResult();
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.updateJob.initiate,
        },
      },
    },
  };
});

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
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
const problemError = (detail = 'Company is taken', status = 422, requestId = 'req-job-1') => ({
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

/** Fill the create form with a §7-valid record. */
const fillValidForm = () => {
  fireEvent.change(screen.getByLabelText('adminJobPositionEn'), {
    target: { value: 'Senior Developer' },
  });
  fireEvent.change(screen.getByLabelText('adminJobPositionRu'), {
    target: { value: 'Старший разработчик' },
  });
  fireEvent.change(screen.getByLabelText('adminJobCompany'), { target: { value: 'New Co' } });
  fireEvent.change(screen.getByLabelText('adminJobStartDate'), {
    target: { value: '2023-05-01' },
  });
  fireEvent.change(screen.getByLabelText('adminJobEndDate'), {
    target: { value: '2024-05-01' },
  });
  fireEvent.change(screen.getByLabelText('adminJobLocation'), { target: { value: 'Berlin' } });
  // description defaults to one empty bullet per locale — §7-valid already.
};

const createdBody = () => requests.createCalls[0] as Record<string, unknown>;
const updateCall = () => requests.updateCalls[0];

describe('JobForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.createCalls.length = 0;
    requests.updateCalls.length = 0;
    requests.createError = null;
    requests.updateError = null;
    holder.state.adminJobs = [EXISTING];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('renders every field group with its i18n label', () => {
    render(<JobForm />);

    for (const label of [
      'adminJobPositionEn',
      'adminJobPositionRu',
      'adminJobCompany',
      'adminJobCompanyUrl',
      'adminJobStartDate',
      'adminJobEndDate',
      'adminJobStatus',
      'adminJobLocation',
      'adminJobEmploymentType',
      'adminJobLevel',
      'adminJobTechnologies',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'adminJobSave' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'adminJobCancel' })).toBeInTheDocument();
  });

  it('surfaces §7 inline errors as i18n keys and blocks the submit', async () => {
    render(<JobForm />);
    const submit = screen.getByRole('button', { name: 'adminJobSave' });
    expect(submit).toBeDisabled(); // pristine

    // Dirty the company with one character → below the 2-char minimum.
    fireEvent.change(screen.getByLabelText('adminJobCompany'), { target: { value: 'A' } });
    fireEvent.click(submit);

    // zodResolver validates asynchronously — wait for the inline error.
    await waitFor(() => expect(screen.getByText('adminJobErrCompany')).toBeInTheDocument());
    expect(requests.createCalls).toHaveLength(0);
    expect(requests.updateCalls).toHaveLength(0);
  });

  it('disables endDate while the status select is current (A6)', () => {
    render(<JobForm />);
    const endDate = screen.getByLabelText('adminJobEndDate');
    expect(endDate).toBeEnabled();

    fireEvent.change(screen.getByLabelText('adminJobStatus'), {
      target: { value: 'current' },
    });
    expect(endDate).toBeDisabled();
  });

  // ---- WU-4: kit DatePicker pilot -------------------------------------

  it('renders both date fields as kit DatePickers (calendar triggers)', () => {
    render(<JobForm />);
    expect(screen.getAllByRole('button', { name: 'calendarOpen' })).toHaveLength(2);
  });

  it('disables the endDate calendar trigger while the status select is current (A6)', () => {
    render(<JobForm />);
    const triggers = screen.getAllByRole('button', { name: 'calendarOpen' });
    expect(triggers[1]).toBeEnabled();

    fireEvent.change(screen.getByLabelText('adminJobStatus'), {
      target: { value: 'current' },
    });
    expect(triggers[1]).toBeDisabled();
  });

  it('bounds the endDate calendar with minDate = startDate', () => {
    render(<JobForm />);
    // First day of NEXT month: every day of the current-month view is
    // earlier than minDate → the whole grid must be aria-disabled.
    const next = new Date();
    next.setDate(1);
    next.setMonth(next.getMonth() + 1);
    const iso = `${next.getFullYear()}-${`${next.getMonth() + 1}`.padStart(2, '0')}-01`;
    fireEvent.change(screen.getByLabelText('adminJobStartDate'), { target: { value: iso } });

    fireEvent.click(screen.getAllByRole('button', { name: 'calendarOpen' })[1] as HTMLElement);
    // Visible cells = only the in-month days (padding is aria-hidden); the
    // current-month view is entirely before the first of NEXT month.
    const cells = screen.getAllByRole('gridcell');
    expect(cells.length).toBeGreaterThanOrEqual(28);
    for (const cell of cells) {
      expect(cell).toHaveAttribute('aria-disabled', 'true');
    }
  });

  // ---- rev.5: status select (job-status-select, variant A) ---------------

  it('renders the status select with three options and no checkboxes (R-1)', () => {
    render(<JobForm />);

    const select = screen.getByLabelText('adminJobStatus');
    const options = within(select).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'adminJobStatusNone',
      'adminJobCurrent',
      'adminJobFeatured',
    ]);
    expect(select).toHaveValue(''); // create default = standard entry (R-2)
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('maps the status select onto dates and dirty state (R-1)', () => {
    render(<JobForm />);
    const select = screen.getByLabelText('adminJobStatus');
    const endDate = screen.getByLabelText('adminJobEndDate');
    const save = screen.getByRole('button', { name: 'adminJobSave' });

    expect(endDate).toBeEnabled();
    expect(save).toBeDisabled(); // pristine

    // 'featured' — a label flag only: dates stay editable, form goes dirty.
    fireEvent.change(select, { target: { value: 'featured' } });
    expect(select).toHaveValue('featured');
    expect(endDate).toBeEnabled();
    expect(save).toBeEnabled();

    // 'current' (A6): endDate cleared + disabled via toggleCurrent parity.
    fireEvent.change(select, { target: { value: 'current' } });
    expect(endDate).toBeDisabled();
    expect(endDate).toHaveValue('');

    // Back to '' — both flags off, dates editable again.
    fireEvent.change(select, { target: { value: '' } });
    expect(select).toHaveValue('');
    expect(endDate).toBeEnabled();
  });

  const PREFILL_CASES: {
    name: string;
    flags: { current: boolean; featured: boolean };
    expected: string;
  }[] = [
    { name: 'standard', flags: { current: false, featured: false }, expected: '' },
    { name: 'current', flags: { current: true, featured: false }, expected: 'current' },
    { name: 'featured', flags: { current: false, featured: true }, expected: 'featured' },
    // Variant A: the functional flag wins the display…
    { name: 'both flags', flags: { current: true, featured: true }, expected: 'current' },
  ];

  for (const { name, flags, expected } of PREFILL_CASES) {
    it(`prefills the status select for a ${name} record (R-2)`, () => {
      render(<JobForm job={{ ...EXISTING, ...flags }} />);
      expect(screen.getByLabelText('adminJobStatus')).toHaveValue(expected);
    });
  }

  it('creates: flat DTO with recomputed period, ISO dates, empty companyUrl omitted', async () => {
    const onExitEdit = vi.fn();
    render(<JobForm onExitEdit={onExitEdit} />);
    fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.createCalls).toHaveLength(1));
    const body = createdBody();
    expect(body).toEqual({
      company: 'New Co',
      position: { en: 'Senior Developer', ru: 'Старший разработчик' },
      period: '2023 — 2024',
      startDate: new Date('2023-05-01').toISOString(),
      endDate: new Date('2024-05-01').toISOString(),
      description: { en: [''], ru: [''] },
      technologies: [],
      location: 'Berlin',
      current: false,
      employmentType: 'full-time',
      level: 'middle',
      featured: false,
    });
    expect(body).not.toHaveProperty('id');
    expect(body).not.toHaveProperty('companyUrl');
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaved', type: 'success' });
    expect(onExitEdit).toHaveBeenCalledTimes(1);
    // Create mode resets to a blank pristine form after save.
    await waitFor(() => expect(screen.getByLabelText('adminJobCompany')).toHaveValue(''));
  });

  it('create sends the selected featured flag and current=false (R-1)', async () => {
    render(<JobForm />);
    fillValidForm();
    fireEvent.change(screen.getByLabelText('adminJobStatus'), {
      target: { value: 'featured' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.createCalls).toHaveLength(1));
    expect(createdBody()).toMatchObject({
      company: 'New Co',
      period: '2023 — 2024',
      featured: true,
      current: false,
    });
  });

  it('edits: update sends { id, body }, recomputes period and exits', async () => {
    const onExitEdit = vi.fn();
    render(<JobForm job={EXISTING} onExitEdit={onExitEdit} />);

    // Start moves a year later → period must follow (never hand-entered).
    fireEvent.change(screen.getByLabelText('adminJobStartDate'), {
      target: { value: '2021-05-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    const call = updateCall();
    expect(call?.id).toBe('job-1');
    expect(call?.body).toEqual({
      company: 'Acme Corp',
      position: { en: 'Developer', ru: 'Разработчик' },
      period: '2021 — 2022',
      startDate: new Date('2021-05-01').toISOString(),
      endDate: new Date('2022-05-01').toISOString(),
      description: { en: ['Built things'], ru: ['Строил вещи'] },
      technologies: ['React'],
      location: 'Remote',
      current: false,
      employmentType: 'full-time',
      level: 'middle',
      companyUrl: 'https://acme.example',
      featured: false,
    });
    expect(call?.body).not.toHaveProperty('id');
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaved', type: 'success' });
    expect(onExitEdit).toHaveBeenCalledTimes(1);
  });

  it('normalizes a both-flags record to current-only on update (R-2)', async () => {
    const onExitEdit = vi.fn();
    render(
      <JobForm job={{ ...EXISTING, current: true, featured: true }} onExitEdit={onExitEdit} />
    );
    // Variant A: the select shows 'current'; Save must drop `featured`, so
    // the displayed state and the posted record can never diverge.
    expect(screen.getByLabelText('adminJobStatus')).toHaveValue('current');

    fireEvent.change(screen.getByLabelText('adminJobLocation'), {
      target: { value: 'Berlin' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    const call = updateCall();
    expect(call?.id).toBe('job-1');
    expect(call?.body).toMatchObject({
      location: 'Berlin',
      current: true,
      featured: false,
      endDate: null,
      period: '2020 — Present',
    });
    expect(onExitEdit).toHaveBeenCalledTimes(1);
  });

  it('update sends companyUrl: null when the link is cleared', async () => {
    render(<JobForm job={EXISTING} />);
    fireEvent.change(screen.getByLabelText('adminJobCompanyUrl'), { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    await waitFor(() => expect(requests.updateCalls).toHaveLength(1));
    expect(updateCall()?.body).toMatchObject({ companyUrl: null });
  });

  it('surfaces an RFC 7807 failure at form level, logs x-request-id and keeps values', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.createError = problemError('Company is taken', 422, 'req-job-save-1');
    const onExitEdit = vi.fn();
    render(<JobForm onExitEdit={onExitEdit} />);
    fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    expect(await screen.findByTestId('job-form-error')).toHaveTextContent(
      'Validation failed: Company is taken (422)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job save failed', {
      status: 422,
      requestId: 'req-job-save-1',
    });
    expect(requests.createCalls).toHaveLength(1);
    expect(onExitEdit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('adminJobCompany')).toHaveValue('New Co');
  });

  it('update failure surfaces a problem, logs x-request-id and keeps the form open', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.updateError = problemError('Record is stale', 409, 'req-job-update-1');
    const onExitEdit = vi.fn();
    render(<JobForm job={EXISTING} onExitEdit={onExitEdit} />);

    fireEvent.change(screen.getByLabelText('adminJobLocation'), {
      target: { value: 'Berlin' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    expect(await screen.findByTestId('job-form-error')).toHaveTextContent(
      'Validation failed: Record is stale (409)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'adminJobSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job save failed', {
      status: 409,
      requestId: 'req-job-update-1',
    });
    expect(onExitEdit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('adminJobLocation')).toHaveValue('Berlin');
  });

  it.each([400, 403])('shows server problem details in the %i toast', async (status) => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.createError = problemError('Denied or invalid', status, `req-job-${status}`);
    render(<JobForm />);
    fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    expect(await screen.findByTestId('job-form-error')).toHaveTextContent(
      `Validation failed: Denied or invalid (${status})`
    );
    expect(addToast).toHaveBeenCalledWith({
      message: 'Validation failed: Denied or invalid',
      type: 'error',
    });
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job save failed', {
      status,
      requestId: `req-job-${status}`,
    });
  });

  it('falls back to localized validation copy when a 400 body has no details', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.createError = { status: 400, data: {} };
    render(<JobForm />);
    fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'adminJobSave' }));

    const inlineError = `${i18n.t('errors.validation')} (400)`;
    expect(await screen.findByTestId('job-form-error')).toHaveTextContent(inlineError);
    expect(addToast).toHaveBeenCalledWith({
      message: i18n.t('errors.validation'),
      type: 'error',
    });
    expect(errorSpy).toHaveBeenCalledWith('[AdminJobs] job save failed', {
      status: 400,
      requestId: undefined,
    });
  });

  it('supports add/remove/reorder of description bullets', () => {
    render(<JobForm />);
    const addButtons = screen.getAllByRole('button', { name: 'adminJobAddBullet' });
    expect(addButtons).toHaveLength(2); // en + ru blocks

    const enBlock = screen.getByTestId('job-bullets-en');
    expect(within(enBlock).getAllByRole('textbox')).toHaveLength(1);

    fireEvent.click(addButtons[0] as HTMLElement);
    expect(within(enBlock).getAllByRole('textbox')).toHaveLength(2);

    const remove = within(enBlock).getAllByRole('button', {
      name: 'adminJobRemoveBullet',
    })[1] as HTMLElement;
    fireEvent.click(remove);
    expect(within(enBlock).getAllByRole('textbox')).toHaveLength(1);
  });

  // ---- WU-3: bullet editor kit restyle (SPEC R-6) -----------------------

  it('carries kit Paragraph classes on the bullet input (R-6 asChild path)', () => {
    render(<JobForm />);
    const enBlock = screen.getByTestId('job-bullets-en');
    const input = within(enBlock).getAllByRole('textbox')[0] as HTMLElement;
    expect(input).toHaveClass(/paragraph/);
    expect(input).toHaveAttribute('data-size', 'xs');
    expect(input).toHaveAttribute('data-theme', 'primary');
    expect(input).toHaveAttribute('data-align', 'left');
  });

  it('exposes IconButtons per bullet with the R-6 disabled matrix', () => {
    render(<JobForm />);
    const enBlock = screen.getByTestId('job-bullets-en');

    // Single bullet: every action is disabled (↑ first, ↓ last, × length<=1).
    const up = within(enBlock).getByRole('button', { name: 'adminJobBulletUp' });
    const down = within(enBlock).getByRole('button', { name: 'adminJobBulletDown' });
    const remove = within(enBlock).getByRole('button', { name: 'adminJobRemoveBullet' });
    expect(up).toBeDisabled();
    expect(down).toBeDisabled();
    expect(remove).toBeDisabled();
    expect(up).toHaveAttribute('data-testid', 'icon-button');

    fireEvent.click(within(enBlock).getByRole('button', { name: 'adminJobAddBullet' }));
    const ups = within(enBlock).getAllByRole('button', { name: 'adminJobBulletUp' });
    const downs = within(enBlock).getAllByRole('button', { name: 'adminJobBulletDown' });
    const removes = within(enBlock).getAllByRole('button', { name: 'adminJobRemoveBullet' });
    expect(ups[0]).toBeDisabled();
    expect(ups[1]).toBeEnabled();
    expect(downs[0]).toBeEnabled();
    expect(downs[1]).toBeDisabled();
    expect(removes[0]).toBeEnabled();
    expect(removes[1]).toBeEnabled();
  });

  it('moves a bullet up via the IconButtons without changing the wiring', () => {
    render(<JobForm job={EXISTING} />);
    const enBlock = screen.getByTestId('job-bullets-en');

    fireEvent.click(within(enBlock).getByRole('button', { name: 'adminJobAddBullet' }));
    const inputs = within(enBlock).getAllByRole('textbox');
    fireEvent.change(inputs[1] as HTMLElement, { target: { value: 'Second bullet' } });

    const ups = within(enBlock).getAllByRole('button', { name: 'adminJobBulletUp' });
    fireEvent.click(ups[1] as HTMLElement);

    const after = within(enBlock).getAllByRole('textbox');
    expect(after[0]).toHaveValue('Second bullet');
    expect(after[1]).toHaveValue('Built things');
  });

  it('supports the technologies chip editor (add + remove)', () => {
    render(<JobForm />);

    fireEvent.change(screen.getByLabelText('adminJobTechnologies'), {
      target: { value: 'TypeScript' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'adminJobAddTech' }));

    const chips = screen.getByTestId('job-tech-chips');
    expect(within(chips).getByText('TypeScript')).toBeInTheDocument();

    fireEvent.click(within(chips).getByRole('button', { name: 'adminJobRemoveTech-TypeScript' }));
    expect(within(chips).queryByText('TypeScript')).not.toBeInTheDocument();
  });
});
