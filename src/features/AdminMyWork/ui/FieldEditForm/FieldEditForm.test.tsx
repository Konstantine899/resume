// ============================================
// FieldEditForm tests (E2 §4.2: field-scoped mutation)
// ============================================
//
// RED-first contract: one field at a time (no foreign inputs leak in),
// per-field zod from the SHARED lib slices (schemaFor), Save disabled
// while pristine, ONE-field partial through `updateProject.initiate`
// ({ id, body }, id travels in the arg — never in the body), no
// client-stamped timestamps, RFC 7807 failure keeps the form open with an
// x-request-id log + error toast, year '' → undefined, metric-N splices
// the indexed entry.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@/entities/Project';
import { TECHNOLOGIES_SEED } from '@/entities/Technology';
import type { ImageUploadOutcome } from '@/shared/lib/imageUpload';
import { MEDIA_BASE } from '@/shared/lib/media';
import { FieldEditForm } from './FieldEditForm';

const { updateCalls, requestState, addToast, holder, uploadMocks } = vi.hoisted(() => ({
  updateCalls: [] as unknown[],
  requestState: { error: null as unknown },
  addToast: vi.fn(),
  holder: { projects: [] as Project[] },
  uploadMocks: {
    upload: vi.fn(async (params: { blob: Blob; name: string }): Promise<ImageUploadOutcome> => ({
      ok: true,
      file: { key: `/images/projects/${params.name}`, width: 1200, height: 900, variants: [] },
    })),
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
        updateProject: {
          ...actual.apiSlice.endpoints.updateProject,
          initiate: ((arg: unknown) => {
            updateCalls.push(arg);
            const result =
              requestState.error !== null ? errorResult(requestState.error) : okResult({});
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.updateProject.initiate,
        },
      },
    },
  };
});

// Issue #273: the image field routes through the backend upload seam
// (`imageUpload.uploadImage`), NOT the retired File-System-Access write.
vi.mock('@/shared/lib/imageUpload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/imageUpload')>()),
  uploadImage: uploadMocks.upload,
}));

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

vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useSelector: (
      selector: (state: { myWork: Project[]; technologies: typeof TECHNOLOGIES_SEED }) => unknown
    ) => selector({ myWork: holder.projects, technologies: TECHNOLOGIES_SEED }),
    useDispatch: () => (action: unknown) =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  };
});

const PROJECT: Project = {
  id: 'p1',
  title: 'Shop',
  description: { en: 'An ecommerce platform', ru: 'Интернет-магазин' },
  techIcons: ['react', 'nextjs'],
  link: 'https://shop.example',
  image: '/images/projects/shop.png',
  category: 'ecommerce',
  status: 'completed',
  featured: true,
  role: { en: 'Lead', ru: 'Тимлид' },
  metrics: ['1M+ users', 'p95 120ms'],
  year: 2024,
};

const updateArgs = () => updateCalls as Array<{ id: string; body: Record<string, unknown> }>;

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (requestId = 'req-field-1') => ({
  status: 409,
  data: {
    title: 'Conflict',
    detail: 'Project was changed elsewhere',
    status: 409,
  },
  meta: {
    response: new Response(null, {
      status: 409,
      headers: { 'x-request-id': requestId },
    }),
  },
});

/** jsdom never decodes images or rasterises canvas — minimal stand-ins. */
class FakeUploadImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 100;
  naturalHeight = 100;
  set src(_value: string) {
    setTimeout(() => this.onload?.(), 0);
  }
}

