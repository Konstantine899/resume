// AboutEditorList tests (E2 §4.6 server-backed About admin).
//
// The editor loads the whole document + version from admin GET /about
// (`getAboutContent`), validates the full document, and saves via a flat
// PUT /about (`updateAboutContent` with `expectedUpdatedAt`). Partial mock
// of `@/shared/api` keeps the real endpoints/reducer while replacing the two
// `initiate` fns; react-redux `useDispatch` is identity so the captured
// result is unwrapped without a network request.

import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TECHNOLOGIES_SEED } from '@/entities/Technology';
import type { AboutContentDto, ProblemDetails, UpdateAboutContentInput } from '@/shared/api';
import { renderAdminPage } from '@/shared/tests';
import { storeReducers } from '@/storeReducers';
import { AboutEditorList } from './AboutEditorList';
import { readCollapseState } from './lib/collapseState';

const h = vi.hoisted(() => ({
  getAboutInitiate: vi.fn(),
  updateAboutInitiate: vi.fn(),
  uploadPortrait: vi.fn(),
  addToast: vi.fn(),
  dispatch: (action: unknown) => action,
}));

const LOAD_DTO: AboutContentDto = {
  fullName: 'Ada Lovelace',
  descriptions: [{ en: 'Hello', ru: 'Привет' }],
  stats: { aboutStatYears: { en: '6+', ru: '6+' } },
  statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
  ctaLabel: { en: 'Hire', ru: 'Наймите' },
  portrait: '/media/portrait.webp',
  stack: ['react'],
  updatedAt: '2026-10-28T10:00:00.000Z',
};

const SAVED_DTO: AboutContentDto = {
  ...LOAD_DTO,
  fullName: 'Ada Byron',
  updatedAt: '2026-10-28T10:01:00.000Z',
};

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        getAboutContent: {
          ...actual.apiSlice.endpoints.getAboutContent,
          initiate:
            h.getAboutInitiate as unknown as typeof actual.apiSlice.endpoints.getAboutContent.initiate,
        },
        updateAboutContent: {
          ...actual.apiSlice.endpoints.updateAboutContent,
          initiate:
            h.updateAboutInitiate as unknown as typeof actual.apiSlice.endpoints.updateAboutContent.initiate,
        },
      },
    },
  };
});

vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useDispatch: () => h.dispatch,
  };
});

vi.mock('./lib/uploadPortrait', () => ({
  uploadPortrait: h.uploadPortrait,
}));

vi.mock('@/shared/ui/FileUpload', async () => {
  const React = await import('react');
  return {
    FileUpload: (props: { onFileSelect: (file: { blob: Blob; name: string }) => void }) =>
      React.createElement('input', {
        type: 'file',
        'data-testid': 'portrait-file-input',
        onChange: () => props.onFileSelect({ blob: new Blob(), name: 'portrait.png' }),
      }),
  };
});

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name !== undefined ? `${key}:${options.name}` : key,
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    isTransitioning: false,
  }),
}));

vi.mock('@/shared/lib/contexts/ToastContext', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/contexts/ToastContext')>()),
  useToast: () => ({ addToast: h.addToast, removeToast: vi.fn() }),
}));

