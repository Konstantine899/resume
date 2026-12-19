// ============================================
// AdminSkillsPage — page-level modal criteria (E2 §4.3 server-backed)
// ============================================
//
// The PAGE owns the form modal (A7 Save closes, A8 Cancel/ESC/overlay,
// A12 one open modal at a time); SkillsEditorList.test.tsx owns the
// confirm modal's internals (OPEN-4/9/10). This file wires the REAL
// storeReducers and seeds the server-backed read models through the same
// `getSkills` / `technologies` actions the real app produces, then mocks
// the skills mutations so page flows stay offline. On success the mock
// mirrors the tag-invalidation refetch by dispatching a fresh fulfilled
// `getSkills` action.
//
// A12 note: jsdom ignores the modal overlay, so «one modal at a time» is
// structural here — a single `form` state renders ONE dialog, and in a
// real browser the overlay blocks the list behind an open form.

import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SkillCategoryData } from '@/entities/Skill';
import { TECHNOLOGIES_SEED, seedTechnologies, setAll } from '@/entities/Technology';
import type { PublicSkillCategoryDto, SkillCategoryUpsertDto } from '@/shared/api';
import { renderAdminPage } from '@/shared/tests';
import { storeReducers } from '@/storeReducers';
import { AdminSkillsPage } from './AdminSkillsPage';

const REACT_ICON = 'https://cdn.example/react.svg';
const NODEJS_ICON = TECHNOLOGIES_SEED.find((tech) => tech.key === 'nodejs')?.url as string;

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    upsertCalls: [] as unknown[],
    deleteCalls: [] as string[],
    upsertError: null as unknown,
    deleteError: null as unknown,
  },
  addToast: vi.fn(),
  // Live domain snapshot the mutation mock updates so the post-mutation
  // `getSkills` fulfilled action re-seeds the store with fresh records.
  holder: {
    skills: [] as SkillCategoryData[],
  },
}));

/** Seed the adminSkills read model through the real `getSkills` fulfilled action. */
const seedSkillsAction = (categories: SkillCategoryData[]) => ({
  type: 'api/executeQuery/fulfilled',
  payload: categories as unknown as PublicSkillCategoryDto[],
  meta: {
    arg: {
      endpointName: 'getSkills',
      originalArgs: undefined,
      queryCacheKey: 'getSkills(undefined)',
      type: 'query',
    },
    requestId: 'admin-skills-page-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: Date.now(),
  },
});

// Partial mock of the API slice: mutations resolve/reject through `.unwrap()`
// and mirror the post-mutation tag-invalidation refetch on success.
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

  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        upsertSkillCategory: {
          ...actual.apiSlice.endpoints.upsertSkillCategory,
          initiate: ((body: SkillCategoryUpsertDto) => {
            requests.upsertCalls.push(body);
            return (dispatch: (action: unknown) => unknown) => {
              if (requests.upsertError !== null) return errorResult(requests.upsertError);
              const next = body as unknown as SkillCategoryData;
              const exists = holder.skills.some((entry) => entry.category === body.category);
              holder.skills = exists
                ? holder.skills.map((entry) => (entry.category === body.category ? next : entry))
                : [...holder.skills, next];
              dispatch(seedSkillsAction(holder.skills));
              return okResult(body);
            };
          }) as unknown as typeof actual.apiSlice.endpoints.upsertSkillCategory.initiate,
        },
        deleteSkillCategory: {
          ...actual.apiSlice.endpoints.deleteSkillCategory,
          initiate: ((category: string) => {
            requests.deleteCalls.push(category);
            return (dispatch: (action: unknown) => unknown) => {
              if (requests.deleteError !== null) return errorResult(requests.deleteError);
              holder.skills = holder.skills.filter((entry) => entry.category !== category);
              dispatch(seedSkillsAction(holder.skills));
              return okResult(undefined);
            };
          }) as unknown as typeof actual.apiSlice.endpoints.deleteSkillCategory.initiate,
        },
      },
    },
  };
});

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (detail = 'Save failed', status = 409, requestId = 'req-save-1') => ({
  status,
  data: {
    title: 'Save failed',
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

// Identity t(): raw keys in assertions; known options render as
// `${key}:${values}` (confirm copy proves it names the entity).
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: { name?: string; count?: number; number?: number }) => {
      const parts = [options?.name, options?.count, options?.number].filter(
        (value) => value !== undefined
      );
      return parts.length > 0 ? `${key}:${parts.join(':')}` : key;
    },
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

const SEED_SKILLS: SkillCategoryData[] = [
  {
    category: 'frontend',
    categoryName: 'Frontend',
    technologies: [{ name: 'React', iconSvg: REACT_ICON }],
  },
  {
    category: 'backend',
    categoryName: 'Backend',
    technologies: [{ name: 'Node.js', iconSvg: 'https://cdn.example/nodejs.svg' }],
  },
];

const cloneSkills = (categories: SkillCategoryData[]): SkillCategoryData[] =>
  categories.map((entry) => ({
    ...entry,
    technologies: entry.technologies.map((tech) => ({ ...tech })),
  }));

const createTestStore = () => configureStore({ reducer: storeReducers });
type Store = ReturnType<typeof createTestStore>;

const renderPage = (options: { skills?: SkillCategoryData[] } = {}) => {
  const store = createTestStore();
  // E2 §4.1: Technologies is a server-backed read model whose slice starts
  // empty; seed the catalog the technology form's Select reads.
  store.dispatch(setAll(seedTechnologies()));
  holder.skills = cloneSkills(options.skills ?? SEED_SKILLS);
  store.dispatch(seedSkillsAction(holder.skills));
  const renderedStore = renderAdminPage(<AdminSkillsPage />, { store });
  // Owner directive 2026-10-13: cards are COLLAPSED by default — this
  // page suite exercises forms/rows, so expand every block first.
  screen
    .getAllByRole('button', { name: /skillsExpandCategory/ })
    .forEach((control) => fireEvent.click(control));
  return renderedStore;
};

const categoriesOf = (store: Store): SkillCategoryData[] => store.getState().adminSkills;

const openDialog = async () => screen.findByRole('dialog');

const openCategoryCreate = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'skillsAddCategory' }));
  return openDialog();
};

