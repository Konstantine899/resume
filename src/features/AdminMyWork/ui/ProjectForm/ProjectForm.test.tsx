// ============================================
// ProjectForm tests (E2 §4.2: server-backed CRUD)
// ============================================
//
// RED-first contract: render in both modes, §7 validation mapped to i18n
// keys (i18n-first — zod carries no messages), RFC 7807 problem surfacing
// with the x-request-id log, Toast feedback, and the WIRE payloads:
// - create sends a flat ProjectCreateDto (no id/createdAt/updatedAt),
// - update sends `{ id, body }` and omits an empty image,
// - metrics round-trip through the bullet-row editor.
//
// WU-6 (SPEC R-6): the form is DATA-ONLY — reset/delete and their confirms
// live in the vitrina (list rows + header); this file no longer covers
// them. The mutation endpoints are spied at the shared/api boundary;
// selectors run REAL against a seed-shaped state.

import { PROJECT_CATEGORIES, type Project } from '@/entities/Project';
import { TECHNOLOGIES_SEED } from '@/entities/Technology';
import type { ImageUploadOutcome } from '@/shared/lib/imageUpload';
import { MEDIA_BASE } from '@/shared/lib/media';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProjectsSeed } from '../../model/services/seed';
import { ProjectForm } from './ProjectForm';

const { requests, addToast, uploadMocks } = vi.hoisted(() => ({
  requests: {
    createCalls: [] as unknown[],
    updateCalls: [] as unknown[],
    createError: null as unknown,
    updateError: null as unknown,
  },
  addToast: vi.fn(),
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
        createProject: {
          ...actual.apiSlice.endpoints.createProject,
          initiate: ((arg: unknown) => {
            requests.createCalls.push(arg);
            const result =
              requests.createError !== null ? errorResult(requests.createError) : okResult({});
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.createProject.initiate,
        },
        updateProject: {
          ...actual.apiSlice.endpoints.updateProject,
          initiate: ((arg: unknown) => {
            requests.updateCalls.push(arg);
            const result =
              requests.updateError !== null ? errorResult(requests.updateError) : okResult({});
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.updateProject.initiate,
        },
      },
    },
  };
});

// The backend upload seam replaced the File-System-Access write.
vi.mock('@/shared/lib/imageUpload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/imageUpload')>()),
  uploadImage: uploadMocks.upload,
}));

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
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
  useToast: () => ({ addToast, removeToast: vi.fn() }),
}));

// react-redux mocked instead of StoreProvider: `features → app` is a banned
// FSD hop; the REAL selectors run against a seed-shaped state.
vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  const { createProjectsSeed: seed } = await import('../../model/services/seed');
  const state = { myWork: seed(), technologies: TECHNOLOGIES_SEED };
  return {
    ...actual,
    useSelector: (selector: (s: typeof state) => unknown) => selector(state),
    useDispatch: () => (action: unknown) =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  };
});

const seedProjects = createProjectsSeed();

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

const createBodies = () => requests.createCalls as Array<Record<string, unknown>>;
const updateArgs = () =>
  requests.updateCalls as Array<{ id: string; body: Record<string, unknown> }>;

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (requestId = 'req-project-1') => ({
  status: 422,
  data: {
    title: 'Validation failed',
    detail: 'Title is taken',
    status: 422,
  },
  meta: {
    response: new Response(null, {
      status: 422,
      headers: { 'x-request-id': requestId },
    }),
  },
});

const renderCreate = () => render(<ProjectForm />);
const renderEdit = (project: Project, onExitEdit = vi.fn()) => ({
  onExitEdit,
  ...render(<ProjectForm project={project} onExitEdit={onExitEdit} />),
});

const titleInput = () => screen.getByLabelText('projectFieldTitle');
const saveButton = () => screen.getByRole('button', { name: 'projectSave' });
const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;

/** Drive the FileUpload pipeline against the mocked backend upload. */
const uploadImageFile = async (fileName = 'photo.png') => {
  // Await a NEW upload call — a plain toHaveBeenCalled() passes instantly on
  // the second upload (the first call is still recorded).
  const uploadsBefore = uploadMocks.upload.mock.calls.length;
  fireEvent.change(fileInput(), {
    target: { files: [new File(['x'], fileName, { type: 'image/png' })] },
  });
  await waitFor(() => expect(uploadMocks.upload.mock.calls.length).toBeGreaterThan(uploadsBefore));
};

