// ============================================
// TechnologyForm tests (E2 §4.1: RTK Query mutation-backed CRUD)
// ============================================
//
// Contract:
// - create/edit inside the flat catalog; validation mapped to i18n keys
//   (bad slug → adminTechKeyInvalid, duplicate → adminTechKeyExists,
//   create without a file → adminTechIconRequired);
// - the write body goes through `upsertTechnology.initiate(toTechnologyUpsertDto)`
//   and OMITS `name` (server derives it from key); the uploaded media key is
//   preserved raw in the body;
// - tech-icon-upload A1: create requires a file, edit with no new file KEEPS
//   the stored url; a failed upload toasts and keeps the form open;
// - failure keeps the form open with the RFC 7807 problem message, logs
//   `x-request-id` and cleans up the file uploaded for THIS attempt only;
// - D7: the key is IMMUTABLE in edit mode — disabled AND schema-rejected;
// - the name field is gone from the form UI;
// - preview icon is mediaUrl'd only when `isTechnologyUrl` accepts it.

import { MEDIA_BASE } from '@/shared/lib/media';
import type { Technology } from '@/entities/Technology';
import type { ImageUploadOutcome } from '@/shared/lib/imageUpload';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TechnologyForm } from './TechnologyForm';

// Fixture media key (UUID-shaped, zero-padded on purpose: no secret-like
// entropy, so secret scanners do not flag a fake test upload).
const uploadedMediaKey = '00000000-0000-4000-8000-000000000001.svg';

const { requests, addToast, holder, dirMocks, uploadMocks } = vi.hoisted(() => ({
  requests: {
    upsertCalls: [] as unknown[],
    upsertError: null as unknown,
  },
  addToast: vi.fn(),
  holder: {
    state: {
      technologies: [
        {
          key: 'react',
          name: 'React',
          url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
        },
      ] as Technology[],
    },
  },
  // Orphan cleanup for non-media paths still goes through the shared helper.
  dirMocks: {
    remove: vi.fn(async (_path: string) => true),
  },
  // The backend upload seam replaced the File-System-Access write.
  uploadMocks: {
    upload: vi.fn(async (_params: { blob: Blob; name: string }): Promise<ImageUploadOutcome> => ({
      ok: true,
      file: { key: uploadedMediaKey, width: 24, height: 24, variants: [] },
    })),
    remove: vi.fn(async (_key: string) => true),
  },
}));

const okResult = (value: unknown) => {
  const promise = Promise.resolve(value);
  return Object.assign(promise, { unwrap: () => promise });
};

const errorResult = (error: unknown) => {
  const promise = Promise.reject(error);
  return Object.assign(promise, { unwrap: () => promise });
};

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        upsertTechnology: {
          ...actual.apiSlice.endpoints.upsertTechnology,
          initiate: ((arg: unknown) => {
            requests.upsertCalls.push(arg);
            const result =
              requests.upsertError !== null ? errorResult(requests.upsertError) : okResult({});
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.upsertTechnology.initiate,
        },
      },
    },
  };
});

vi.mock('@/shared/lib/imageDir', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/imageDir')>()),
  removeUploadedImage: dirMocks.remove,
}));

