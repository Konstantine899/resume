// ============================================
// AdminTechnologiesPage — page-level modal criteria (technologies-crud WU-4)
// + E2 §4.1 server-backed catalog / About stack guard
// ============================================
//
// The PAGE owns the form modal (A7 Save closes, A8 Cancel/ESC close, A12
// one dialog at a time); TechnologiesList.test.tsx owns the confirm
// modal's internals (D6 guard, mutation failure). This file wires the REAL
// storeReducers and seeds the server-backed read models through the same
// `getTechnologies` / `getProjects` fulfilled actions the real queries
// produce (E2 §4.1/§4.2). The mutations are mocked so page flows stay
// offline; on success the mock mirrors the tag-invalidation refetch.
//
// D6 note: `usedKeys` is derived here from `selectAllProjects` AND
// `selectAboutContent` — a key referenced by ANY project OR the About
// section stack cannot be deleted.

import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PROJECTS } from '@/entities/Project';
import { TECHNOLOGIES_SEED, type Technology } from '@/entities/Technology';
import type { PublicAboutDto, PublicProjectDto, TechnologyUpsertDto } from '@/shared/api';
import { renderAdminPage } from '@/shared/tests';
import { storeReducers } from '@/storeReducers';
import { AdminTechnologiesPage } from './AdminTechnologiesPage';

// Fixture media key (UUID-shaped, zero-padded on purpose: no secret-like
// entropy, so secret scanners do not flag a fake test upload).
const uploadedMediaKey = '00000000-0000-4000-8000-000000000001.svg';

const { requests, addToast, uploadMocks, state, holder } = vi.hoisted(() => ({
  requests: {
    upsertCalls: [] as unknown[],
    deleteCalls: [] as string[],
  },
  addToast: vi.fn(),
  // The backend upload seam replaced the File-System-Access write.
  uploadMocks: {
    upload: vi.fn(async (_params: { blob: Blob; name: string }) => ({
      ok: true as const,
      file: { key: uploadedMediaKey, width: 24, height: 24, variants: [] },
    })),
    remove: vi.fn(async (_key: string) => true),
  },
  // Mutations are mocked but the mock needs the live store to simulate the
  // tag-invalidation refetch the real RTK Query mutation triggers.
  state: {
    store: null as unknown,
  },
  holder: {
    technologies: [] as Technology[],
  },
}));

const seedTechnologiesAction = (technologies: Technology[]) => ({
  type: 'api/executeQuery/fulfilled',
  payload: technologies,
  meta: {
    arg: {
      endpointName: 'getTechnologies',
      originalArgs: undefined,
      queryCacheKey: 'getTechnologies(undefined)',
      type: 'query',
    },
    requestId: 'admin-technologies-page-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: Date.now(),
  },
});

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();

  const okResult = (value: unknown) => {
    const promise = Promise.resolve(value);
    return Object.assign(promise, { unwrap: () => promise });
  };

  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        upsertTechnology: {
          ...actual.apiSlice.endpoints.upsertTechnology,
          initiate: ((dto: TechnologyUpsertDto & { name?: string }) => {
            requests.upsertCalls.push(dto);
            const result = okResult(dto);
            return (dispatch: (action: unknown) => unknown) => {
              const store = state.store as {
                dispatch: (action: unknown) => unknown;
              } | null;
              if (store) {
                const current = holder.technologies;
                const exists = current.some((tech) => tech.key === dto.key);
                const next: Technology[] = exists
                  ? current.map((tech) =>
                      tech.key === dto.key
                        ? {
                            ...tech,
                            url: dto.url,
                            ...(dto.invertInDark !== undefined
                              ? { invertInDark: dto.invertInDark }
                              : {}),
                          }
                        : tech
                    )
                  : [
                      ...current,
                      {
                        key: dto.key,
                        name: dto.key,
                        url: dto.url,
                        ...(dto.invertInDark !== undefined
                          ? { invertInDark: dto.invertInDark }
                          : {}),
                      },
                    ];
                holder.technologies = next;
                dispatch(seedTechnologiesAction(next));
              }
              return result;
            };
          }) as unknown as typeof actual.apiSlice.endpoints.upsertTechnology.initiate,
        },
        deleteTechnology: {
          ...actual.apiSlice.endpoints.deleteTechnology,
          initiate: ((key: string) => {
            requests.deleteCalls.push(key);
            const result = okResult({});
            return (dispatch: (action: unknown) => unknown) => {
              const store = state.store as {
                dispatch: (action: unknown) => unknown;
              } | null;
              if (store) {
                holder.technologies = holder.technologies.filter((tech) => tech.key !== key);
                dispatch(seedTechnologiesAction(holder.technologies));
              }
              return result;
            };
          }) as unknown as typeof actual.apiSlice.endpoints.deleteTechnology.initiate,
        },
      },
    },
  };
});

