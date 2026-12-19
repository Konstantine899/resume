/* eslint-disable no-script-url */
// ============================================
// ContactSocialForm tests (E2 §4.5 server-backed per-row modal)
// ============================================
//
// The social-row modal form: add mode (key + name + href) and edit mode
// (key read-only, values prefilled). All THREE fields are kit Inputs — they
// are short scalars. Validation is single-sourced with the entity contract:
// hrefs must be http(s), mailto or tel. A save sends the full flat document
// through the RTK Query `updateContactContent` mutation (`PUT /contact`);
// there is no localStorage and no local slice write. A failed mutation keeps
// the form open with the RFC 7807 message (`contact-social-form-error`),
// logs the request id and toasts `contactSaveError`.

import type { ContactSocialLink } from '@/entities/ContactContent';
import type { ContactContentDto } from '@/shared/api';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createContactSeed } from '../../model/services/seed';
import { ContactSocialForm } from './ContactSocialForm';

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
// Rendered options as `${key}:${value}` (the name-max error interpolates
// { max }).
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
  const status = options?.status ?? 500;
  return {
    status,
    data: {
      title: options?.title ?? 'Server error',
      detail: options?.detail ?? 'Try later',
      status,
    },
    meta: {
      response: new Response(null, {
        status,
        headers: { 'x-request-id': options?.requestId ?? 'req-social-1' },
      }),
    },
  };
};

const renderForm = (
  props: Partial<Parameters<typeof ContactSocialForm>[0]> = {},
  exitSpy: () => void = vi.fn()
) => {
  const merged = {
    content: SEED,
    existingKeys: Object.keys(SEED.socialLinks),
    onExitEdit: exitSpy,
    ...props,
  };
  render(<ContactSocialForm {...merged} />);
  return { exitSpy, merged };
};

const keyInput = () => screen.getByLabelText('adminContactRowKey') as HTMLInputElement;
const nameInput = () => screen.getByLabelText('adminContactSocialName') as HTMLInputElement;
const hrefInput = () => screen.getByLabelText('adminContactSocialUrl') as HTMLInputElement;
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