describe('FieldEditForm (mywork)', () => {
  beforeEach(() => {
    holder.projects = [PROJECT];
    updateCalls.length = 0;
    requestState.error = null;
    addToast.mockClear();
    // FileUpload pipeline stubs (jsdom has neither decoding nor canvas).
    vi.stubGlobal('Image', FakeUploadImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as ReturnType<HTMLCanvasElement['getContext']>);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      callback: BlobCallback,
      type?: string
    ) {
      callback(
        new Blob(['compressed'], { type: type === 'image/webp' ? 'image/webp' : 'image/jpeg' })
      );
    });
    // URL.createObjectURL is missing in jsdom — patch the REAL URL class.
    // NEVER replace the class (Object.create(URL) breaks `new URL()` inside
    // zod v4's url() check).
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = vi.fn(() => 'blob:preview');
        static revokeObjectURL = vi.fn();
      }
    );
    // Backend upload seam default — some tests override per-case.
    uploadMocks.upload.mockReset();
    uploadMocks.upload.mockImplementation(async (params: { blob: Blob; name: string }) => ({
      ok: true,
      file: { key: `/images/projects/${params.name}`, width: 1200, height: 900, variants: [] },
    }));
  });

  afterEach(() => {
    // Restore the canvas spies and unstub globals so they never leak into
    // the next test.
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const renderForm = (
    field: Parameters<typeof FieldEditForm>[0]['field'],
    props: Partial<React.ComponentProps<typeof FieldEditForm>> = {}
  ) => {
    const onExitEdit = vi.fn();
    render(<FieldEditForm project={PROJECT} field={field} onExitEdit={onExitEdit} {...props} />);
    return { onExitEdit };
  };

  const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;

  /** Drive the FileUpload pipeline against the mocked backend upload. */
  const uploadImageFile = async (fileName = 'photo.png') => {
    const uploadsBefore = uploadMocks.upload.mock.calls.length;
    fireEvent.change(fileInput(), {
      target: { files: [new File(['x'], fileName, { type: 'image/png' })] },
    });
    await waitFor(() =>
      expect(uploadMocks.upload.mock.calls.length).toBeGreaterThan(uploadsBefore)
    );
  };

  it('renders ONLY the active field inputs', () => {
    renderForm('title');
    expect(screen.getByLabelText('projectFieldTitle')).toBeInTheDocument();
    expect(screen.queryByLabelText('projectFieldLink')).toBeNull();
    expect(screen.queryByLabelText('projectFieldYear')).toBeNull();
  });

  it('keeps Save disabled while pristine', () => {
    renderForm('title');
    expect(screen.getByRole('button', { name: 'projectSave' })).toBeDisabled();
  });

  it('saves a one-field partial: { id, body } with no timestamps, then exits', async () => {
    const { onExitEdit } = renderForm('title');
    fireEvent.change(screen.getByLabelText('projectFieldTitle'), {
      target: { value: 'Shop v2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    await waitFor(() => expect(onExitEdit).toHaveBeenCalledTimes(1));
    expect(updateArgs()).toHaveLength(1);
    const [arg] = updateArgs();
    expect(arg?.id).toBe('p1');
    expect(arg?.body).toEqual({ title: 'Shop v2' });
    expect(arg?.body).not.toHaveProperty('updatedAt');
    expect(arg?.body).not.toHaveProperty('createdAt');
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
  });

  it('mutation failure keeps the form open with projectSaveError and no exit', async () => {
    requestState.error = problemError('req-field-2');
    const { onExitEdit } = renderForm('title');
    fireEvent.change(screen.getByLabelText('projectFieldTitle'), {
      target: { value: 'Nope' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    expect(await screen.findByTestId('project-field-form-error')).toHaveTextContent(
      'Conflict: Project was changed elsewhere (409)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaveError', type: 'error' });
    expect(updateArgs()).toHaveLength(1);
    expect(onExitEdit).not.toHaveBeenCalled();
  });

  it('logs the x-request-id on a failed field update', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requestState.error = problemError('req-field-log');
    renderForm('title');
    fireEvent.change(screen.getByLabelText('projectFieldTitle'), {
      target: { value: 'Nope' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    await screen.findByTestId('project-field-form-error');
    expect(errorSpy).toHaveBeenCalledWith('[AdminMyWork] project field update failed', {
      status: 409,
      requestId: 'req-field-log',
    });
  });

  it('maps invalid title to the projectTitleRequired alert', async () => {
    renderForm('title');
    fireEvent.change(screen.getByLabelText('projectFieldTitle'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('projectTitleRequired');
    expect(updateArgs()).toHaveLength(0);
  });

  it("year '' saves as year: undefined in the partial", async () => {
    renderForm('year');
    fireEvent.change(screen.getByLabelText('projectFieldYear'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    await waitFor(() => expect(updateArgs()).toHaveLength(1));
    const [arg] = updateArgs();
    expect(arg?.body).toHaveProperty('year', undefined);
    expect(arg?.body).not.toHaveProperty('updatedAt');
  });

  it('metric-N splices the indexed entry into the metrics array', async () => {
    renderForm('metric-1');
    fireEvent.change(screen.getByLabelText('projectFieldMetrics'), {
      target: { value: 'p95 90ms' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    await waitFor(() => expect(updateArgs()).toHaveLength(1));
    expect(updateArgs()[0]?.body).toEqual({ metrics: ['1M+ users', 'p95 90ms'] });
  });

  it('forwards stale techIcons membership errors to the Combobox error prop', async () => {
    renderForm('techIcons', { project: { ...PROJECT, techIcons: ['cobol'] } });
    const techCombobox = screen.getByRole('combobox', { name: 'projectFieldTech' });
    fireEvent.click(techCombobox);
    fireEvent.click(
      screen.getByRole('option', {
        name: TECHNOLOGIES_SEED[0]?.name ?? 'React',
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('projectTechRequired');
    expect(updateArgs()).toHaveLength(0);
    expect(techCombobox).toHaveAttribute('aria-invalid', 'true');
    expect(techCombobox).toHaveAttribute('aria-describedby', alert.id);
  });

  it('clears the stale techIcons alert immediately when the stale chip is removed', async () => {
    renderForm('techIcons', { project: { ...PROJECT, techIcons: ['cobol'] } });
    const techCombobox = screen.getByRole('combobox', { name: 'projectFieldTech' });
    fireEvent.click(techCombobox);
    fireEvent.click(
      screen.getByRole('option', {
        name: TECHNOLOGIES_SEED[0]?.name ?? 'React',
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('projectTechRequired');
    expect(updateArgs()).toHaveLength(0);

    const cobolChip = screen.getByText('cobol');
    fireEvent.click(within(cobolChip).getByRole('button', { name: 'comboboxRemove' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(updateArgs()).toHaveLength(0);
  });

  it('category Select sends the picked enum value', async () => {
    renderForm('category');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'portfolio' } });
    fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

    await waitFor(() => expect(updateArgs()).toHaveLength(1));
    expect(updateArgs()[0]?.body).toEqual({ category: 'portfolio' });
  });

  // ============================================
  // Image field via FileUpload (issue #273) — ProjectForm parity
  // ============================================

  describe('image field via FileUpload (issue #273)', () => {
    it('renders FileUpload for the image field — no text input remains', () => {
      renderForm('image');
      expect(fileInput()).toBeInTheDocument();
      // The old kit text Input (label + placeholder) is GONE.
      expect(screen.queryByLabelText('projectFieldImage')).not.toBeInTheDocument();
    });

    it('picking a file uploads it, enables Save, and sends the one-field image body', async () => {
      const { onExitEdit } = renderForm('image');
      expect(screen.getByRole('button', { name: 'projectSave' })).toBeDisabled();

      await uploadImageFile('photo.png');

      // The backend seam owns the path: (blob, name) in, media key out.
      expect(uploadMocks.upload).toHaveBeenCalledWith({
        blob: expect.any(Blob),
        name: 'photo.webp',
      });
      // The current-image path row now shows the stored path.
      expect(await screen.findByText('/images/projects/photo.webp')).toBeInTheDocument();

      // Save is now enabled (form dirty) and sends the one-field partial.
      expect(screen.getByRole('button', { name: 'projectSave' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));

      await waitFor(() => expect(onExitEdit).toHaveBeenCalledTimes(1));
      expect(updateArgs()).toHaveLength(1);
      expect(updateArgs()[0]).toEqual({
        id: 'p1',
        body: { image: '/images/projects/photo.webp' },
      });
      expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
    });

    it('bare media key: previews through mediaUrl and sends the key verbatim', async () => {
      const mediaKey = '11111111-1111-4111-8111-111111111111.webp';
      uploadMocks.upload.mockResolvedValueOnce({
        ok: true,
        file: { key: mediaKey, width: 1200, height: 900, variants: [] },
      });
      const { onExitEdit } = renderForm('image');

      await uploadImageFile('photo.png');

      expect(await screen.findByText(mediaKey)).toBeInTheDocument();
      expect(document.querySelector(`img[src="${MEDIA_BASE}/${mediaKey}"]`)).not.toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'projectSave' }));
      await waitFor(() => expect(onExitEdit).toHaveBeenCalledTimes(1));
      expect(updateArgs()[0]).toEqual({ id: 'p1', body: { image: mediaKey } });
    });

    it('shows projectFileUploadSaveError when the backend upload fails (modal stays open)', async () => {
      uploadMocks.upload.mockResolvedValueOnce({ ok: false, reason: 'write-failed' });
      const { onExitEdit } = renderForm('image');

      fireEvent.change(fileInput(), {
        target: { files: [new File(['x'], 'photo.png', { type: 'image/png' })] },
      });

      expect(await screen.findByRole('alert')).toHaveTextContent('projectFileUploadSaveError');
      // The value never changed to the new upload (the record's original
      // /images/projects/shop.png preview may still show — that's fine).
      expect(screen.queryByText('/images/projects/photo.webp')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'projectSave' })).toBeDisabled();
      expect(onExitEdit).not.toHaveBeenCalled();
    });
  });
});
