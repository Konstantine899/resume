/* eslint-disable no-script-url */
// ============================================
// AdminContactPage — page-level real-store tests (E2 §4.5)
// ============================================
//
// The page is a thin composition (Section + ErrorBoundary + the feature
// form); these tests prove the wiring through the REAL storeReducers.
// The Contact document is server-backed: the store starts empty (null),
// `getContactContent` populates it via `api/executeQuery/fulfilled` and
// the `updateContactContent` mutation (`PUT /contact`) saves the full flat
// document. There is no localStorage hydration and no production seed.
// Harness: shared renderAdminPage — mock ONLY the mutation, react-redux
// dispatch (identity, so the captured initiate result is unwrapped without
// a network request), i18n (identity) and toasts.

import { PUBLIC_QUERY_SUBSCRIPTION_OPTIONS, type ContactContentDto } from '@/shared/api';
import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CONTACT_EMAIL } from '@/entities/ContactContent';
import { createContactSeed } from '@/features/AdminContact';
import { renderAdminPage, type AdminTestStore } from '@/shared/tests';
import { storeReducers } from '@/storeReducers';
import { AdminContactPage } from './AdminContactPage';

const mocks = vi.hoisted(() => ({
  initiate: vi.fn(),
  contactInitiate: vi.fn(),
  addToast: vi.fn(),
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        getContactContent: {
          ...actual.apiSlice.endpoints.getContactContent,
          initiate:
            mocks.contactInitiate as unknown as typeof actual.apiSlice.endpoints.getContactContent.initiate,
        },
        updateContactContent: {
          ...actual.apiSlice.endpoints.updateContactContent,
          initiate:
            mocks.initiate as unknown as typeof actual.apiSlice.endpoints.updateContactContent.initiate,
        },
      },
    },
  };
});

vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useDispatch: () => (action: unknown) => action,
  };
});

// Identity t(): raw keys in assertions.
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
  useToast: () => ({ addToast: mocks.addToast, removeToast: vi.fn() }),
}));

const SEED: ContactContentDto = createContactSeed();

const makeProblemError = (options?: {
  status?: number;
  title?: string;
  detail?: string;
  requestId?: string;
}) => {
  const status = options?.status ?? 422;
  return {
    status,
    data: {
      title: options?.title ?? 'Save failed',
      detail: options?.detail ?? 'Database unavailable',
      status,
    },
    meta: {
      response: new Response(null, {
        status,
        headers: { 'x-request-id': options?.requestId ?? 'req-page-email-1' },
      }),
    },
  };
};

const CONTACT_ARG = {
  endpointName: 'getContactContent',
  originalArgs: undefined,
  queryCacheKey: 'getContactContent(undefined)',
  type: 'query',
} as const;

const seedPending = (store: AdminTestStore, requestId = 'admin-contact-page-test') => {
  store.dispatch({
    type: 'api/executeQuery/pending',
    meta: {
      arg: CONTACT_ARG,
      requestId,
      requestStatus: 'pending',
      startedTimeStamp: Date.now(),
    },
  });
};