/** Fill the minimal valid create-mode payload around the required title/image. */
const fillMinimalValid = async () => {
  fireEvent.change(titleInput(), { target: { value: 'Test Project' } });
  await uploadImageFile();
  fireEvent.change(screen.getByLabelText('projectFieldDescription · EN'), {
    target: { value: 'English description' },
  });
  fireEvent.change(screen.getByLabelText('projectFieldDescription · RU'), {
    target: { value: 'Описание' },
  });
  // techIcons: pick the first combobox option (create mode starts empty).
  fireEvent.click(screen.getByRole('combobox', { name: 'projectFieldTech' }));
  const reactOption = screen.getByRole('option', {
    name: TECHNOLOGIES_SEED[0]?.name ?? 'React',
  });
  fireEvent.mouseDown(reactOption as HTMLElement);
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  requests.createCalls.length = 0;
  requests.updateCalls.length = 0;
  requests.createError = null;
  requests.updateError = null;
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
  // zod v4's url() check → edit-mode link validation throws TypeError and
  // handleSubmit never reaches the callback).
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:preview');
      static revokeObjectURL = vi.fn();
    }
  );
});

afterEach(() => {
  vi.clearAllMocks();
  // Restore spies and globals so they never leak into the next test.
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ProjectForm: render', () => {
  it('create mode: §7 fields, enum selects, tech toggles, Save disabled until dirty', () => {
    renderCreate();

    expect(titleInput()).toHaveValue('');
    expect(document.querySelectorAll('textarea')).toHaveLength(4); // desc×2, role×2 (metrics = bullet rows)
    // category + status are kit Selects.
    const selects = document.querySelectorAll('select');
    expect(selects).toHaveLength(2);
    expect([...(selects[0] as HTMLSelectElement).options].map((option) => option.value)).toEqual(
      PROJECT_CATEGORIES
    );

    // One toggle per catalog key — the seed mirrors the live store (D4 fallback).
    expect(screen.getByRole('combobox', { name: 'projectFieldTech' })).toBeInTheDocument();

    // rev.4: the image control is the file picker — no URL input exists.
    expect(fileInput()).toBeInTheDocument();
    expect(screen.queryByLabelText('projectFieldImage')).not.toBeInTheDocument();

    // §9 idle: Save disabled until dirty. WU-6 (R-6): the form is
    // data-only — no Reset/Delete/Cancel in create mode.
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'projectReset' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'projectDelete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'projectCancel' })).not.toBeInTheDocument();
  });

  it('edit mode: fields prefilled from the project, image path shown read-only, Cancel appears', () => {
    const project: Project = {
      ...(seedProjects[0] as Project),
      image: '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp',
    };
    renderEdit(project);

    expect(titleInput()).toHaveValue(project.title);
    // rev.4: the stored path renders as the current-value row, not an input.
    expect(screen.getByText(project.image)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'projectCancel' })).toBeInTheDocument();
    // WU-6 (R-6): delete moved to the list rows — the form keeps Save/Cancel only.
    expect(screen.queryByRole('button', { name: 'projectDelete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'projectReset' })).not.toBeInTheDocument();
    // Pristine edit form → Save disabled (nothing changed yet).
    expect(saveButton()).toBeDisabled();
  });

  it('renders the image preview through mediaUrl (bare media key → backend /media URL)', () => {
    const mediaKey = '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp';
    renderEdit({ ...(seedProjects[0] as Project), image: mediaKey });

    const preview = document.querySelector(`img[src="${MEDIA_BASE}/${mediaKey}"]`);
    expect(preview).not.toBeNull();
    expect(screen.getByText(mediaKey)).toBeInTheDocument();
  });
});

describe('ProjectForm: validation (§7, i18n-first)', () => {
  it('blocks a 1-char title and maps the error to projectTitleRequired', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(titleInput(), { target: { value: 'x' } });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('projectTitleRequired');
    expect(createBodies()).toHaveLength(0);
  });

  it('rejects a category outside the enum (projectEnumInvalid)', async () => {
    renderCreate();

    await fillMinimalValid();
    // selects[0] = category, [1] = status.
    const selects = document.querySelectorAll('select');
    fireEvent.change(selects[0] as HTMLSelectElement, {
      target: { value: 'definitely-not-a-category' },
    });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('projectEnumInvalid');
    expect(createBodies()).toHaveLength(0);
  });

  it('requires both role locales when one is set (projectRoleLocaleRequired)', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(screen.getByLabelText('projectFieldRole · EN'), {
      target: { value: 'Frontend Developer' },
    });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('projectRoleLocaleRequired');
    expect(createBodies()).toHaveLength(0);
  });

  it('rejects an out-of-range year (projectYearInvalid)', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(screen.getByLabelText('projectFieldYear'), {
      target: { value: '1999' },
    });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('projectYearInvalid');
    expect(createBodies()).toHaveLength(0);
  });

  it('rejects a metric line over 40 chars (projectMetricInvalid)', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(screen.getByLabelText('projectFieldMetrics-1'), {
      target: { value: 'x'.repeat(41) },
    });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('projectMetricInvalid');
    expect(createBodies()).toHaveLength(0);
  });

  it('forwards stale techIcons membership errors to the Combobox error prop', async () => {
    const [seedProject] = seedProjects;
    if (!seedProject) {
      throw new Error('seed project is missing');
    }
    const project: Project = { ...seedProject, techIcons: ['cobol'] };
    renderEdit(project);

    fireEvent.change(titleInput(), { target: { value: 'Dirty project title' } });
    fireEvent.click(saveButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('projectTechRequired');
    expect(updateArgs()).toHaveLength(0);
    const techCombobox = screen.getByRole('combobox', { name: 'projectFieldTech' });
    expect(techCombobox).toHaveAttribute('aria-invalid', 'true');
    expect(techCombobox).toHaveAttribute('aria-describedby', alert.id);
  });

  it('clears the stale techIcons alert immediately when the stale chip is removed', async () => {
    const [seedProject] = seedProjects;
    if (!seedProject) {
      throw new Error('seed project is missing');
    }
    const project: Project = { ...seedProject, techIcons: ['cobol'] };
    renderEdit(project);

    fireEvent.change(titleInput(), { target: { value: 'Dirty project title' } });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('projectTechRequired');
    expect(updateArgs()).toHaveLength(0);

    const cobolChip = screen.getByText('cobol');
    fireEvent.click(within(cobolChip).getByRole('button', { name: 'comboboxRemove' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(updateArgs()).toHaveLength(0);
  });
});

describe('ProjectForm: create payload (E2 §4.2)', () => {
  it('sends a flat create DTO without id/createdAt/updatedAt and toasts success', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(screen.getByLabelText('projectFieldYear'), {
      target: { value: '2025' },
    });
    fireEvent.click(saveButton());

    await waitFor(() => expect(createBodies()).toHaveLength(1));
    const body = createBodies()[0] as Record<string, unknown>;

    expect(body).toMatchObject({
      title: 'Test Project',
      description: { en: 'English description', ru: 'Описание' },
      link: null,
      image: '/images/projects/photo.webp',
      category: 'other',
      status: 'completed',
      featured: false,
      year: 2025,
    });
    // Blank metric rows are dropped (no key at all).
    expect(body).not.toHaveProperty('metrics');
    // The backend owns identity and timestamps.
    expect(body).not.toHaveProperty('id');
    expect(body).not.toHaveProperty('createdAt');
    expect(body).not.toHaveProperty('updatedAt');

    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
    // Create mode returns to a blank pristine form (§9 saved → idle).
    await waitFor(() => expect(saveButton()).toBeDisabled());
    expect(titleInput()).toHaveValue('');
  });

  it('accepts an empty title as a valid create (rev.4 — "" is the CLEAR value)', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(titleInput(), { target: { value: '' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(createBodies()).toHaveLength(1));
    expect(createBodies()[0]).toMatchObject({ title: '' });
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
  });

  it('accepts a create with NO image (rev.4 — "" is in the union)', async () => {
    renderCreate();

    fireEvent.change(titleInput(), { target: { value: 'Test Project' } });
    fireEvent.change(screen.getByLabelText('projectFieldDescription · EN'), {
      target: { value: 'English description' },
    });
    fireEvent.change(screen.getByLabelText('projectFieldDescription · RU'), {
      target: { value: 'Описание' },
    });
    fireEvent.click(screen.getByRole('combobox', { name: 'projectFieldTech' }));
    fireEvent.mouseDown(
      screen.getByRole('option', {
        name: TECHNOLOGIES_SEED[0]?.name ?? 'React',
      }) as HTMLElement
    );
    fireEvent.click(saveButton());

    await waitFor(() => expect(createBodies()).toHaveLength(1));
    expect(createBodies()[0]).toMatchObject({ image: '' });
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
  });

  it('accepts a create while techIcons is empty (rev.4 — [] is valid)', async () => {
    renderCreate();

    fireEvent.change(titleInput(), { target: { value: 'No tech yet' } });
    await uploadImageFile();
    fireEvent.change(screen.getByLabelText('projectFieldDescription · EN'), {
      target: { value: 'English' },
    });
    fireEvent.change(screen.getByLabelText('projectFieldDescription · RU'), {
      target: { value: 'Описание' },
    });
    fireEvent.click(saveButton());

    await waitFor(() => expect(createBodies()).toHaveLength(1));
    expect(createBodies()[0]).toMatchObject({ techIcons: [] });
  });

  it('sends the uploaded /images/projects path verbatim', async () => {
    uploadMocks.upload.mockResolvedValueOnce({
      ok: true,
      file: { key: '/images/projects/dragonfly.webp', width: 1200, height: 900, variants: [] },
    });
    renderCreate();

    await fillMinimalValid();
    fireEvent.click(saveButton());

    await waitFor(() => expect(createBodies()).toHaveLength(1));
    expect(createBodies()[0]).toMatchObject({ image: '/images/projects/dragonfly.webp' });
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
  });

  it('surfaces an RFC 7807 create failure, logs x-request-id and keeps the form filled', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.createError = problemError('req-create-1');

    renderCreate();
    await fillMinimalValid();
    fireEvent.click(saveButton());

    expect(await screen.findByTestId('project-form-error')).toHaveTextContent(
      'Validation failed: Title is taken (422)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminMyWork] project save failed', {
      status: 422,
      requestId: 'req-create-1',
    });
    expect(createBodies()).toHaveLength(1);
    // No exit/reset on failure — the user retries the same form.
    expect(titleInput()).toHaveValue('Test Project');
    expect(saveButton()).toBeEnabled();
  });
});

describe('ProjectForm: update payload (E2 §4.2)', () => {
  it('sends { id, body }, omits the empty image and never client-stamps timestamps', async () => {
    const project: Project = {
      ...(seedProjects[0] as Project),
      image: '',
      link: null,
    };
    const { onExitEdit } = renderEdit(project);

    fireEvent.change(titleInput(), { target: { value: 'Renamed Title' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(updateArgs()).toHaveLength(1));
    const [arg] = updateArgs();
    expect(arg?.id).toBe(project.id);
    const body = arg?.body as Record<string, unknown>;
    expect(body).toMatchObject({
      title: 'Renamed Title',
      link: null,
      category: project.category,
      status: project.status,
      featured: project.featured,
      year: project.year,
    });
    // Update bodies omit an empty image; identity/timestamps never ride the body.
    expect(body).not.toHaveProperty('image');
    expect(body).not.toHaveProperty('id');
    expect(body).not.toHaveProperty('createdAt');
    expect(body).not.toHaveProperty('updatedAt');

    expect(onExitEdit).toHaveBeenCalledTimes(1);
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaved', type: 'success' });
    // Pristine again after save → Save disabled.
    await waitFor(() => expect(saveButton()).toBeDisabled());
  });

  it('surfaces an RFC 7807 update failure, logs x-request-id and stays open', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.updateError = problemError('req-update-1');
    const project = seedProjects[0] as Project;
    const { onExitEdit } = renderEdit(project);

    fireEvent.change(titleInput(), { target: { value: 'Renamed Title' } });
    fireEvent.click(saveButton());

    expect(await screen.findByTestId('project-form-error')).toHaveTextContent(
      'Validation failed: Title is taken (422)'
    );
    expect(addToast).toHaveBeenCalledWith({ message: 'projectSaveError', type: 'error' });
    expect(errorSpy).toHaveBeenCalledWith('[AdminMyWork] project save failed', {
      status: 422,
      requestId: 'req-update-1',
    });
    expect(onExitEdit).not.toHaveBeenCalled();
    expect(updateArgs()).toHaveLength(1);
  });
});

// ============================================
// FileUpload → save-to-directory (plan_project_images rev.4)
// ============================================

describe('ProjectForm: FileUpload (rev.4)', () => {
  it('stores the uploaded path and sends it in the create body (OPEN-7)', async () => {
    renderCreate();
    fireEvent.change(titleInput(), { target: { value: 'Test Project' } });
    fireEvent.change(screen.getByLabelText('projectFieldDescription · EN'), {
      target: { value: 'English description' },
    });
    fireEvent.change(screen.getByLabelText('projectFieldDescription · RU'), {
      target: { value: 'Описание' },
    });
    fireEvent.click(screen.getByRole('combobox', { name: 'projectFieldTech' }));
    fireEvent.mouseDown(
      screen.getByRole('option', {
        name: TECHNOLOGIES_SEED[0]?.name ?? 'React',
      }) as HTMLElement
    );

    await uploadImageFile();

    expect(await screen.findByText('/images/projects/photo.webp')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(saveButton());
    await waitFor(() => expect(createBodies()).toHaveLength(1));
    expect(createBodies()[0]).toMatchObject({ image: '/images/projects/photo.webp' });
  });

  it('passes blob and name to the backend upload (second upload included)', async () => {
    renderCreate();

    await uploadImageFile('first.png');
    expect(uploadMocks.upload).toHaveBeenCalledTimes(1);

    await uploadImageFile('second.png');

    expect(uploadMocks.upload).toHaveBeenCalledTimes(2);
    expect(uploadMocks.upload).toHaveBeenLastCalledWith({
      blob: expect.any(Blob),
      name: 'second.webp',
    });
  });

  it('shows projectFileUploadSaveError when the backend upload fails', async () => {
    uploadMocks.upload.mockResolvedValueOnce({ ok: false, reason: 'write-failed' });
    renderCreate();

    fireEvent.change(fileInput(), {
      target: { files: [new File(['x'], 'photo.png', { type: 'image/png' })] },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('projectFileUploadSaveError');
    expect(screen.queryByText(/^\/images\/projects\//)).not.toBeInTheDocument();
  });
});

// ============================================
// metrics bullet rows (mywork-metrics-bullet-rows, SPEC R-1/R-2)
// ============================================

describe('ProjectForm: metrics bullet rows (mywork-metrics-bullet-rows)', () => {
  const metricBlock = () => screen.getByTestId('project-metrics');
  const metricRows = () => within(metricBlock()).getAllByRole('textbox');
  const metricButtons = (name: string) => within(metricBlock()).getAllByRole('button', { name });

  it('edit mode renders one input row per metric from defaultValues (R-1)', () => {
    const project: Project = {
      ...(seedProjects[0] as Project),
      metrics: ['1M+ users', '99.9% uptime'],
    };
    renderEdit(project);

    const rows = metricRows();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveValue('1M+ users');
    expect(rows[1]).toHaveValue('99.9% uptime');
    // Row labels follow the JobForm `blockLabel-<N>` pattern.
    expect(rows[0]).toHaveAttribute('aria-label', 'projectFieldMetrics-1');
  });

  it('create mode starts with exactly ONE empty metric row (R-1)', () => {
    renderCreate();

    const rows = metricRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveValue('');
  });

  it('Add metric appends an empty row (R-2)', () => {
    renderCreate();

    fireEvent.click(screen.getByRole('button', { name: 'projectMetricAdd' }));

    const rows = metricRows();
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveValue('');
  });

  it('remove deletes its row and the action matrix collapses at one row (R-1/R-2)', () => {
    const project: Project = { ...(seedProjects[0] as Project), metrics: ['Alpha', 'Beta'] };
    renderEdit(project);

    const removes = metricButtons('projectMetricRemove');
    expect(removes).toHaveLength(2);
    fireEvent.click(removes[0] as HTMLElement);

    const after = metricRows();
    expect(after).toHaveLength(1);
    expect(after[0]).toHaveValue('Beta');
    // JobForm disabled matrix: ↑ first, ↓ last, × length<=1.
    expect(metricButtons('projectMetricUp')[0]).toBeDisabled();
    expect(metricButtons('projectMetricDown')[0]).toBeDisabled();
    expect(metricButtons('projectMetricRemove')[0]).toBeDisabled();
  });

  it('move down/up reorders the rows via the IconButtons (R-2)', () => {
    const project: Project = { ...(seedProjects[0] as Project), metrics: ['First', 'Second'] };
    renderEdit(project);

    fireEvent.click(metricButtons('projectMetricDown')[0] as HTMLElement);
    let rows = metricRows();
    expect(rows[0]).toHaveValue('Second');
    expect(rows[1]).toHaveValue('First');

    fireEvent.click(metricButtons('projectMetricUp')[1] as HTMLElement);
    rows = metricRows();
    expect(rows[0]).toHaveValue('First');
    expect(rows[1]).toHaveValue('Second');
  });

  it('round-trip: rows reach the create body and blank rows are dropped (R-3/R-4)', async () => {
    renderCreate();

    await fillMinimalValid();
    fireEvent.change(metricRows()[0] as HTMLElement, { target: { value: 'One metric' } });
    fireEvent.click(screen.getByRole('button', { name: 'projectMetricAdd' }));
    fireEvent.change(metricRows()[1] as HTMLElement, { target: { value: 'Two metric' } });
    fireEvent.click(screen.getByRole('button', { name: 'projectMetricAdd' })); // trailing blank
    fireEvent.click(saveButton());

    await waitFor(() => expect(createBodies()).toHaveLength(1));
    expect(createBodies()[0]).toMatchObject({ metrics: ['One metric', 'Two metric'] });
  });
});