const fillCategoryName = (name: string) => {
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('skillsCategoryName'), {
    target: { value: name },
  });
};

describe('AdminSkillsPage (modal criteria)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.upsertCalls.length = 0;
    requests.deleteCalls.length = 0;
    requests.upsertError = null;
    requests.deleteError = null;
    holder.skills = [];
    addToast.mockClear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('«Добавить категорию» opens ONE create modal with the category form', async () => {
    renderPage();

    const modal = await openCategoryCreate();

    expect(
      within(modal).getByRole('heading', { level: 2, name: 'skillsAddCategory' })
    ).toBeInTheDocument();
    expect(within(modal).getByTestId('skill-category-form')).toBeInTheDocument();
    // A12: the page renders a single dialog for its single `form` state.
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('«Добавить технологию» opens a modal pinned to its category (title + subtitle)', async () => {
    renderPage();

    const firstAddTech = screen.getAllByRole('button', {
      name: 'skillsAddTechnology',
    })[0] as HTMLElement;
    fireEvent.click(firstAddTech);
    const modal = await openDialog();

    expect(
      within(modal).getByRole('heading', { level: 2, name: 'skillsAddTechnology' })
    ).toBeInTheDocument();
    // Fixed category, «как сейчас muted-строкой» → modal subtitle (SPEC).
    expect(within(modal).getByText('frontend')).toBeInTheDocument();
    expect(within(modal).getByTestId('technology-form')).toBeInTheDocument();
  });

  it('edit technology: prefilled from the catalog; Save upserts the category by derived name', async () => {
    const store = renderPage();

    fireEvent.click(
      within(screen.getByTestId('skill-tech-actions-React')).getByRole('button', {
        name: 'skillsEditTechnology',
      })
    );
    const modal = await openDialog();

    expect(
      within(modal).getByRole('heading', { level: 2, name: 'skillsEditTechnology' })
    ).toBeInTheDocument();
    // The persisted display name maps back to the catalog entry (no legacy link).
    const techSelect = within(modal).getByLabelText('skillsSelectTechnology');
    expect(techSelect).toHaveValue('react');
    expect(within(modal).queryByTestId('skills-tech-legacy-hint')).toBeNull();

    fireEvent.change(techSelect, { target: { value: 'nodejs' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsSave' }));

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsSaved' }))
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(requests.upsertCalls).toEqual([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'Node.js', iconSvg: NODEJS_ICON, invertInDark: false }],
      },
    ]);
    const writtenTech = ((requests.upsertCalls[0] as SkillCategoryUpsertDto).technologies ?? [])[0];
    expect(writtenTech).not.toHaveProperty('techKey');
    expect(writtenTech).not.toHaveProperty('invertInDarkOverride');
    expect(writtenTech).not.toHaveProperty('iconFilter');

    const frontend = categoriesOf(store).find((entry) => entry.category === 'frontend');
    const names = frontend?.technologies.map((tech) => tech.name) ?? [];
    expect(names).toContain('Node.js');
    expect(names).not.toContain('React');
    // The replaced row is rendered under its new identity inside the frontend
    // category block (Node.js also exists in backend, so scope to frontend).
    const frontendBlock = screen.getByTestId('skills-category-block-frontend');
    expect(within(frontendBlock).getByTestId('skill-tech-row-Node.js')).toBeInTheDocument();
    expect(within(frontendBlock).queryByTestId('skill-tech-row-React')).not.toBeInTheDocument();
  });

  it('valid create Save: mutation → refetch → toast skillsSaved → modal closes (A7)', async () => {
    const store = renderPage();

    const modal = await openCategoryCreate();
    // 'methodologies' is the one category free of the two seeded ones.
    fireEvent.change(within(modal).getByLabelText('skillsCategoryType'), {
      target: { value: 'methodologies' },
    });
    fillCategoryName('Method Library');
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsSave' }));

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsSaved' }))
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(requests.upsertCalls).toEqual([
      { category: 'methodologies', categoryName: 'Method Library', technologies: [] },
    ]);
    expect(categoriesOf(store).some((entry) => entry.category === 'methodologies')).toBe(true);
  });

  it('invalid Save: error visible, nothing mutated, modal stays open', async () => {
    const store = renderPage();
    const before = categoriesOf(store).length;

    const modal = await openCategoryCreate();
    // Free category key → the ONLY error is the short display name.
    fireEvent.change(within(modal).getByLabelText('skillsCategoryType'), {
      target: { value: 'methodologies' },
    });
    fillCategoryName('ab'); // < min(3)
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsSave' }));

    expect(await within(modal).findByRole('alert')).toHaveTextContent('skillsErrCategoryName');
    expect(requests.upsertCalls).toEqual([]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(categoriesOf(store)).toHaveLength(before);
  });

  it('mutation failure on Save: RFC 7807 error, toast skillsSaveError, modal open, store unchanged', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.upsertError = problemError('Save failed', 409, 'req-save-1');
    const store = renderPage();
    const before = categoriesOf(store).length;

    const modal = await openCategoryCreate();
    fireEvent.change(within(modal).getByLabelText('skillsCategoryType'), {
      target: { value: 'methodologies' },
    });
    fillCategoryName('Method Library');
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsSave' }));

    expect(await screen.findByTestId('skill-category-form-error')).toHaveTextContent(
      'Save failed: Save failed (409)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsSaveError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminSkills] category save failed', {
      status: 409,
      requestId: 'req-save-1',
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(requests.upsertCalls).toHaveLength(1);
    expect(categoriesOf(store)).toHaveLength(before);
  });

  it('Cancel closes the modal without saving (A8)', async () => {
    const store = renderPage();
    const before = categoriesOf(store).length;

    const modal = await openCategoryCreate();
    fillCategoryName('Method Library'); // dirty, but Cancel must discard
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsCancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests.upsertCalls).toEqual([]);
    expect(addToast).not.toHaveBeenCalled();
    expect(categoriesOf(store)).toHaveLength(before);
  });

  it('ESC closes the modal (A8)', async () => {
    renderPage();
    await openCategoryCreate();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('overlay pointer-down closes the modal (A8)', async () => {
    renderPage();
    await openCategoryCreate();

    const overlay = document.querySelector('[data-dark]');
    // M14: assert existence instead of silently passing when null.
    expect(overlay).not.toBeNull();
    fireEvent.pointerDown(overlay as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('confirm names the entity, then deletes the technology through a full-category upsert', async () => {
    const store = renderPage();

    fireEvent.click(
      within(screen.getByTestId('skill-tech-actions-React')).getByRole('button', {
        name: 'skillsDelete',
      })
    );
    const modal = await openDialog();

    // OPEN-10 «Вариант А»: the confirm subtitle names the technology.
    expect(within(modal).getByText('skillsConfirmDelete:React')).toBeInTheDocument();
    expect(
      within(modal).getByRole('heading', { level: 2, name: 'skillsDelete' })
    ).toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsDeleted' }))
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(requests.upsertCalls).toEqual([
      { category: 'frontend', categoryName: 'Frontend', technologies: [] },
    ]);
    expect(requests.deleteCalls).toEqual([]);
    const frontend = categoriesOf(store).find((entry) => entry.category === 'frontend');
    expect(frontend?.technologies.map((tech) => tech.name)).not.toContain('React');
    expect(screen.queryByTestId('skill-tech-row-React')).not.toBeInTheDocument();
  });

  it('deletes a whole category through the delete mutation and closes the modal', async () => {
    const store = renderPage();

    fireEvent.click(
      within(screen.getByTestId('skill-category-actions-backend')).getByRole('button', {
        name: 'skillsDelete',
      })
    );
    const modal = await openDialog();

    expect(within(modal).getByText('skillsConfirmDeleteCategory:Backend:1')).toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsDeleted' }))
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(requests.deleteCalls).toEqual(['backend']);
    expect(requests.upsertCalls).toEqual([]);
    expect(categoriesOf(store).some((entry) => entry.category === 'backend')).toBe(false);
    expect(screen.queryByTestId('skills-category-block-backend')).not.toBeInTheDocument();
  });
});