const createAboutStore = () => {
  const store = configureStore({ reducer: storeReducers });
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: TECHNOLOGIES_SEED,
    meta: {
      arg: {
        endpointName: 'getTechnologies',
        originalArgs: undefined,
        queryCacheKey: 'getTechnologies(undefined)',
        type: 'query',
      },
      requestId: 'about-editor-list-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
  return store;
};

const renderAbout = (store = createAboutStore()) => renderAdminPage(<AboutEditorList />, { store });

const resolved = <T,>(value: T) => ({ unwrap: () => Promise.resolve(value), unsubscribe: vi.fn() });
const rejected = (error: unknown) => ({
  unwrap: () => Promise.reject(error),
  unsubscribe: vi.fn(),
});

const problemError = (options: {
  status?: number;
  title?: string;
  detail?: string;
  requestId?: string;
}) => {
  const status = options.status ?? 422;
  const data: ProblemDetails = {
    title: options.title ?? 'Save failed',
    detail: options.detail ?? 'Database unavailable',
    status,
  };
  return {
    status,
    data,
    meta: {
      response: new Response(null, {
        status,
        headers: { 'x-request-id': options.requestId ?? 'req-about-1' },
      }),
    },
  };
};

const waitReady = async () => {
  await screen.findByTestId('admin-about-card-main');
};

const mainCard = () => screen.getByTestId('admin-about-card-main');
const descriptionsCard = () => screen.getByTestId('admin-about-card-descriptions');
const technologiesCard = () => screen.getByTestId('admin-about-card-technologies');
const ctaCard = () => screen.getByTestId('admin-about-card-cta');

const expand = (section: string) =>
  fireEvent.click(screen.getByTestId(`admin-about-expand-${section}`));

const saveIn = (container: HTMLElement) =>
  fireEvent.click(within(container).getByRole('button', { name: 'aboutSave' }));

const lastUpdateInput = (): UpdateAboutContentInput =>
  h.updateAboutInitiate.mock.calls[
    h.updateAboutInitiate.mock.calls.length - 1
  ]?.[0] as UpdateAboutContentInput;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  h.getAboutInitiate.mockReturnValue(resolved(LOAD_DTO));
  h.updateAboutInitiate.mockImplementation((input: UpdateAboutContentInput) =>
    resolved({ ...LOAD_DTO, ...input, updatedAt: SAVED_DTO.updatedAt })
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('AboutEditorList: load gate (E2 §4.6)', () => {
  it('renders the header and a loading skeleton until admin GET /about settles', async () => {
    let resolveLoad: (value: AboutContentDto) => void = () => {};
    const pending = new Promise<AboutContentDto>((resolve) => {
      resolveLoad = resolve;
    });
    const unsubscribe = vi.fn();
    h.getAboutInitiate.mockReturnValueOnce({ unwrap: () => pending, unsubscribe });

    renderAbout();

    expect(screen.getByRole('heading', { level: 2, name: 'adminAboutTitle' })).toBeInTheDocument();
    expect(screen.getByText('adminAboutHint')).toBeInTheDocument();
    expect(screen.getByTestId('about-editor-loading')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryAllByTestId(/^admin-about-card-/)).toHaveLength(0);

    resolveLoad(LOAD_DTO);
    await waitReady();
    expect(screen.queryByTestId('about-editor-loading')).not.toBeInTheDocument();
    expect(screen.getAllByTestId(/^admin-about-card-/)).toHaveLength(5);
    expect(h.getAboutInitiate).toHaveBeenCalledWith(undefined, { forceRefetch: true });
    await waitFor(() => expect(unsubscribe).toHaveBeenCalled());
  });

  it('shows the load error with RFC 7807 message and retries via admin GET', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.getAboutInitiate
      .mockReturnValueOnce(
        rejected(
          problemError({
            status: 500,
            title: 'Boom',
            detail: 'Database down',
            requestId: 'req-load-1',
          })
        )
      )
      .mockReturnValueOnce(resolved(LOAD_DTO));

    renderAbout();

    const loadError = await screen.findByTestId('about-editor-load-error');
    expect(loadError).toHaveTextContent('Boom: Database down (500)');
    expect(screen.queryAllByTestId(/^admin-about-card-/)).toHaveLength(0);
    expect(errorSpy).toHaveBeenCalledWith('[AdminAbout] about load failed', {
      status: 500,
      requestId: 'req-load-1',
    });

    fireEvent.click(screen.getByRole('button', { name: 'aboutRetry' }));

    await waitReady();
    expect(h.getAboutInitiate).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('about-editor-load-error')).not.toBeInTheDocument();
  });

  it.each([null, {}, '', []])(
    'normalizes a null/204/empty admin payload %j to no document (no seed)',
    async (payload) => {
      h.getAboutInitiate.mockReturnValueOnce(resolved(payload));

      renderAbout();

      await waitFor(() =>
        expect(screen.queryByTestId('about-editor-loading')).not.toBeInTheDocument()
      );
      expect(screen.queryAllByTestId(/^admin-about-card-/)).toHaveLength(0);
      expect(screen.queryByRole('button', { name: 'aboutSave' })).not.toBeInTheDocument();
      expect(h.getAboutInitiate).toHaveBeenCalledTimes(1);
    }
  );

  it('disables every save path when the admin payload carries no version', async () => {
    const { updatedAt: _updatedAt, ...withoutVersion } = LOAD_DTO;
    void _updatedAt;
    h.getAboutInitiate.mockReturnValueOnce(resolved(withoutVersion));

    renderAbout();
    await waitReady();

    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'New Name' },
    });
    expect(within(mainCard()).getByRole('button', { name: 'aboutSave' })).toBeDisabled();
    expect(
      within(mainCard()).getByRole('button', { name: 'adminAboutPortraitEdit' })
    ).toBeDisabled();

    expand('descriptions');
    expect(
      within(descriptionsCard()).getByRole('button', { name: 'adminAboutAddRow' })
    ).toBeDisabled();
    expect(screen.getByTestId('admin-about-edit-description-0')).toBeDisabled();
    expect(screen.getByTestId('admin-about-delete-description-0')).toBeDisabled();

    expand('technologies');
    expect(
      within(technologiesCard()).getByRole('button', { name: 'adminAboutSelectTechnology' })
    ).toBeDisabled();

    expand('stats');
    expect(screen.getByTestId('admin-about-edit-stat-aboutStatYears')).toBeDisabled();
    expect(screen.getByTestId('admin-about-delete-stat-aboutStatYears')).toBeDisabled();

    expand('cta');
    expect(within(ctaCard()).getByRole('button', { name: 'adminAboutEditRow' })).toBeDisabled();
    expect(h.updateAboutInitiate).not.toHaveBeenCalled();
  });
});

