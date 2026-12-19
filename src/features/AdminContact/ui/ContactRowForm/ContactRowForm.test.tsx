// ============================================
// ContactRowForm tests (E2 §4.5 server-backed per-row modal)
// ============================================
//
// The per-row modal form: add mode (key + EN + RU) and edit mode (key
// read-only, values prefilled). A save sends the full flat document through
// the RTK Query `updateContactContent` mutation (`PUT /contact`); there is
// no localStorage and no local slice write. Validation errors surface as
// i18n keys; a failed mutation keeps the form open with the RFC 7807
// message (`contact-row-form-error`), logs the request id and toasts
// `contactSaveError`.

import type { ContactContentDto } from '@/shared/api';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createContactSeed } from '../../model/services/seed';
import { ContactRowForm } from './ContactRowForm';

const mocks = vi.hoisted(() => ({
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

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
// Rendered options as `${key}:${value}` (the value-max error interpolates
// { max } — ProjectCard.test parity).
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: Record<string, string | number>) =>
      options && Object.keys(options).length > 0 ? `${key}:${Object.values(options)[0]}` : key,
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
        headers: { 'x-request-id': options?.requestId ?? 'req-row-1' },
      }),
    },
  };
};

const renderForm = (
  props: Partial<Parameters<typeof ContactRowForm>[0]> = {},
  exitSpy: () => void = vi.fn()
) => {
  const merged = {
    content: SEED,
    table: 'texts' as const,
    existingKeys: Object.keys(SEED.texts),
    onExitEdit: exitSpy,
    ...props,
  };
  render(<ContactRowForm {...merged} />);
  return { exitSpy, merged };
};

