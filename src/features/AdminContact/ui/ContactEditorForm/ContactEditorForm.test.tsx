/* eslint-disable no-script-url */
// ============================================
// ContactEditorForm tests (contact-rows-crud R-3..R-6, E2 §4.5)
// ============================================
//
// Server-backed admin surface: every save dispatches the full flat
// document through the RTK Query `updateContactContent` mutation
// (`PUT /contact`). Tests capture the mutation payload, verify failure
// keeps the modal open with the RFC 7807 message and request-id log,
// and prove null/empty documents start blank (never the seed).

import { adaptContactContent, type ContactContent } from '@/entities/ContactContent';
import { CONTACT_EMAIL } from '@/entities/ContactContent';
import type { ContactContentDto } from '@/shared/api';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createContactSeed } from '../../model/services/seed';
import { ContactEditorForm, type ContactEditorQueryStatus } from './ContactEditorForm';

const mocks = vi.hoisted(() => ({
  state: {
    contactContent: null as ContactContent | null,
  },
  initiate: vi.fn(),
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

const SEED = createContactSeed();

const makeProblemError = (options?: {
  status?: number;
  title?: string;
  detail?: string;
  requestId?: string;
}) => {
  const status = options?.status ?? 409;
  return {
    status,
    data: {
      title: options?.title ?? 'Conflict',
      detail: options?.detail ?? 'Row already exists',
      status,
    },
    meta: {
      response: new Response(null, {
        status,
        headers: { 'x-request-id': options?.requestId ?? 'req-editor-1' },
      }),
    },
  };
};

type RenderOverrides = {
  content?: ContactContent | null;
  queryStatus?: ContactEditorQueryStatus;
  onRetry?: () => void;
};

// The form is prop-driven (E2 §4.5 Design C): render with an explicit query
// status instead of mocking the module-scoped RTK Query selector.
const renderForm = ({
  content = mocks.state.contactContent,
  queryStatus = 'fulfilled',
  onRetry,
}: RenderOverrides = {}) =>
  render(<ContactEditorForm content={content} queryStatus={queryStatus} onRetry={onRetry} />);

const expandGroup = (index: number) => {
  const strips = screen.getAllByRole('button', { name: 'adminContactExpandGroup' });
  fireEvent.click(strips[index] as HTMLElement);
};

const emailInput = () => screen.getByLabelText('adminFieldEmail') as HTMLInputElement;
const emailSave = () => screen.getByRole('button', { name: 'contactSave' });
const lastDto = (): ContactContentDto =>
  mocks.initiate.mock.calls[mocks.initiate.mock.calls.length - 1]?.[0] as ContactContentDto;

const dialogSave = () =>
  within(screen.getByRole('dialog')).getByRole('button', { name: 'contactSave' });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state.contactContent = SEED;
  mocks.initiate.mockImplementation((dto: ContactContentDto) => ({
    unwrap: () => Promise.resolve(dto),
  }));
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('ContactEditorForm: query load gate (E2 §4.5)', () => {
  it.each(['uninitialized', 'pending'] as const)(
    'shows the loading skeleton for a first-load %s query (no successful load yet) — no editor and no PUT',
    (status) => {
      mocks.state.contactContent = null;
      renderForm({ queryStatus: status });

      expect(screen.getByTestId('contact-editor-loading')).toBeInTheDocument();
      expect(screen.queryByLabelText('adminFieldEmail')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'contactSave' })).not.toBeInTheDocument();
      expect(screen.queryAllByRole('button', { name: 'adminContactExpandGroup' })).toHaveLength(0);
      expect(screen.queryAllByRole('table')).toHaveLength(0);
      expect(mocks.initiate).not.toHaveBeenCalled();
    }
  );

  it('does not open the editor for a pending first load even if content is present', () => {
    // The page maps a background refetch of cached data to `fulfilled`; a
    // literal `pending` prop therefore means "no successful load yet".
    renderForm({ queryStatus: 'pending' });

    expect(screen.getByTestId('contact-editor-loading')).toBeInTheDocument();
    expect(screen.queryByLabelText('adminFieldEmail')).not.toBeInTheDocument();
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('shows the load error with retry for a rejected query — no editable editor and no PUT', () => {
    mocks.state.contactContent = null;
    const onRetry = vi.fn();
    renderForm({ queryStatus: 'rejected', onRetry });

    expect(screen.getByTestId('contact-editor-load-error')).toBeInTheDocument();
    expect(screen.getByText('contactLoadError')).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: 'contactRetry' });
    expect(retry).toBeInTheDocument();
    expect(screen.queryByLabelText('adminFieldEmail')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'contactSave' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-editor-form-error')).not.toBeInTheDocument();
    expect(mocks.initiate).not.toHaveBeenCalled();

    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('starts blank on a fulfilled null document and saves a valid email', async () => {
    mocks.state.contactContent = null;
    renderForm();

    expect(emailInput()).toHaveValue('');
    expect(emailSave()).toBeDisabled();

    fireEvent.change(emailInput(), { target: { value: 'new@example.com' } });
    fireEvent.click(emailSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    expect(lastDto()).toEqual({
      email: 'new@example.com',
      texts: {},
      formTexts: {},
      socialLinks: {},
    });
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
  });

  it('prefills the editor from fulfilled content', () => {
    const doc: ContactContent = { ...SEED, email: 'owner@example.com' };
    mocks.state.contactContent = doc;
    renderForm();

    expect(emailInput()).toHaveValue('owner@example.com');
    expect(emailSave()).toBeDisabled();
    expandGroup(0);
    expect(screen.getByText('contactDescription')).toBeInTheDocument();
  });
});

describe('ContactEditorForm: collapsed cards (R-3)', () => {
  it('renders intro + email + three collapsed cards and NO tables', () => {
    renderForm();

    expect(
      screen.getByRole('heading', { level: 2, name: 'adminContactTitle' })
    ).toBeInTheDocument();
    expect(screen.getByText('adminContactHint')).toBeInTheDocument();
    expect(emailInput()).toHaveValue(SEED.email);
    expect(emailSave()).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'adminContactExpandGroup' })).toHaveLength(3);
    expect(screen.getByTestId('contact-caption-texts')).toBeInTheDocument();
    expect(screen.getByTestId('contact-caption-formTexts')).toBeInTheDocument();
    expect(screen.getByTestId('contact-caption-socials')).toBeInTheDocument();
    expect(screen.queryAllByRole('table')).toHaveLength(0);
    expect(screen.queryByTestId('contact-reset-texts')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-reset-formTexts')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-reset-socials')).not.toBeInTheDocument();
  });

  it('starts a null server document blank — no seed email, rows or socials', () => {
    mocks.state.contactContent = null;
    renderForm();

    expect(emailInput()).toHaveValue('');
    expect(emailInput()).not.toHaveValue(CONTACT_EMAIL);
    expandGroup(0);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByTestId(/^contact-edit-/)).not.toBeInTheDocument();
    expect(screen.queryByTestId(/^contact-delete-/)).not.toBeInTheDocument();

    // After the texts group expands, the remaining strips are [formTexts, socials].
    expandGroup(1);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('does not seed an empty server document', () => {
    mocks.state.contactContent = { email: '', texts: {}, formTexts: {}, socialLinks: {} };
    renderForm();

    expect(emailInput()).toHaveValue('');
    expandGroup(0);
    expect(screen.queryByTestId(/^contact-edit-/)).not.toBeInTheDocument();
    expandGroup(1);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('expands a group into a table and collapses back (ARA roundtrip)', () => {
    renderForm();

    expandGroup(0);
    expect(screen.getByRole('table')).toBeInTheDocument();
    const collapse = screen.getByRole('button', { name: 'adminContactCollapseGroup' });
    expect(collapse).toHaveAttribute('aria-expanded', 'false');
    expect(collapse).toHaveAttribute('aria-controls', 'contact-group-content-texts');

    fireEvent.click(collapse);
    expect(screen.queryAllByRole('table')).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: 'adminContactExpandGroup' })).toHaveLength(3);
  });
});

describe('ContactEditorForm: table rows (R-4)', () => {
  it('renders the texts table as plain strings — zero inputs in cells', () => {
    renderForm();
    expandGroup(0);

    const table = screen.getByRole('table');
    expect(table.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(screen.getAllByRole('row')).toHaveLength(Object.keys(SEED.texts).length + 1);
    expect(screen.getByText('contactDescription')).toBeInTheDocument();
  });

  it('renders the formTexts table', () => {
    renderForm();
    expandGroup(1);

    expect(screen.getAllByRole('row')).toHaveLength(Object.keys(SEED.formTexts).length + 1);
  });

  it('puts Pencil + Trash2 in the SAME actions cell', () => {
    renderForm();
    expandGroup(0);

    for (const key of ['sending', 'contactDescription']) {
      expect(screen.getByTestId(`contact-edit-${key}`)).toBeInTheDocument();
      expect(screen.getByTestId(`contact-delete-${key}`)).toBeInTheDocument();
    }
    expect(screen.getByTestId('contact-edit-sending').closest('td')).toBe(
      screen.getByTestId('contact-delete-sending').closest('td')
    );
  });
});

describe('ContactEditorForm: row modal (R-5, E2 §4.5)', () => {
  it('row edit opens the modal prefilled; save PUTs the full flat document and exits', async () => {
    renderForm();
    expandGroup(0);

    fireEvent.click(screen.getByTestId('contact-edit-sending'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('adminContactEditRow')).toBeInTheDocument();
    expect(within(dialog).getByText('adminFieldTexts')).toBeInTheDocument();
    const keyField = within(dialog).getByLabelText('adminContactRowKey') as HTMLInputElement;
    expect(keyField).toHaveValue('sending');
    expect(keyField).toHaveAttribute('readonly');

    fireEvent.change(within(dialog).getByLabelText('adminContactRowEn'), {
      target: { value: 'Updated EN' },
    });
    fireEvent.click(dialogSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.texts['sending']).toEqual({
      en: 'Updated EN',
      ru: SEED.texts['sending']?.ru,
    });
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.email).toBe(SEED.email);
    expect(dto).not.toHaveProperty('v');
    expect(dto).not.toHaveProperty('content');
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('add row appends a custom row to the target table only', async () => {
    renderForm();
    expandGroup(0);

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
    fireEvent.click(dialogSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.texts['customRow']).toEqual({ en: 'Hi', ru: 'Привет' });
    expect(dto.texts['sending']).toEqual(SEED.texts['sending']);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('add row on a null document is blocked by the empty email (no PUT)', async () => {
    mocks.state.contactContent = null;
    renderForm();
    expandGroup(0);

    fireEvent.click(screen.getByTestId('contact-add-texts'));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('adminContactRowKey'), {
      target: { value: 'customRow' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowEn'), {
      target: { value: 'Hi' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowRu'), {
      target: { value: 'Привет' },
    });
    fireEvent.click(dialogSave());

    await waitFor(() =>
      expect(within(dialog).getByTestId('contact-row-form-error')).toHaveTextContent(
        'contactEmailInvalid'
      )
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('a duplicate key is blocked inside the add modal without a request', async () => {
    renderForm();
    expandGroup(0);

    fireEvent.click(screen.getByTestId('contact-add-texts'));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('adminContactRowKey'), {
      target: { value: 'sending' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowEn'), {
      target: { value: 'Hi' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowRu'), {
      target: { value: 'Привет' },
    });
    fireEvent.click(dialogSave());

    await waitFor(() =>
      expect(within(dialog).getByText('adminContactRowKeyExists')).toBeInTheDocument()
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('add modal for formTexts targets the formTexts table', async () => {
    renderForm();
    expandGroup(1);

    fireEvent.click(screen.getByTestId('contact-add-formTexts'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('adminFieldFormTexts')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('adminContactRowEn')).toHaveAttribute('maxlength', '120');
    fireEvent.change(within(dialog).getByLabelText('adminContactRowKey'), {
      target: { value: 'customToast' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowEn'), {
      target: { value: 'Toast' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactRowRu'), {
      target: { value: 'Тост' },
    });
    fireEvent.click(dialogSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.formTexts['customToast']).toEqual({ en: 'Toast', ru: 'Тост' });
    expect(dto.texts).toEqual(SEED.texts);
  });
});

describe('ContactEditorForm: confirmations (R-6, E2 §4.5)', () => {
  it('delete opens a named confirm with Cancel focused; Cancel sends nothing', async () => {
    renderForm();
    expandGroup(0);

    fireEvent.click(screen.getByTestId('contact-delete-sending'));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'adminContactDeleteRow' })
    ).toBeInTheDocument();
    expect(within(dialog).getByText('adminContactDeleteRowName')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(dialog).getByRole('button', { name: 'contactCancel' })
      )
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'contactCancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('delete confirm PUTs the full document without that row only', async () => {
    renderForm();
    expandGroup(0);

    fireEvent.click(screen.getByTestId('contact-delete-sending'));
    fireEvent.click(within(screen.getByRole('dialog')).getByTestId('contact-delete-confirm'));

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.texts['sending']).toBeUndefined();
    expect(Object.keys(dto.texts)).toHaveLength(Object.keys(SEED.texts).length - 1);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('delete confirm is blocked by an empty email and sends no PUT', async () => {
    mocks.state.contactContent = {
      email: '',
      texts: { sending: { en: 'Sending', ru: 'Отправка' } },
      formTexts: {},
      socialLinks: {},
    };
    renderForm();
    expandGroup(0);

    fireEvent.click(screen.getByTestId('contact-delete-sending'));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByTestId('contact-delete-confirm'));

    await waitFor(() =>
      expect(within(dialog).getByTestId('contact-editor-form-error')).toHaveTextContent(
        'contactEmailInvalid'
      )
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('delete failure keeps the confirm modal open with RFC 7807 error, log and toast', async () => {
    const error = makeProblemError({
      status: 409,
      title: 'Delete failed',
      detail: 'Row is in use',
      requestId: 'req-del-1',
    });
    mocks.initiate.mockImplementation(() => ({
      unwrap: () => Promise.reject(error),
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderForm();
      expandGroup(0);

      fireEvent.click(screen.getByTestId('contact-delete-sending'));
      const dialog = screen.getByRole('dialog');
      fireEvent.click(within(dialog).getByTestId('contact-delete-confirm'));

      await waitFor(() =>
        expect(within(dialog).getByTestId('contact-editor-form-error')).toHaveTextContent(
          'Delete failed: Row is in use (409)'
        )
      );
      expect(errorSpy).toHaveBeenCalledWith('[AdminContact] texts row delete failed', {
        status: 409,
        requestId: 'req-del-1',
      });
      expect(mocks.addToast).toHaveBeenCalledWith({
        message: 'contactSaveError',
        type: 'error',
      });
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('has no reset-to-seed controls on any card', () => {
    renderForm();
    expandGroup(0);
    // After the texts group expands, the remaining strips are [formTexts, socials].
    expandGroup(1);

    expect(screen.queryByTestId('contact-reset-texts')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-reset-formTexts')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-reset-socials')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-reset-confirm')).not.toBeInTheDocument();
  });
});

describe('ContactEditorForm: socials card CRUD (contact-social-crud R-5)', () => {
  it('renders the server social rows with ghost links and per-row actions', () => {
    renderForm();
    expandGroup(2);

    expect(screen.getAllByRole('row')).toHaveLength(Object.keys(SEED.socialLinks).length + 1);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(Object.keys(SEED.socialLinks).length);
    for (const link of links) {
      expect(link.className).toContain('ghost');
    }
    expect(screen.getByTestId('contact-edit-socials-github')).toBeInTheDocument();
    expect(screen.getByTestId('contact-delete-socials-github')).toBeInTheDocument();
    expect(screen.getByTestId('contact-actions-socials')).toBeInTheDocument();
    expect(screen.getByTestId('contact-add-socials')).toBeInTheDocument();
    expect(screen.queryByTestId('contact-reset-socials')).not.toBeInTheDocument();
  });

  it('hides unsafe social links from the admin table', () => {
    // Store ingestion adapts the flat DTO and filters unsafe hrefs.
    mocks.state.contactContent = adaptContactContent({
      ...SEED,
      socialLinks: {
        github: SEED.socialLinks['github'] ?? { name: 'GitHub', href: 'https://github.com/x' },
        xss: { name: 'XSS', href: 'javascript:alert(1)' },
      },
    });
    renderForm();
    expandGroup(2);

    expect(screen.getByText('GitHub')).toBeInTheDocument();
    expect(screen.queryByText('XSS')).not.toBeInTheDocument();
  });

  it('add row: the modal form PUTs the full document with the new social row', async () => {
    renderForm();
    expandGroup(2);

    fireEvent.click(screen.getByTestId('contact-add-socials'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('adminContactAddRow')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('adminContactRowKey'), {
      target: { value: 'website' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactSocialName'), {
      target: { value: 'Site' },
    });
    fireEvent.change(within(dialog).getByLabelText('adminContactSocialUrl'), {
      target: { value: 'https://example.com' },
    });
    fireEvent.click(dialogSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.socialLinks['website']).toEqual({
      name: 'Site',
      href: 'https://example.com',
    });
    expect(dto.texts).toEqual(SEED.texts);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('edit row opens prefilled with read-only key and saves through PUT', async () => {
    renderForm();
    expandGroup(2);

    fireEvent.click(screen.getByTestId('contact-edit-socials-github'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('adminContactEditRow')).toBeInTheDocument();
    const keyField = within(dialog).getByLabelText('adminContactRowKey') as HTMLInputElement;
    expect(keyField).toHaveValue('github');
    expect(keyField).toHaveAttribute('readonly');

    fireEvent.change(within(dialog).getByLabelText('adminContactSocialName'), {
      target: { value: 'GH' },
    });
    fireEvent.click(dialogSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    expect(lastDto().socialLinks['github']).toEqual({
      ...SEED.socialLinks['github'],
      name: 'GH',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('delete row: the confirm removes ONLY that social row', async () => {
    renderForm();
    expandGroup(2);

    fireEvent.click(screen.getByTestId('contact-delete-socials-github'));
    fireEvent.click(within(screen.getByRole('dialog')).getByTestId('contact-delete-confirm'));

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.socialLinks['github']).toBeUndefined();
    expect(Object.keys(dto.socialLinks)).toEqual(
      Object.keys(SEED.socialLinks).filter((key) => key !== 'github')
    );
    expect(dto.texts).toEqual(SEED.texts);
  });

  it('social delete failure keeps the modal open and logs the request id', async () => {
    const error = makeProblemError({
      status: 500,
      title: 'Server error',
      detail: 'Try later',
      requestId: 'req-social-del',
    });
    mocks.initiate.mockImplementation(() => ({
      unwrap: () => Promise.reject(error),
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderForm();
      expandGroup(2);

      fireEvent.click(screen.getByTestId('contact-delete-socials-github'));
      const dialog = screen.getByRole('dialog');
      fireEvent.click(within(dialog).getByTestId('contact-delete-confirm'));

      await waitFor(() =>
        expect(within(dialog).getByTestId('contact-editor-form-error')).toHaveTextContent(
          'Server error: Try later (500)'
        )
      );
      expect(errorSpy).toHaveBeenCalledWith('[AdminContact] socials row delete failed', {
        status: 500,
        requestId: 'req-social-del',
      });
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('ContactEditorForm: email field (D6, E2 §4.5)', () => {
  it('Save is disabled while pristine and on an invalid address', () => {
    renderForm();

    expect(emailSave()).toBeDisabled();

    fireEvent.change(emailInput(), { target: { value: 'not-an-email' } });
    expect(screen.getByText('contactEmailInvalid')).toBeInTheDocument();
    expect(emailSave()).toBeDisabled();

    fireEvent.change(emailInput(), { target: { value: 'other@example.com' } });
    expect(screen.queryByText('contactEmailInvalid')).not.toBeInTheDocument();
    expect(emailSave()).toBeEnabled();
  });

  it('valid save PUTs the full flat document with the trimmed email', async () => {
    renderForm();

    fireEvent.change(emailInput(), { target: { value: '  other@example.com  ' } });
    fireEvent.click(emailSave());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.email).toBe('other@example.com');
    expect(dto.texts).toEqual(SEED.texts);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.socialLinks).toEqual(SEED.socialLinks);
    expect(dto).not.toHaveProperty('v');
    expect(dto).not.toHaveProperty('content');
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(emailSave()).toBeDisabled());
  });

  it('save failure keeps the draft, shows RFC 7807 error, logs and toasts', async () => {
    const error = makeProblemError({
      status: 422,
      title: 'Save failed',
      detail: 'Database unavailable',
      requestId: 'req-email-1',
    });
    mocks.initiate.mockImplementation(() => ({
      unwrap: () => Promise.reject(error),
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderForm();

      fireEvent.change(emailInput(), { target: { value: 'other@example.com' } });
      fireEvent.click(emailSave());

      await waitFor(() =>
        expect(screen.getByTestId('contact-editor-form-error')).toHaveTextContent(
          'Save failed: Database unavailable (422)'
        )
      );
      expect(errorSpy).toHaveBeenCalledWith('[AdminContact] contact email update failed', {
        status: 422,
        requestId: 'req-email-1',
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