vi.mock('@/shared/lib/imageUpload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/imageUpload')>()),
  uploadImage: uploadMocks.upload,
  uploadLegacyImage: uploadMocks.upload,
  removeMedia: uploadMocks.remove,
}));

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
// hop; the REAL selectors run against whatever state the test installs.
// Dispatch executes the RTK Query thunk returned by the mocked initiate.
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
const problemError = (detail = 'Key is already taken', status = 422, requestId = 'req-tech-1') => ({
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

const keyInput = () => screen.getByLabelText('adminTechKeyLabel');
const invertSelect = () => screen.getByLabelText('adminTechInvertLabel');
const submitButton = () => screen.getByRole('button', { name: 'adminTechSave' });
const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;

/**
 * Drive the raw-SVG FileUpload pipeline against the mocked backend upload.
 * Exactly ONE upload per render — the aria-live `selected` announcement
 * (already rendered from a previous upload) would not re-appear otherwise.
 */
const uploadSvg = async (fileName = 'tech-logo.svg') => {
  fireEvent.change(fileInput(), {
    target: { files: [new File(['<svg/>'], fileName, { type: 'image/svg+xml' })] },
  });
  await screen.findByText('adminTechIconUploadSelected');
};

describe('TechnologyForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.upsertCalls.length = 0;
    requests.upsertError = null;
    holder.state.technologies = [
      {
        key: 'react',
        name: 'React',
        url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
      },
    ];
    // URL.createObjectURL is missing in jsdom — patch the REAL URL class
    // (Object.create(URL) breaks `new URL()` inside zod v4 — ProjectForm gotcha).
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = vi.fn(() => 'blob:preview');
        static revokeObjectURL = vi.fn();
      }
    );
    dirMocks.remove.mockResolvedValue(true);
    uploadMocks.remove.mockResolvedValue(true);
    uploadMocks.upload.mockImplementation(async (_params: { blob: Blob; name: string }) => ({
      ok: true as const,
      file: { key: uploadedMediaKey, width: 24, height: 24, variants: [] },
    }));
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders the key field and no name field (name removed from the write contract)', () => {
    render(<TechnologyForm />);

    expect(keyInput()).toBeInTheDocument();
    expect(screen.queryByLabelText('adminTechNameLabel')).not.toBeInTheDocument();
  });

  it('create mode: Save starts disabled and enables when dirty', () => {
    render(<TechnologyForm />);

    expect(submitButton()).toBeDisabled();
    fireEvent.change(keyInput(), { target: { value: 'vue' } });
    expect(submitButton()).toBeEnabled();
  });

  it('create mode: Save without a file is blocked with adminTechIconRequired', async () => {
    render(<TechnologyForm />);
    fireEvent.change(keyInput(), { target: { value: 'vue' } });

    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('adminTechIconRequired');
    expect(requests.upsertCalls).toHaveLength(0);
  });

  it('create mode: shows adminTechKeyInvalid for a non-slug key and sends nothing', async () => {
    render(<TechnologyForm />);
    await uploadSvg();
    fireEvent.change(keyInput(), { target: { value: 'React 19' } });

    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('adminTechKeyInvalid');
    expect(requests.upsertCalls).toHaveLength(0);
  });

  it('create mode: shows adminTechKeyExists for a duplicate key', async () => {
    render(<TechnologyForm />);
    await uploadSvg();
    fireEvent.change(keyInput(), { target: { value: 'react' } });

    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('adminTechKeyExists');
    expect(requests.upsertCalls).toHaveLength(0);
  });

  it('create mode: uploads the SVG and sends a DTO without name, preserving the raw media key', async () => {
    const onExitEdit = vi.fn();

    render(<TechnologyForm onExitEdit={onExitEdit} />);
    await uploadSvg('vue-logo.svg');
    fireEvent.change(keyInput(), { target: { value: 'vue' } });
    fireEvent.change(invertSelect(), { target: { value: 'true' } });

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'adminTechSaved' }))
    );
    expect(uploadMocks.upload).toHaveBeenCalledWith(
      {
        blob: expect.any(Blob),
        name: 'vue-logo.svg',
      },
      'icon'
    );
    expect(requests.upsertCalls).toEqual([
      {
        key: 'vue',
        url: uploadedMediaKey,
        invertInDark: true,
      },
    ]);
    expect(requests.upsertCalls[0]).not.toHaveProperty('name');
    expect(onExitEdit).toHaveBeenCalled();
  });

  it('create mode: mutation failure shows the RFC 7807 message, logs x-request-id and keeps the form open', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.upsertError = problemError('Key is already taken', 422, 'req-tech-save');

    render(<TechnologyForm />);
    await uploadSvg();
    fireEvent.change(keyInput(), { target: { value: 'vue' } });

    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toHaveTextContent(
      'Validation failed: Key is already taken (422)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'adminTechSaveError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminTechnologies] technology save failed', {
      status: 422,
      requestId: 'req-tech-save',
    });
    expect(keyInput()).toHaveValue('vue');
  });

  it('create mode: a failed backend upload toasts and keeps the form open (no mutation)', async () => {
    const onExitEdit = vi.fn();
    uploadMocks.upload.mockResolvedValueOnce({ ok: false, reason: 'write-failed' });

    render(<TechnologyForm onExitEdit={onExitEdit} />);
    await uploadSvg();
    fireEvent.change(keyInput(), { target: { value: 'vue' } });

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'adminTechIconUploadSaveError', type: 'error' })
      )
    );
    expect(requests.upsertCalls).toHaveLength(0);
    expect(onExitEdit).not.toHaveBeenCalled();
    expect(keyInput()).toHaveValue('vue');
  });

  it('edit mode: prefills the record and DISABLES the key input (D7)', () => {
    render(
      <TechnologyForm
        technology={{
          key: 'react',
          url: 'https://cdn.example.com/react.svg',
          invertInDark: true,
        }}
      />
    );

    expect(keyInput()).toHaveValue('react');
    expect(keyInput()).toBeDisabled();
    expect(invertSelect()).toHaveValue('true');
  });

  it('edit mode: previews a valid stored media key through mediaUrl (A2)', () => {
    render(
      <TechnologyForm
        technology={{
          key: 'react',
          url: uploadedMediaKey,
        }}
      />
    );

    const preview = screen.getByAltText('');
    expect(preview).toHaveAttribute('src', `${MEDIA_BASE}/${uploadedMediaKey}`);
    expect(screen.getByText('adminTechIconCurrent')).toBeInTheDocument();
  });

  it('edit mode: does not preview a stored URL that fails isTechnologyUrl', () => {
    render(
      <TechnologyForm
        technology={{
          key: 'react',
          url: '/images/technologies/react-19.svg',
        }}
      />
    );

    expect(screen.queryByText('adminTechIconCurrent')).not.toBeInTheDocument();
  });

  it('create mode: shows NO current-icon preview', () => {
    render(<TechnologyForm />);

    expect(screen.queryByText('adminTechIconCurrent')).not.toBeInTheDocument();
  });

  it('edit mode: a forced key change is rejected by the schema — nothing is sent', async () => {
    render(
      <TechnologyForm technology={{ key: 'react', url: 'https://cdn.example.com/react.svg' }} />
    );
    // jsdom does not enforce the disabled attribute on synthetic events —
    // exactly why D7 needs the schema rule in ADDITION to the disabled Input.
    fireEvent.change(keyInput(), { target: { value: 'hacked' } });

    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('adminTechKeyInvalid');
    expect(requests.upsertCalls).toHaveLength(0);
  });

  it('edit mode: Save without a new file KEEPS the stored url (keep-current)', async () => {
    const onExitEdit = vi.fn();

    render(
      <TechnologyForm
        technology={{
          key: 'react',
          url: 'https://cdn.example.com/react.svg',
        }}
        onExitEdit={onExitEdit}
      />
    );
    fireEvent.change(invertSelect(), { target: { value: 'true' } });

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'adminTechSaved' }))
    );
    expect(uploadMocks.upload).not.toHaveBeenCalled();
    expect(requests.upsertCalls).toEqual([
      {
        key: 'react',
        url: 'https://cdn.example.com/react.svg',
        invertInDark: true,
      },
    ]);
    expect(onExitEdit).toHaveBeenCalled();
  });

  it('edit mode: an uploaded SVG replaces the stored url with the raw media key', async () => {
    render(
      <TechnologyForm
        technology={{
          key: 'react',
          url: 'https://cdn.example.com/react.svg',
        }}
      />
    );
    await uploadSvg('react-19.svg');

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'adminTechSaved' }))
    );
    expect(requests.upsertCalls).toEqual([
      {
        key: 'react',
        url: uploadedMediaKey,
        invertInDark: false,
      },
    ]);
  });

  it('Cancel calls onExitEdit without sending anything', () => {
    const onExitEdit = vi.fn();
    render(<TechnologyForm onExitEdit={onExitEdit} />);

    fireEvent.change(keyInput(), { target: { value: 'vue' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminTechCancel' }));

    expect(onExitEdit).toHaveBeenCalled();
    expect(requests.upsertCalls).toHaveLength(0);
    expect(addToast).not.toHaveBeenCalled();
  });

  // ---- orphan cleanup on mutation failure ----
  // The file is uploaded INSIDE handleSave, before the mutation — a failed
  // mutation must remove the just-uploaded file, EXCEPT a same-name overwrite
  // the stored record still points at.

  it('create mode: mutation failure REMOVES the just-uploaded media file and keeps the form open', async () => {
    requests.upsertError = problemError();

    render(<TechnologyForm />);
    await uploadSvg('tech-logo.svg');
    fireEvent.change(keyInput(), { target: { value: 'vue' } });

    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toBeInTheDocument();
    expect(uploadMocks.remove).toHaveBeenCalledWith(uploadedMediaKey);
    expect(dirMocks.remove).not.toHaveBeenCalled();
    expect(keyInput()).toHaveValue('vue');
  });

  it('create mode: a successful save does NOT remove the uploaded file', async () => {
    render(<TechnologyForm />);
    await uploadSvg('tech-logo.svg');
    fireEvent.change(keyInput(), { target: { value: 'vue' } });

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'adminTechSaved' }))
    );
    expect(uploadMocks.remove).not.toHaveBeenCalled();
    expect(dirMocks.remove).not.toHaveBeenCalled();
  });

  it('edit mode: mutation failure removes the uploaded replacement file', async () => {
    requests.upsertError = problemError();

    render(
      <TechnologyForm technology={{ key: 'react', url: 'https://cdn.example.com/react.svg' }} />
    );
    await uploadSvg('react-19.svg');

    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toBeInTheDocument();
    expect(uploadMocks.remove).toHaveBeenCalledWith(uploadedMediaKey);
  });

  it('edit mode: mutation failure does NOT remove a same-name overwrite (record still points at it)', async () => {
    requests.upsertError = problemError();

    render(<TechnologyForm technology={{ key: 'react', url: uploadedMediaKey }} />);
    await uploadSvg('react-19.svg');

    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toBeInTheDocument();
    expect(uploadMocks.remove).not.toHaveBeenCalled();
    expect(dirMocks.remove).not.toHaveBeenCalled();
  });

  it('edit mode: mutation failure WITHOUT a new file (keep-current) removes nothing', async () => {
    requests.upsertError = problemError();

    render(
      <TechnologyForm technology={{ key: 'react', url: 'https://cdn.example.com/react.svg' }} />
    );
    fireEvent.change(invertSelect(), { target: { value: 'true' } });

    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toBeInTheDocument();
    expect(uploadMocks.remove).not.toHaveBeenCalled();
    expect(dirMocks.remove).not.toHaveBeenCalled();
  });
});