// Seed the contactContent read model and the query cache through the same
// pending → fulfilled actions the real getContactContent query produces.
// (RTK's query reducer only updates an EXISTING cache entry on fulfilled.)
const seedContact = (store: AdminTestStore, dto: ContactContentDto | null) => {
  const requestId = 'admin-contact-page-test';
  seedPending(store, requestId);
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: dto,
    meta: {
      arg: CONTACT_ARG,
      requestId,
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

const seedRejected = (store: AdminTestStore, requestId = 'admin-contact-page-rejected') => {
  seedPending(store, requestId);
  store.dispatch({
    type: 'api/executeQuery/rejected',
    error: { message: 'network error' },
    meta: {
      arg: CONTACT_ARG,
      requestId,
      requestStatus: 'rejected',
      rejectedWithValue: false,
      requestState: 'complete',
      aborted: false,
      condition: false,
    },
  });
};

const renderPage = (seeded?: ContactContentDto | null, queryStatus?: 'pending' | 'rejected') => {
  const store = configureStore({ reducer: storeReducers });
  if (queryStatus === 'pending') seedPending(store);
  else if (queryStatus === 'rejected') seedRejected(store);
  else if (seeded !== undefined) seedContact(store, seeded);
  renderAdminPage(<AdminContactPage />, { store });
  return store;
};

const emailInput = () => screen.getByLabelText('adminFieldEmail') as HTMLInputElement;
const expandButtons = () => screen.getAllByRole('button', { name: 'adminContactExpandGroup' });
const lastDto = (): ContactContentDto =>
  mocks.initiate.mock.calls[mocks.initiate.mock.calls.length - 1]?.[0] as ContactContentDto;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.initiate.mockImplementation((dto: ContactContentDto) => ({
    unwrap: () => Promise.resolve(dto),
  }));
  mocks.contactInitiate.mockReturnValue({ unwrap: () => Promise.resolve(null) });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('AdminContactPage (E2 §4.5: real store wiring)', () => {
  it('shows the loading skeleton for an uninitialized query — no editable editor', () => {
    renderPage();

    expect(screen.getByTestId('contact-editor-loading')).toBeInTheDocument();
    expect(screen.queryByLabelText('adminFieldEmail')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'contactSave' })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('table')).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: 'adminContactExpandGroup' })).toHaveLength(0);
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('shows the loading skeleton for a first-load pending query (no cached data) — no editable editor', () => {
    renderPage(undefined, 'pending');

    expect(screen.getByTestId('contact-editor-loading')).toBeInTheDocument();
    expect(screen.queryByLabelText('adminFieldEmail')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'contactSave' })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('table')).toHaveLength(0);
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('shows the load error with retry for a rejected query — no editable editor', () => {
    renderPage(undefined, 'rejected');

    expect(screen.getByTestId('contact-editor-load-error')).toBeInTheDocument();
    expect(screen.getByText('contactLoadError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'contactRetry' })).toBeInTheDocument();
    expect(screen.queryByLabelText('adminFieldEmail')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'contactSave' })).not.toBeInTheDocument();
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('retry re-initiates getContactContent with forceRefetch and public subscription options', () => {
    renderPage(undefined, 'rejected');

    fireEvent.click(screen.getByRole('button', { name: 'contactRetry' }));

    expect(mocks.contactInitiate).toHaveBeenCalledWith(undefined, {
      forceRefetch: true,
      subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
    });
  });

  it('keeps the editor and an open row-modal draft during a background pending refetch', () => {
    const store = renderPage(SEED);

    fireEvent.click(expandButtons()[0] as HTMLElement);
    fireEvent.click(screen.getByTestId('contact-add-texts'));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('adminContactRowEn'), {
      target: { value: 'Draft EN' },
    });

    act(() => {
      seedPending(store, 'admin-contact-page-refetch');
    });

    expect(screen.queryByTestId('contact-editor-loading')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-editor-load-error')).not.toBeInTheDocument();
    expect(emailInput()).toHaveValue(SEED.email);
    const reopenedDialog = screen.getByRole('dialog');
    expect(within(reopenedDialog).getByLabelText('adminContactRowEn')).toHaveValue('Draft EN');
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('keeps the loaded editor when a background refetch is rejected (cached data)', () => {
    const store = renderPage(SEED);

    act(() => {
      seedRejected(store, 'admin-contact-page-refetch');
    });

    expect(screen.queryByTestId('contact-editor-load-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-editor-loading')).not.toBeInTheDocument();
    expect(emailInput()).toHaveValue(SEED.email);
    expect(screen.getByRole('button', { name: 'contactSave' })).toBeDisabled();
    expect(expandButtons()).toHaveLength(3);
  });

  it('keeps the empty editor on a rejected refetch of a loaded null document', () => {
    const store = renderPage(null);

    act(() => {
      seedRejected(store, 'admin-contact-page-refetch');
    });

    expect(screen.queryByTestId('contact-editor-load-error')).not.toBeInTheDocument();
    expect(emailInput()).toHaveValue('');
    expect(expandButtons()).toHaveLength(3);
  });

  it('renders the Contact editor blank on a fulfilled null document — no seed, Save idle, cards collapsed', () => {
    const store = renderPage(null);

    expect(screen.getByTestId('admin-contact')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'adminContactTitle' })
    ).toBeInTheDocument();
    expect(screen.getByText('adminContactHint')).toBeInTheDocument();
    expect(emailInput()).toHaveValue('');
    expect(emailInput()).not.toHaveValue(CONTACT_EMAIL);
    expect(screen.getByRole('button', { name: 'contactSave' })).toBeDisabled();
    expect(screen.queryAllByRole('table')).toHaveLength(0);
    expect(expandButtons()).toHaveLength(3);

    fireEvent.click(expandButtons()[0] as HTMLElement);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByTestId(/^contact-edit-/)).not.toBeInTheDocument();
    expect(store.getState().contactContent).toBeNull();
  });

  it('prefills from the loaded DTO and hides unsafe social links', () => {
    renderPage({
      ...SEED,
      email: 'server@example.com',
      socialLinks: {
        github: SEED.socialLinks['github'] ?? { name: 'GitHub', href: 'https://github.com/x' },
        xss: { name: 'XSS', href: 'javascript:alert(1)' },
      },
    });

    expect(emailInput()).toHaveValue('server@example.com');
    fireEvent.click(expandButtons()[0] as HTMLElement);
    expect(screen.getByTestId('contact-edit-sending')).toBeInTheDocument();

    fireEvent.click(expandButtons()[1] as HTMLElement);
    expect(screen.getByText('GitHub')).toBeInTheDocument();
    expect(screen.queryByText('XSS')).not.toBeInTheDocument();
  });

  it('adds a texts row through the real store wiring and PUTs the full flat DTO', async () => {
    renderPage(SEED);

    fireEvent.click(expandButtons()[0] as HTMLElement);
    fireEvent.click(screen.getByTestId('contact-add-texts'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('adminContactAddRow')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('adminContactRowKey'), {
      target: { value: 'customRow' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowEn'), {
      target: { value: 'Hi' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowRu'), {
      target: { value: 'Привет' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'contactSave' }));

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.texts['customRow']).toEqual({ en: 'Hi', ru: 'Привет' });
    expect(dto.texts['sending']).toEqual(SEED.texts['sending']);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.email).toBe(SEED.email);
    expect(dto.socialLinks).toEqual(SEED.socialLinks);
    expect(dto).not.toHaveProperty('v');
    expect(dto).not.toHaveProperty('content');
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('adds a social row through the real store wiring and PUTs the full flat DTO', async () => {
    renderPage(SEED);

    // Third strip = socials (DOM order: texts, formTexts, socials).
    fireEvent.click(expandButtons()[2] as HTMLElement);
    fireEvent.click(screen.getByTestId('contact-add-socials'));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('adminContactRowKey'), {
      target: { value: 'website' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactSocialName'), {
      target: { value: 'Site' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactSocialUrl'), {
      target: { value: 'https://example.com' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'contactSave' }));

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.socialLinks['website']).toEqual({
      name: 'Site',
      href: 'https://example.com',
    });
    expect(dto.socialLinks['github']).toEqual(SEED.socialLinks['github']);
    expect(dto.texts).toEqual(SEED.texts);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.email).toBe(SEED.email);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('email save PUTs the full flat DTO with the trimmed address and toasts', async () => {
    renderPage(SEED);

    fireEvent.change(emailInput(), { target: { value: '  new@example.com  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'contactSave' }));

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.email).toBe('new@example.com');
    expect(dto.texts).toEqual(SEED.texts);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.socialLinks).toEqual(SEED.socialLinks);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'contactSave' })).toBeDisabled());
  });

  it('email save failure keeps the draft, shows RFC 7807 error, logs and toasts', async () => {
    const error = makeProblemError({
      status: 422,
      title: 'Save failed',
      detail: 'Database unavailable',
      requestId: 'req-page-email-1',
    });
    mocks.initiate.mockImplementation(() => ({
      unwrap: () => Promise.reject(error),
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderPage(SEED);

      fireEvent.change(emailInput(), { target: { value: 'other@example.com' } });
      fireEvent.click(screen.getByRole('button', { name: 'contactSave' }));

      await waitFor(() =>
        expect(screen.getByTestId('contact-editor-form-error')).toHaveTextContent(
          'Save failed: Database unavailable (422)'
        )
      );
      expect(errorSpy).toHaveBeenCalledWith('[AdminContact] contact email update failed', {
        status: 422,
        requestId: 'req-page-email-1',
      });
      expect(mocks.addToast).toHaveBeenCalledWith({
        message: 'contactSaveError',
        type: 'error',
      });
      expect(emailInput()).toHaveValue('other@example.com');
    } finally {
      errorSpy.mockRestore();
    }
  });
});