// tech-icon-upload A1: the form uploads icons through the backend seam —
// mocked here so page-level flows never touch the network or filesystem.
vi.mock('@/shared/lib/imageUpload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/imageUpload')>()),
  uploadImage: uploadMocks.upload,
  uploadLegacyImage: uploadMocks.upload,
  removeMedia: uploadMocks.remove,
}));

// Identity t(): raw keys in assertions; known options render as
// `${key}:${values}` (confirm/subtitle copy proves it names the record).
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

const createTestStore = () => configureStore({ reducer: storeReducers });
type Store = ReturnType<typeof createTestStore>;
type TechState = ReturnType<Store['getState']>['technologies'];

/** Seed the myWork read model through the `getProjects` fulfilled action. */
const seedProjects = (store: Store, projects: PublicProjectDto[]) => {
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: projects,
    meta: {
      arg: {
        endpointName: 'getProjects',
        originalArgs: undefined,
        queryCacheKey: 'getProjects(undefined)',
        type: 'query',
      },
      requestId: 'admin-technologies-page-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

/** Seed the server-backed technologies catalog through `getTechnologies`. */
const seedTechnologies = (store: Store, technologies: Technology[]) => {
  store.dispatch(seedTechnologiesAction(technologies));
};

/** Seed the About section stack (D6 usedKeys union) via the public read model. */
const seedAboutStack = (store: Store, stack: string[]) => {
  const about: PublicAboutDto = {
    fullName: 'Ada Lovelace',
    descriptions: [],
    stats: {},
    ctaLabel: null,
    stack,
  };
  store.dispatch({
    type: 'api/executeQuery/fulfilled',
    payload: about,
    meta: {
      arg: {
        endpointName: 'getPublicAbout',
        originalArgs: undefined,
        queryCacheKey: 'getPublicAbout(undefined)',
        type: 'query',
      },
      requestId: 'admin-technologies-page-about-test',
      requestStatus: 'fulfilled',
      fulfilledTimeStamp: Date.now(),
    },
  });
};

const renderPage = (options: { aboutStack?: string[]; emptyCatalog?: boolean } = {}) => {
  const store = createTestStore();
  const technologies = options.emptyCatalog ? [] : TECHNOLOGIES_SEED;
  seedTechnologies(store, technologies);
  holder.technologies = technologies;
  if (options.aboutStack !== undefined) {
    seedAboutStack(store, options.aboutStack);
  }
  seedProjects(store, PROJECTS);
  state.store = store;
  renderAdminPage(<AdminTechnologiesPage />, { store });
  return store;
};

const catalogOf = (store: Store): TechState => store.getState().technologies;

const openDialog = async () => screen.findByRole('dialog');

const keyInput = () => screen.getByLabelText('adminTechKeyLabel');
const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;

/** Drive the raw-SVG FileUpload pipeline against the mocked backend upload. */
const uploadSvg = async (fileName = 'tech-logo.svg') => {
  fireEvent.change(fileInput(), {
    target: { files: [new File(['<svg/>'], fileName, { type: 'image/svg+xml' })] },
  });
  await screen.findByText('adminTechIconUploadSelected');
};

/**
 * Default page size is 5 (owner directive 2026-10-17) — page 1 shows only
 * react/nextjs/typescript/javascript/tailwind. Any assertion on a seed key
 * beyond the first five must widen the window to 20 first.
 */
const showAllRows = () => {
  const group = screen.getByRole('group', { name: 'perPageLabel' });
  fireEvent.click(within(group).getByRole('button', { name: '20' }));
};

beforeEach(() => {
  localStorage.clear();
  requests.upsertCalls.length = 0;
  requests.deleteCalls.length = 0;
  state.store = null;
  holder.technologies = [];
  addToast.mockClear();
  uploadMocks.upload.mockClear();
  uploadMocks.remove.mockClear();
  // URL.createObjectURL is missing in jsdom — patch the REAL URL class
  // (Object.create(URL) breaks `new URL()` inside zod v4 — ProjectForm gotcha).
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:preview');
      static revokeObjectURL = vi.fn();
    }
  );
  uploadMocks.upload.mockImplementation(async (_params: { blob: Blob; name: string }) => ({
    ok: true as const,
    file: { key: uploadedMediaKey, width: 24, height: 24, variants: [] },
  }));
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('AdminTechnologiesPage — rendering', () => {
  it('renders the seed catalog rows (14 entries)', () => {
    renderPage();
    // Default size 5 shows the first five rows only — widen to 20 to see
    // the WHOLE 14-entry seed; each row carries its key testid.
    showAllRows();
    for (const key of ['react', 'nextjs', 'python', 'postgresql']) {
      expect(screen.getByTestId(`tech-row-${key}`)).toBeInTheDocument();
    }
    expect(screen.getAllByTestId(/^tech-row-/)).toHaveLength(14);
  });

  it('shows the EmptyState only when the catalog is empty', () => {
    renderPage();
    expect(screen.queryByText('adminTechnologiesEmpty')).not.toBeInTheDocument();
  });

  it('renders the EmptyState for an empty server catalog', () => {
    renderPage({ emptyCatalog: true });
    expect(screen.getByText('adminTechnologiesEmpty')).toBeInTheDocument();
    expect(screen.queryAllByTestId(/^tech-row-/)).toHaveLength(0);
  });
});

describe('AdminTechnologiesPage — form modal (A7/A8/A12)', () => {
  it('«Add» opens ONE dialog with an empty create form', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'adminTechnologiesAdd' }));

    const dialog = await openDialog();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(dialog).getByTestId('technology-form')).toBeInTheDocument();
    expect(keyInput()).toHaveValue('');
  });

  it('A7: a valid Save sends the upsert DTO without name, refetches and closes the modal', async () => {
    const store = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'adminTechnologiesAdd' }));
    await openDialog();

    await uploadSvg('svelte.svg');
    fireEvent.change(keyInput(), { target: { value: 'svelte' } });
    fireEvent.click(screen.getByRole('button', { name: 'adminTechSave' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(requests.upsertCalls).toEqual([
      { key: 'svelte', url: uploadedMediaKey, invertInDark: false },
    ]);
    expect(requests.upsertCalls[0]).not.toHaveProperty('name');
    expect(catalogOf(store).some((tech) => tech.key === 'svelte')).toBe(true);
    expect(catalogOf(store).find((tech) => tech.key === 'svelte')?.url).toBe(uploadedMediaKey);
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'adminTechSaved', type: 'success' })
    );
  });

  it('A8: Cancel closes the dialog without sending a mutation', async () => {
    const store = renderPage();
    const before = catalogOf(store).length;
    fireEvent.click(screen.getByRole('button', { name: 'adminTechnologiesAdd' }));
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'adminTechCancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(catalogOf(store)).toHaveLength(before);
    expect(requests.upsertCalls).toHaveLength(0);
  });

  it('ESC closes the dialog', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'adminTechnologiesAdd' }));
    await openDialog();

    // Kit Modal listens on document (layerManager / useModalRoot M7).
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('A12: opening Edit while the form is open still yields ONE dialog', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'adminTechnologiesAdd' }));
    await openDialog();

    // jsdom ignores overlays — target the FIRST row's Edit (seed order
    // starts at `react`) so the query stays unambiguous.
    fireEvent.click(
      screen.getAllByRole('button', { name: 'adminTechnologiesEdit' })[0] as HTMLElement
    );
    await waitFor(() => {
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
    });
  });
});