describe('AboutEditorList: full-document PUT save (E2 §4.6)', () => {
  it('sends the flat document + expectedUpdatedAt, updates version from the response, and reuses it', async () => {
    const store = renderAbout();
    await waitReady();

    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Byron' },
    });
    saveIn(mainCard());

    await waitFor(() => expect(h.updateAboutInitiate).toHaveBeenCalledTimes(1));
    const first = lastUpdateInput();
    expect(first).toEqual({
      fullName: 'Ada Byron',
      descriptions: [{ en: 'Hello', ru: 'Привет' }],
      stats: { aboutStatYears: { en: '6+', ru: '6+' } },
      statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
      ctaLabel: { en: 'Hire', ru: 'Наймите' },
      portrait: '/media/portrait.webp',
      stack: ['react'],
      expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
    });
    expect(first).not.toHaveProperty('v');
    expect(first).not.toHaveProperty('content');
    expect(first).not.toHaveProperty('updatedAt');
    await waitFor(() =>
      expect(h.addToast).toHaveBeenCalledWith({ message: 'aboutSaved', type: 'success' })
    );
    expect(store.getState().aboutContent).toBeNull();

    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Again' },
    });
    saveIn(mainCard());

    await waitFor(() => expect(h.updateAboutInitiate).toHaveBeenCalledTimes(2));
    expect(lastUpdateInput().expectedUpdatedAt).toBe('2026-10-28T10:01:00.000Z');
    expect(lastUpdateInput().fullName).toBe('Ada Again');
  });

  it('refetches admin GET /about when the PUT response lacks updatedAt, then saves with the fresh version', async () => {
    const { updatedAt: _omitted, ...withoutVersion } = LOAD_DTO;
    void _omitted;
    h.updateAboutInitiate.mockReturnValueOnce(resolved(withoutVersion));
    const refreshUnsubscribe = vi.fn();
    h.getAboutInitiate.mockReturnValueOnce(resolved(LOAD_DTO)).mockReturnValueOnce({
      unwrap: () => Promise.resolve({ ...LOAD_DTO, updatedAt: '2026-10-28T11:00:00.000Z' }),
      unsubscribe: refreshUnsubscribe,
    });

    renderAbout();
    await waitReady();

    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Byron' },
    });
    saveIn(mainCard());

    await waitFor(() => expect(h.getAboutInitiate).toHaveBeenCalledTimes(2));
    expect(h.getAboutInitiate).toHaveBeenLastCalledWith(undefined, { forceRefetch: true });
    await waitFor(() => expect(h.addToast).toHaveBeenCalled());
    await waitFor(() => expect(refreshUnsubscribe).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Again' },
    });
    saveIn(mainCard());

    await waitFor(() => expect(h.updateAboutInitiate).toHaveBeenCalledTimes(2));
    expect(lastUpdateInput().expectedUpdatedAt).toBe('2026-10-28T11:00:00.000Z');
  });

  it('shows an error and keeps the form open when the PUT lacks updatedAt and the version refresh fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { updatedAt: _omitted, ...withoutVersion } = LOAD_DTO;
    void _omitted;
    h.updateAboutInitiate.mockReturnValueOnce(resolved(withoutVersion));
    h.getAboutInitiate
      .mockReturnValueOnce(resolved(LOAD_DTO))
      .mockReturnValueOnce(
        rejected(
          problemError({ status: 500, title: 'Boom', detail: 'Database down', requestId: 'req-r' })
        )
      );

    renderAbout();
    await waitReady();

    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Byron' },
    });
    saveIn(mainCard());

    const error = await screen.findByTestId('about-editor-form-error');
    expect(error).toHaveTextContent('aboutVersionRefreshError');
    expect(h.addToast).toHaveBeenCalledWith({
      message: 'aboutVersionRefreshError',
      type: 'error',
    });
    expect(h.addToast).not.toHaveBeenCalledWith({ message: 'aboutSaved', type: 'success' });
    expect(h.getAboutInitiate).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledWith('[AdminAbout] about version refresh failed', {
      status: 500,
      requestId: 'req-r',
    });
  });

  it('does not toast or surface an error when the version refresh settles after unmount', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { updatedAt: _omitted, ...withoutVersion } = LOAD_DTO;
    void _omitted;
    h.updateAboutInitiate.mockReturnValueOnce(resolved(withoutVersion));
    let resolveRefresh: (value: AboutContentDto) => void = () => {};
    const pendingRefresh = new Promise<AboutContentDto>((resolve) => {
      resolveRefresh = resolve;
    });
    const refreshUnsubscribe = vi.fn();
    h.getAboutInitiate
      .mockReturnValueOnce(resolved(LOAD_DTO))
      .mockReturnValueOnce({ unwrap: () => pendingRefresh, unsubscribe: refreshUnsubscribe });

    renderAbout();
    await waitReady();

    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Byron' },
    });
    saveIn(mainCard());

    await waitFor(() => expect(h.getAboutInitiate).toHaveBeenCalledTimes(2));
    cleanup();
    resolveRefresh({ ...LOAD_DTO, updatedAt: '2026-10-28T11:00:00.000Z' });

    await waitFor(() => expect(refreshUnsubscribe).toHaveBeenCalled());
    expect(h.addToast).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('saves the stack draft from content as a full-document PUT', async () => {
    renderAbout();
    await waitReady();

    expand('technologies');
    expect(within(technologiesCard()).getByText('react')).toBeInTheDocument();

    fireEvent.click(
      within(technologiesCard()).getByRole('button', { name: 'adminAboutSelectTechnology' })
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'python' } });
    saveIn(dialog);

    await waitFor(() => expect(h.updateAboutInitiate).toHaveBeenCalledTimes(1));
    expect(lastUpdateInput().stack).toEqual(['react', 'python']);
    expect(lastUpdateInput().expectedUpdatedAt).toBe('2026-10-28T10:00:00.000Z');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('AboutEditorList: failure handling', () => {
  it.each(['permission-denied', 'root-missing'] as const)(
    'surfaces a portrait upload %s failure as an alert in the avatar modal',
    async (reason) => {
      h.uploadPortrait.mockResolvedValueOnce({ ok: false, reason });

      renderAbout();
      await waitReady();
      expand('main');
      fireEvent.click(within(mainCard()).getByRole('button', { name: 'adminAboutPortraitEdit' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByTestId('portrait-file-input'));

      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent('adminAboutPortraitSaveError');
      expect(h.uploadPortrait).toHaveBeenCalledTimes(1);
    }
  );

  it('shows a stale-version hint on 409, keeps the modal open, logs request id and toasts error', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const conflict = problemError({
      status: 409,
      title: 'Conflict',
      detail: 'Version mismatch',
      requestId: 'req-409',
    });
    h.updateAboutInitiate.mockReturnValue(rejected(conflict));

    renderAbout();
    await waitReady();
    expand('descriptions');
    fireEvent.click(screen.getByTestId('admin-about-edit-description-0'));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText('aboutFieldDescriptions · EN'), {
      target: { value: 'Updated pitch' },
    });
    saveIn(dialog);

    const error = await screen.findByTestId('about-field-form-error');
    expect(error).toHaveTextContent('Conflict: Version mismatch (409) — aboutStaleError');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('aboutFieldDescriptions · EN')).toHaveValue(
      'Updated pitch'
    );
    expect(h.addToast).toHaveBeenCalledWith({ message: 'aboutSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminAbout] about save failed', {
      status: 409,
      requestId: 'req-409',
    });
  });

  it('surfaces editor-level failures inline and keeps the input', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.updateAboutInitiate.mockReturnValue(
      rejected(
        problemError({
          status: 422,
          title: 'Invalid',
          detail: 'Bad document',
          requestId: 'req-422',
        })
      )
    );

    renderAbout();
    await waitReady();
    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Byron' },
    });
    saveIn(mainCard());

    const error = await screen.findByTestId('about-editor-form-error');
    expect(error).toHaveTextContent('Invalid: Bad document (422)');
    expect(screen.getByLabelText('aboutFieldFullName')).toHaveValue('Ada Byron');
    expect(h.addToast).toHaveBeenCalledWith({ message: 'aboutSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminAbout] about save failed', {
      status: 422,
      requestId: 'req-422',
    });
  });

  it('surfaces add-row failures in the open modal', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.updateAboutInitiate.mockReturnValue(
      rejected(
        problemError({
          status: 500,
          title: 'Boom',
          detail: 'Write failed',
          requestId: 'req-row',
        })
      )
    );

    renderAbout();
    await waitReady();
    expand('descriptions');
    fireEvent.click(within(descriptionsCard()).getByRole('button', { name: 'adminAboutAddRow' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText('aboutFieldDescriptions 2 · EN'), {
      target: { value: 'Second pitch' },
    });
    fireEvent.change(within(dialog).getByLabelText('aboutFieldDescriptions 2 · RU'), {
      target: { value: 'Второй абзац' },
    });
    saveIn(dialog);

    const error = await screen.findByTestId('about-row-form-error');
    expect(error).toHaveTextContent('Boom: Write failed (500)');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(h.addToast).toHaveBeenCalledWith({ message: 'aboutSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminAbout] about save failed', {
      status: 500,
      requestId: 'req-row',
    });
  });
});