const keyInput = () => screen.getByLabelText('adminContactRowKey') as HTMLInputElement;
const enInput = () => screen.getByLabelText('adminContactRowEn') as HTMLTextAreaElement;
const ruInput = () => screen.getByLabelText('adminContactRowRu') as HTMLTextAreaElement;
const saveButton = () => screen.getByRole('button', { name: 'contactSave' });
const lastDto = (): ContactContentDto =>
  mocks.initiate.mock.calls[mocks.initiate.mock.calls.length - 1]?.[0] as ContactContentDto;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.initiate.mockImplementation((dto: ContactContentDto) => ({
    unwrap: () => Promise.resolve(dto),
  }));
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('ContactRowForm: add mode (E2 §4.5)', () => {
  it('renders key as Input and EN/RU as Textareas, Save disabled while pristine', () => {
    renderForm();

    expect(keyInput().tagName).toBe('INPUT');
    expect(keyInput()).toHaveValue('');
    expect(enInput().tagName).toBe('TEXTAREA');
    expect(ruInput().tagName).toBe('TEXTAREA');
    expect(enInput()).toHaveAttribute('maxlength', '600');
    expect(ruInput()).toHaveAttribute('maxlength', '600');
    expect(enInput()).toHaveValue('');
    expect(ruInput()).toHaveValue('');
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'contactCancel' })).toBeInTheDocument();
  });

  it('rejects a duplicate key with the i18n key and sends nothing', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'sending' } });
    fireEvent.change(enInput(), { target: { value: 'Hello' } });
    fireEvent.change(ruInput(), { target: { value: 'Привет' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.getByText('adminContactRowKeyExists')).toBeInTheDocument());
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects a non-slug key with adminContactRowKeyInvalid', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'Bad key!' } });
    fireEvent.change(enInput(), { target: { value: 'Hello' } });
    fireEvent.change(ruInput(), { target: { value: 'Привет' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.getByText('adminContactRowKeyInvalid')).toBeInTheDocument());
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects an empty locale value with adminContactRowValueRequired', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'customRow' } });
    fireEvent.change(enInput(), { target: { value: 'Hello' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByText(/adminContactRowValueRequired/)).toBeInTheDocument()
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('interpolates the table cap into the value-max error (no raw {{max}})', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'customRow' } });
    fireEvent.change(enInput(), { target: { value: 'a'.repeat(601) } });
    fireEvent.change(ruInput(), { target: { value: 'Привет' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByText('adminContactRowValueMax:600')).toBeInTheDocument()
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('PUTs the full flat document with the new row, toasts and exits', async () => {
    const exit = vi.fn();
    renderForm({}, exit);

    fireEvent.change(keyInput(), { target: { value: 'customRow' } });
    fireEvent.change(enInput(), { target: { value: 'Hello' } });
    fireEvent.change(ruInput(), { target: { value: 'Привет' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.texts['customRow']).toEqual({ en: 'Hello', ru: 'Привет' });
    expect(dto.texts['sending']).toEqual(SEED.texts['sending']);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.email).toBe(SEED.email);
    expect(dto.socialLinks).toEqual(SEED.socialLinks);
    expect(dto).not.toHaveProperty('v');
    expect(dto).not.toHaveProperty('content');
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  });

  it('blocks the save when the document email is empty and sends nothing', async () => {
    renderForm({ content: { ...SEED, email: '' } });

    fireEvent.change(keyInput(), { target: { value: 'customRow' } });
    fireEvent.change(enInput(), { target: { value: 'Hello' } });
    fireEvent.change(ruInput(), { target: { value: 'Привет' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByTestId('contact-row-form-error')).toHaveTextContent('contactEmailInvalid')
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
    expect(keyInput()).toBeInTheDocument();
  });

  it('keeps the form open, shows the RFC 7807 message, logs and toasts on failure', async () => {
    const error = makeProblemError({
      status: 409,
      title: 'Conflict',
      detail: 'Row already exists',
      requestId: 'req-row-1',
    });
    mocks.initiate.mockImplementation(() => ({
      unwrap: () => Promise.reject(error),
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exit = vi.fn();
    try {
      renderForm({}, exit);

      fireEvent.change(keyInput(), { target: { value: 'customRow' } });
      fireEvent.change(enInput(), { target: { value: 'Hello' } });
      fireEvent.change(ruInput(), { target: { value: 'Привет' } });
      fireEvent.click(saveButton());

      await waitFor(() =>
        expect(screen.getByTestId('contact-row-form-error')).toHaveTextContent(
          'Conflict: Row already exists (409)'
        )
      );
      expect(errorSpy).toHaveBeenCalledWith('[AdminContact] texts row save failed', {
        status: 409,
        requestId: 'req-row-1',
      });
      expect(mocks.addToast).toHaveBeenCalledWith({
        message: 'contactSaveError',
        type: 'error',
      });
      expect(exit).not.toHaveBeenCalled();
      expect(keyInput()).toBeInTheDocument();
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('ContactRowForm: edit mode (E2 §4.5)', () => {
  it('renders the key read-only with both locales prefilled, Save disabled while pristine', () => {
    renderForm({
      row: { key: 'sending', value: SEED.texts['sending'] ?? { en: 'x', ru: 'y' } },
    });

    expect(keyInput()).toHaveValue('sending');
    expect(keyInput()).toHaveAttribute('readonly');
    expect(enInput()).toHaveValue(SEED.texts['sending']?.en);
    expect(ruInput()).toHaveValue(SEED.texts['sending']?.ru);
    expect(saveButton()).toBeDisabled();
  });

  it('rejects an edit-mode key change with adminContactRowKeyExists and sends nothing', async () => {
    renderForm({
      row: { key: 'sending', value: SEED.texts['sending'] ?? { en: 'x', ru: 'y' } },
    });

    fireEvent.change(keyInput(), { target: { value: 'changed' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.getByText('adminContactRowKeyExists')).toBeInTheDocument());
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('replaces only the edited row and PUTs the full flat document', async () => {
    const exit = vi.fn();
    renderForm(
      {
        row: { key: 'sending', value: SEED.texts['sending'] ?? { en: 'x', ru: 'y' } },
      },
      exit
    );

    fireEvent.change(enInput(), { target: { value: 'Updated EN' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(dto.texts['sending']).toEqual({
      en: 'Updated EN',
      ru: SEED.texts['sending']?.ru,
    });
    expect(Object.keys(dto.texts)).toEqual(Object.keys(SEED.texts));
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.email).toBe(SEED.email);
    expect(dto.socialLinks).toEqual(SEED.socialLinks);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  });
});