describe('ContactSocialForm: add mode (E2 §4.5)', () => {
  it('renders key/name/href as Inputs with caps, Save disabled while pristine', () => {
    renderForm();

    expect(keyInput().tagName).toBe('INPUT');
    expect(nameInput().tagName).toBe('INPUT');
    expect(hrefInput().tagName).toBe('INPUT');
    expect(keyInput()).toHaveAttribute('maxlength', '64');
    expect(nameInput()).toHaveAttribute('maxlength', '48');
    expect(hrefInput()).toHaveAttribute('maxlength', '2048');
    expect(keyInput()).toHaveValue('');
    expect(nameInput()).toHaveValue('');
    expect(hrefInput()).toHaveValue('');
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'contactCancel' })).toBeInTheDocument();
  });

  it('PUTs the full flat document with the new social row, toasts and exits', async () => {
    const exit = vi.fn();
    renderForm({}, exit);

    fireEvent.change(keyInput(), { target: { value: 'website' } });
    fireEvent.change(nameInput(), { target: { value: 'Site' } });
    fireEvent.change(hrefInput(), { target: { value: 'https://example.com' } });
    fireEvent.click(saveButton());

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
    expect(dto).not.toHaveProperty('v');
    expect(dto).not.toHaveProperty('content');
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  });

  it.each(['http://example.com', 'https://example.com', 'mailto:hi@example.com', 'tel:+123456'])(
    'accepts the safe href %s',
    async (href) => {
      renderForm();

      fireEvent.change(keyInput(), { target: { value: 'website' } });
      fireEvent.change(nameInput(), { target: { value: 'Site' } });
      fireEvent.change(hrefInput(), { target: { value: href } });
      fireEvent.click(saveButton());

      await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
      expect(lastDto().socialLinks['website']).toEqual({ name: 'Site', href });
    }
  );

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com/file',
    '/relative/path',
    '//protocol-relative.example',
  ])('rejects the unsafe href %s with adminContactSocialUrlInvalid', async (href) => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'website' } });
    fireEvent.change(nameInput(), { target: { value: 'Site' } });
    fireEvent.change(hrefInput(), { target: { value: href } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByText('adminContactSocialUrlInvalid')).toBeInTheDocument()
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects a duplicate key with the i18n key and sends nothing', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'github' } });
    fireEvent.change(nameInput(), { target: { value: 'GH' } });
    fireEvent.change(hrefInput(), { target: { value: 'https://gh.io' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.getByText('adminContactRowKeyExists')).toBeInTheDocument());
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects a non-slug key with adminContactRowKeyInvalid', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'Bad key!' } });
    fireEvent.change(nameInput(), { target: { value: 'Site' } });
    fireEvent.change(hrefInput(), { target: { value: 'https://example.com' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.getByText('adminContactRowKeyInvalid')).toBeInTheDocument());
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects an empty name with adminContactSocialNameRequired', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'website' } });
    fireEvent.change(hrefInput(), { target: { value: 'https://example.com' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/^adminContactSocialNameRequired/)
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects a name over 48 chars with adminContactSocialNameMax', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'website' } });
    fireEvent.change(nameInput(), { target: { value: 'x'.repeat(49) } });
    fireEvent.change(hrefInput(), { target: { value: 'https://example.com' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByText('adminContactSocialNameMax:48')).toBeInTheDocument()
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('rejects an empty href with adminContactSocialUrlRequired', async () => {
    renderForm();

    fireEvent.change(keyInput(), { target: { value: 'website' } });
    fireEvent.change(nameInput(), { target: { value: 'Site' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByText('adminContactSocialUrlRequired')).toBeInTheDocument()
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('blocks the save when the document email is empty and sends nothing', async () => {
    renderForm({ content: { ...SEED, email: '' } });

    fireEvent.change(keyInput(), { target: { value: 'website' } });
    fireEvent.change(nameInput(), { target: { value: 'Site' } });
    fireEvent.change(hrefInput(), { target: { value: 'https://example.com' } });
    fireEvent.click(saveButton());

    await waitFor(() =>
      expect(screen.getByTestId('contact-social-form-error')).toHaveTextContent(
        'contactEmailInvalid'
      )
    );
    expect(mocks.initiate).not.toHaveBeenCalled();
    expect(keyInput()).toBeInTheDocument();
  });

  it('keeps the form open, shows RFC 7807 error, logs and toasts on failure', async () => {
    const error = makeProblemError({
      status: 500,
      title: 'Server error',
      detail: 'Try later',
      requestId: 'req-social-save',
    });
    mocks.initiate.mockImplementation(() => ({
      unwrap: () => Promise.reject(error),
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exit = vi.fn();
    try {
      renderForm({}, exit);

      fireEvent.change(keyInput(), { target: { value: 'website' } });
      fireEvent.change(nameInput(), { target: { value: 'Site' } });
      fireEvent.change(hrefInput(), { target: { value: 'https://example.com' } });
      fireEvent.click(saveButton());

      await waitFor(() =>
        expect(screen.getByTestId('contact-social-form-error')).toHaveTextContent(
          'Server error: Try later (500)'
        )
      );
      expect(errorSpy).toHaveBeenCalledWith('[AdminContact] social row save failed', {
        status: 500,
        requestId: 'req-social-save',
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

describe('ContactSocialForm: edit mode (E2 §4.5)', () => {
  const GITHUB = SEED.socialLinks['github'] as ContactSocialLink;

  it('prefills values and keeps the key read-only', () => {
    renderForm({
      row: { key: 'github', value: GITHUB },
      existingKeys: Object.keys(SEED.socialLinks),
    });

    expect(keyInput()).toHaveAttribute('readonly');
    expect(keyInput()).toHaveValue('github');
    expect(nameInput()).toHaveValue(GITHUB.name);
    expect(hrefInput()).toHaveValue(GITHUB.href);
    expect(saveButton()).toBeDisabled(); // pristine
  });

  it('rejects an edit-mode key change with adminContactRowKeyExists and sends nothing', async () => {
    renderForm({ row: { key: 'github', value: GITHUB } });

    fireEvent.change(keyInput(), { target: { value: 'changed' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.getByText('adminContactRowKeyExists')).toBeInTheDocument());
    expect(mocks.initiate).not.toHaveBeenCalled();
  });

  it('edits the row in place: same key, key order kept, full DTO PUT', async () => {
    const exit = vi.fn();
    renderForm({ row: { key: 'github', value: GITHUB } }, exit);

    fireEvent.change(nameInput(), { target: { value: 'GH' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(mocks.initiate).toHaveBeenCalledTimes(1));
    const dto = lastDto();
    expect(Object.keys(dto.socialLinks)).toEqual(Object.keys(SEED.socialLinks));
    expect(dto.socialLinks['github']).toEqual({ ...GITHUB, name: 'GH' });
    expect(dto.texts).toEqual(SEED.texts);
    expect(dto.formTexts).toEqual(SEED.formTexts);
    expect(dto.email).toBe(SEED.email);
    expect(mocks.addToast).toHaveBeenCalledWith({ message: 'contactSaved', type: 'success' });
    await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  });
});