describe('AboutEditorList: success + no local persistence', () => {
  it('closes the field modal on success with a success toast', async () => {
    renderAbout();
    await waitReady();
    expand('descriptions');
    fireEvent.click(screen.getByTestId('admin-about-edit-description-0'));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText('aboutFieldDescriptions · EN'), {
      target: { value: 'Updated pitch' },
    });
    saveIn(dialog);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(h.addToast).toHaveBeenCalledWith({ message: 'aboutSaved', type: 'success' });
    expect(lastUpdateInput().descriptions).toEqual([{ en: 'Updated pitch', ru: 'Привет' }]);
  });

  it('never writes content to localStorage or calls a portrait/media mutation', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    renderAbout();
    await waitReady();
    expand('main');
    fireEvent.change(screen.getByLabelText('aboutFieldFullName'), {
      target: { value: 'Ada Byron' },
    });
    saveIn(mainCard());
    await waitFor(() => expect(h.addToast).toHaveBeenCalled());

    const writtenKeys = setItem.mock.calls.map(([key]) => key);
    expect(writtenKeys.every((key) => key === 'admin-about:collapsed')).toBe(true);
    expect(localStorage.getItem('resume.about.content')).toBeNull();
    expect(localStorage.getItem('admin-about:collapsed')).not.toBeNull();
  });
});