describe('AdminTechnologiesPage — edit mode (D7)', () => {
  it('Edit prefills the record, DISABLES the key and subtitles the modal with it', async () => {
    renderPage();
    fireEvent.click(
      screen.getAllByRole('button', { name: 'adminTechnologiesEdit' })[0] as HTMLElement
    );
    const dialog = await openDialog();

    expect(keyInput()).toBeDisabled();
    // tech-icon-upload: no URL input anymore — the icon block is a FileUpload.
    expect(within(dialog).getByTestId('technology-form')).toBeInTheDocument();
    expect(within(dialog).getByText('adminTechFormSubtitle:react')).toBeInTheDocument();
  });

  it('edit Save with a new upload sends the raw media key for the ORIGINAL key (D7)', async () => {
    const store = renderPage();
    fireEvent.click(
      screen.getAllByRole('button', { name: 'adminTechnologiesEdit' })[0] as HTMLElement
    );
    await openDialog();

    await uploadSvg('react-19.svg');
    fireEvent.click(screen.getByRole('button', { name: 'adminTechSave' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(requests.upsertCalls).toEqual([
      { key: 'react', url: uploadedMediaKey, invertInDark: true },
    ]);
    const react = catalogOf(store).find((tech) => tech.key === 'react');
    expect(react?.url).toBe(uploadedMediaKey);
    // No duplicate record was created under a new key.
    expect(catalogOf(store).filter((tech) => tech.key === 'react')).toHaveLength(1);
  });
});

describe('AdminTechnologiesPage — D6 usedKeys wiring', () => {
  it('deleting a key referenced by a project is REFUSED — error inside the open modal, store untouched', async () => {
    const store = renderPage();
    const before = catalogOf(store);

    // `react` is referenced by seed projects' techIcons.
    fireEvent.click(
      screen.getAllByRole('button', { name: 'adminTechnologiesDelete' })[0] as HTMLElement
    );
    const confirm = await openDialog();
    fireEvent.click(within(confirm).getByRole('button', { name: 'adminTechnologiesDelete' }));

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('adminTechDeleteInUse');
    // Modal stays open (the error renders INSIDE it).
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(catalogOf(store)).toEqual(before);
    expect(requests.deleteCalls).toHaveLength(0);
  });

  it('deleting a key referenced ONLY by the About stack is REFUSED', async () => {
    const store = renderPage({ aboutStack: ['python'] });
    const before = catalogOf(store);

    // `python` is NOT referenced by any seed project's techIcons — only by
    // the About section stack seeded above. It sits off the default page.
    showAllRows();
    const pythonRow = screen.getByTestId('tech-actions-python');
    fireEvent.click(within(pythonRow).getByRole('button', { name: 'adminTechnologiesDelete' }));
    const confirm = await openDialog();
    fireEvent.click(within(confirm).getByRole('button', { name: 'adminTechnologiesDelete' }));

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('adminTechDeleteInUse');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(catalogOf(store)).toEqual(before);
    expect(requests.deleteCalls).toHaveLength(0);
  });

  it('deleting a FREE key succeeds — delete mutation, row gone, modal closed', async () => {
    const store = renderPage();
    // `d3js` is NOT referenced by any seed project's techIcons or the About
    // stack — it sits at position 14, off the default 5-row page.
    showAllRows();
    const d3jsRow = screen.getByTestId('tech-actions-d3js');
    fireEvent.click(within(d3jsRow).getByRole('button', { name: 'adminTechnologiesDelete' }));
    const confirm = await openDialog();
    fireEvent.click(within(confirm).getByRole('button', { name: 'adminTechnologiesDelete' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(requests.deleteCalls).toEqual(['d3js']);
    expect(screen.queryByTestId('tech-row-d3js')).not.toBeInTheDocument();
    expect(catalogOf(store).some((tech) => tech.key === 'd3js')).toBe(false);
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'adminTechDeleted', type: 'success' })
    );
  });
});