describe('AboutEditorList: collapse UI preference', () => {
  it('renders five collapsed cards by default', async () => {
    renderAbout();
    await waitReady();

    expect(screen.getAllByTestId(/^admin-about-card-/)).toHaveLength(5);
    expect(screen.getAllByRole('button', { name: 'adminAboutExpandTable' })).toHaveLength(5);
  });

  it('persists collapse state to localStorage under its own key', async () => {
    renderAbout();
    await waitReady();

    expand('main');
    const minus = screen.getByTestId('admin-about-collapse-main');
    expect(minus).toHaveAttribute('aria-expanded', 'true');
    const parsed = JSON.parse(localStorage.getItem('admin-about:collapsed') as string);
    expect(parsed.version).toBe(1);
    expect(parsed.collapsed.main).toBe(false);
  });

  it('restores persisted collapsed sections and resets on version mismatch', async () => {
    localStorage.setItem(
      'admin-about:collapsed',
      JSON.stringify({ version: 1, collapsed: { main: false, cta: false } })
    );
    renderAbout();
    await waitReady();
    expect(screen.getByTestId('admin-about-collapse-main')).toBeInTheDocument();
    expect(screen.getByTestId('admin-about-collapse-cta')).toBeInTheDocument();

    localStorage.setItem(
      'admin-about:collapsed',
      JSON.stringify({ version: 999, collapsed: { main: false } })
    );
    expect(readCollapseState().main).toBe(true);
  });

  it('does not crash when localStorage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderAbout();
    await waitReady();
    expect(screen.getAllByTestId(/^admin-about-card-/)).toHaveLength(5);
  });
});
