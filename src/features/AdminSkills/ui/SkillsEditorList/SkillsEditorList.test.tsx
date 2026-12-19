// ============================================
// SkillsEditorList tests (plan_admin_panel_edit rev.3, WU-1)
// ============================================
//
// Contract of the per-category rewrite: ONE DataTable per category (block
// order = storage order, OPEN-6), block header = h3 (category name +
// plural count Badge via `skillsCategoryCount`, verdict OPEN-8) + the
// block-level actions (Edit/Add technology/Delete — verdict OPEN-3), no
// category column, EmptyState `skillsCategoryEmpty` instead of a
// placeholder row (verdict OPEN-7), section-level `skillsListEmpty` when
// the STORE is empty. Page and sort are PER TABLE keyed by category (A4):
// clicking a toggle only emits `onSortChange` for its own block (A9) and
// resets that block to page 1; the kit owns the clamp (A10).
//
// The react-redux store is a mutable holder whose dispatched actions
// REALLY mutate the rows, so "the row disappears" is a real assertion,
// not a mocked one. A6 (plan_kit_table): no heading elements inside
// cells — the first cell uses <strong>.
//
// The t() mock renders options as `${key}:${parts}` — `count` for badge
// assertions, `number` for pagination pages, and `name` (WU-6, OPEN-10)
// so the confirm subtitle can prove it NAMES the entity.

import { type SkillCategory, type SkillCategoryData } from '@/entities/Skill';
import type { SkillCategoryUpsertDto } from '@/shared/api';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkillsEditorList } from './SkillsEditorList';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    deleteCalls: [] as string[],
    upsertCalls: [] as unknown[],
    deleteError: null as unknown,
    upsertError: null as unknown,
  },
  addToast: vi.fn(),
  holder: {
    state: {
      adminSkills: [
        {
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [
            { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
            { name: 'TypeScript', iconSvg: 'https://cdn.example/typescript.svg' },
          ],
        },
        {
          category: 'backend',
          categoryName: 'Backend',
          technologies: [{ name: 'Node.js', iconSvg: 'https://cdn.example/nodejs.svg' }],
        },
      ] as SkillCategoryData[],
    },
  },
}));

// Partial mock of the API slice: mutations resolve/reject through `.unwrap()`
// and update the holder (the post-mutation refetch) on success.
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
        deleteSkillCategory: {
          ...actual.apiSlice.endpoints.deleteSkillCategory,
          initiate: ((category: string) => {
            requests.deleteCalls.push(category);
            return () => {
              if (requests.deleteError !== null) return errorResult(requests.deleteError);
              holder.state.adminSkills = holder.state.adminSkills.filter(
                (entry) => entry.category !== category
              );
              return okResult(undefined);
            };
          }) as unknown as typeof actual.apiSlice.endpoints.deleteSkillCategory.initiate,
        },
        upsertSkillCategory: {
          ...actual.apiSlice.endpoints.upsertSkillCategory,
          initiate: ((body: SkillCategoryUpsertDto) => {
            requests.upsertCalls.push(body);
            return () => {
              if (requests.upsertError !== null) return errorResult(requests.upsertError);
              holder.state.adminSkills = holder.state.adminSkills.map((entry) =>
                entry.category === body.category ? (body as unknown as SkillCategoryData) : entry
              );
              return okResult(body);
            };
          }) as unknown as typeof actual.apiSlice.endpoints.upsertSkillCategory.initiate,
        },
      },
    },
  };
});

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (detail = 'Delete failed', status = 409, requestId = 'req-delete-1') => ({
  status,
  data: {
    title: 'Delete failed',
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

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
// Known options render as `${key}:${values}` (name, count, number), so a
// test can verify WHICH option was passed, not just the key.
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

// Store holder instead of StoreProvider: `features → app` is a banned FSD
// hop. Dispatch executes the RTK Query thunk returned by the mocked initiate.
vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useSelector: (selector: (state: typeof holder.state) => unknown) => selector(holder.state),
    useDispatch: () => (action: unknown) =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  };
});

const SEED: SkillCategoryData[] = [
  {
    category: 'frontend',
    categoryName: 'Frontend',
    technologies: [
      { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
      { name: 'TypeScript', iconSvg: 'https://cdn.example/typescript.svg' },
    ],
  },
  {
    category: 'backend',
    categoryName: 'Backend',
    technologies: [{ name: 'Node.js', iconSvg: 'https://cdn.example/nodejs.svg' }],
  },
];

// Owner directive 2026-10-13: cards are COLLAPSED by default. The legacy
// suites below predate that rule, so `renderList` expands every block
// after render (unless `{ expand: false }`); the rev.4 describe covers
// the collapsed default explicitly.
const renderList = (
  props: Partial<React.ComponentProps<typeof SkillsEditorList>> = {},
  { expand = true }: { expand?: boolean } = {}
) => {
  const defaults = {
    onAddCategory: vi.fn(),
    onEditCategory: vi.fn(),
    onAddTechnology: vi.fn(),
    onEditTechnology: vi.fn(),
    onCategoryDeleted: vi.fn(),
    onTechnologyDeleted: vi.fn(),
  };
  const merged = { ...defaults, ...props };
  const utils = render(<SkillsEditorList {...merged} />);
  if (expand) {
    screen
      .getAllByRole('button', { name: /skillsExpandCategory/ })
      .forEach((control) => fireEvent.click(control));
  }
  const rerenderList = (nextProps: Partial<React.ComponentProps<typeof SkillsEditorList>> = {}) =>
    utils.rerender(<SkillsEditorList {...merged} {...nextProps} />);
  return { ...utils, ...merged, rerenderList };
};

/** Buttons of one technology row (row actions, unchanged ids). */
const techActions = (techName: string) =>
  within(screen.getByTestId(`skill-tech-actions-${techName}`));

/** Block-level category actions (Edit/Add technology/Delete) in the header. */
const categoryActions = (categoryId: string) =>
  within(screen.getByTestId(`skill-category-actions-${categoryId}`));

const block = (categoryId: string) =>
  within(screen.getByTestId(`skills-category-block-${categoryId}`));

describe('SkillsEditorList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.deleteCalls.length = 0;
    requests.upsertCalls.length = 0;
    requests.deleteError = null;
    requests.upsertError = null;
    holder.state.adminSkills = SEED.map((entry) => ({
      ...entry,
      technologies: [...entry.technologies],
    }));
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('renders one block per category: h3 + plural badge + its own table (A6 cells)', () => {
    renderList();

    expect(screen.getByRole('heading', { level: 2, name: 'adminSkillsTitle' })).toBeInTheDocument();
    expect(screen.getByText('adminSkillsHint')).toBeInTheDocument();

    // OPEN-6: block order = storage order (frontend first).
    const blocks = screen.getAllByTestId(/^skills-category-block-/);
    expect(blocks).toHaveLength(2);
    expect(within(blocks[0] as HTMLElement).getByRole('heading', { level: 3 })).toHaveTextContent(
      'Frontend'
    );

    // Verdict OPEN-8: the h3 carries name + plural count badge, with the
    // count OPTION passed to the plural key (`${key}:${count}` mock).
    const headings = screen.getAllByRole('heading', { level: 3 });
    expect(headings).toHaveLength(2);
    expect(headings[0]).toHaveTextContent('skillsCategoryCount:2');
    expect(headings[1]).toHaveTextContent('Backend');
    expect(headings[1]).toHaveTextContent('skillsCategoryCount:1');

    // One table per category, named by its caption — no shared flat table.
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(screen.getByRole('table', { name: 'Frontend' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Backend' })).toBeInTheDocument();
    expect(block('frontend').getAllByRole('row')).toHaveLength(3); // header + 2 techs
    expect(block('backend').getAllByRole('row')).toHaveLength(2); // header + 1 tech

    expect(screen.getByTestId('skill-tech-row-React')).toBeInTheDocument();
    expect(screen.getByTestId('skill-tech-row-TypeScript')).toBeInTheDocument();
    expect(screen.getByTestId('skill-tech-row-Node.js')).toBeInTheDocument();

    // A6: the tech cell is <strong>, never a heading (level 3 lives only
    // in the block header, outside the table).
    const techCell = screen.getByTestId('skill-tech-row-React');
    expect(techCell.querySelector('strong')?.textContent).toBe('React');
    expect(techCell.closest('tr')?.querySelector('h1,h2,h3,h4,h5,h6')).toBeNull();
  });

  it('renders tech edit/delete buttons; empty store shows the section empty state', () => {
    const { unmount } = renderList();

    expect(screen.getAllByRole('button', { name: 'skillsEditTechnology' })).toHaveLength(3);
    // 3 tech-row deletes + 2 block-level category deletes.
    expect(screen.getAllByRole('button', { name: 'skillsDelete' })).toHaveLength(5);
    unmount();

    // Empty store → skillsListEmpty, no blocks, no controls (A5 gate).
    holder.state.adminSkills = [];
    render(<SkillsEditorList onAddCategory={vi.fn()} onEditCategory={vi.fn()} />);
    expect(screen.getByText('skillsListEmpty')).toBeInTheDocument();
    expect(screen.queryByTestId(/^skills-category-block-/)).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryAllByTestId(/^skills-pagination-footer/)).toHaveLength(0);
  });

  it('wires category add/edit callbacks', () => {
    const { onAddCategory, onEditCategory } = renderList();

    fireEvent.click(screen.getByRole('button', { name: 'skillsAddCategory' }));
    expect(onAddCategory).toHaveBeenCalledTimes(1);

    // Block-level actions live in the category block's header.
    fireEvent.click(
      categoryActions('frontend').getByRole('button', { name: 'skillsEditCategory' })
    );
    expect(onEditCategory).toHaveBeenCalledWith(expect.objectContaining({ category: 'frontend' }));
  });

  it('wires technology add/edit callbacks with the owning category', () => {
    const { onAddTechnology, onEditTechnology } = renderList();

    fireEvent.click(
      categoryActions('frontend').getByRole('button', { name: 'skillsAddTechnology' })
    );
    expect(onAddTechnology).toHaveBeenCalledWith('frontend');

    fireEvent.click(techActions('React').getByRole('button', { name: 'skillsEditTechnology' }));
    expect(onEditTechnology).toHaveBeenCalledWith('frontend', 'React');
  });

  // ---- rev.3 icon actions tooltips + rev.5 combined trigger (issue #222) ----
  describe('Action tooltips (rev.3, combined trigger rev.5)', () => {
    /**
     * Hover shows the tooltip with the SAME i18n key the button uses as
     * aria-label; unhover hides it again (rev.5: combined hover+focus —
     * the unhover path stays intact when nothing is focused).
     */
    const expectHoverTooltip = async (button: HTMLElement, key: string) => {
      fireEvent.mouseEnter(button);
      expect(await screen.findByRole('tooltip')).toHaveTextContent(key);
      fireEvent.mouseLeave(button);
      await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    };

    it('page header icon button (add category) reveals its tooltip on hover', async () => {
      renderList();

      await expectHoverTooltip(
        screen.getByRole('button', { name: 'skillsAddCategory' }),
        'skillsAddCategory'
      );
    });

    it('block header icon buttons (edit, add technology, delete) reveal their tooltip on hover', async () => {
      renderList();

      const actions = categoryActions('frontend');
      await expectHoverTooltip(
        actions.getByRole('button', { name: 'skillsEditCategory' }),
        'skillsEditCategory'
      );
      await expectHoverTooltip(
        actions.getByRole('button', { name: 'skillsAddTechnology' }),
        'skillsAddTechnology'
      );
      await expectHoverTooltip(
        actions.getByRole('button', { name: 'skillsDelete' }),
        'skillsDelete'
      );
    });

    it('row icon buttons (edit technology, delete) reveal their tooltip on hover', async () => {
      renderList();

      const row = techActions('React');
      await expectHoverTooltip(
        row.getByRole('button', { name: 'skillsEditTechnology' }),
        'skillsEditTechnology'
      );
      await expectHoverTooltip(row.getByRole('button', { name: 'skillsDelete' }), 'skillsDelete');
    });

    it('focus opens the visual tooltip (rev.5: combined hover+focus, issue #222)', async () => {
      renderList();

      fireEvent.focus(screen.getByRole('button', { name: 'skillsAddCategory' }));
      expect(await screen.findByRole('tooltip')).toHaveTextContent('skillsAddCategory');
    });
  });

  // WU-4: pin the placement map after WU-5 — section header / block header / row column.
  it('places every action per the placement map (section / block header / row column)', () => {
    renderList();

    // Section header: «Добавить категорию» lives next to the list h2 — no reset
    // control on the server-backed list (E2 §4.3), NOT inside a category block
    // (OPEN-3 keeps «Добавить технологию» out of here).
    const section = screen.getByTestId('skills-editor-list');
    expect(within(section).getAllByRole('button', { name: 'skillsAddCategory' })).toHaveLength(1);
    expect(within(section).queryByRole('button', { name: 'skillsReset' })).toBeNull();

    // Block header (OPEN-3): exactly Edit category / Add technology / Delete category.
    // rev.3: icon buttons carry no text — the map pins their aria-labels.
    const blockButtons = categoryActions('frontend')
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(blockButtons).toEqual(['skillsEditCategory', 'skillsAddTechnology', 'skillsDelete']);

    // Row actions column: ONLY that technology's Edit + Delete (SPEC) — no add.
    const rowButtons = techActions('React')
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(rowButtons).toEqual(['skillsEditTechnology', 'skillsDelete']);
  });

  it('deletes a technology through Modal confirm: full-category upsert + toast', async () => {
    const { onTechnologyDeleted } = renderList();

    // §6: kit Modal confirm, not window.confirm.
    fireEvent.click(techActions('React').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');
    // OPEN-10 «Вариант А»: the confirm text (subtitle → aria-describedby) NAMES the entity.
    expect(within(modal).getByText('skillsConfirmDelete:React')).toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsDeleted' }))
    );
    // The endpoint replaces the whole category document: only the surviving
    // technology is written, with server-writable icon fields.
    expect(requests.upsertCalls).toEqual([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'TypeScript', iconSvg: 'https://cdn.example/typescript.svg' }],
      },
    ]);
    expect(requests.deleteCalls).toEqual([]);
    await waitFor(() => expect(screen.queryByText('React')).not.toBeInTheDocument());
    expect(onTechnologyDeleted).toHaveBeenCalledWith('frontend', 'React');
  });

  it('technology delete: mutation failure keeps the row/modal and logs x-request-id', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.upsertError = problemError('Technology is in use', 409, 'req-tech-delete-1');
    const { onTechnologyDeleted } = renderList();

    fireEvent.click(techActions('React').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    expect(await screen.findByTestId('skills-editor-delete-error')).toHaveTextContent(
      'Delete failed: Technology is in use (409)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsDeleteError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminSkills] technology delete failed', {
      status: 409,
      requestId: 'req-tech-delete-1',
    });
    expect(requests.upsertCalls).toHaveLength(1);
    expect(requests.deleteCalls).toEqual([]);
    expect(screen.getByText('React')).toBeInTheDocument();
    // OPEN-9: the confirm modal stays OPEN for a retry (unified with the forms).
    const openDialog = screen.getByRole('dialog');
    expect(openDialog).toBeInTheDocument();
    expect(within(openDialog).getByRole('button', { name: 'skillsDelete' })).toBeEnabled();
    expect(onTechnologyDeleted).not.toHaveBeenCalled();
  });

  it('stale technology delete: reports an error, sends no PUT and keeps the modal open', async () => {
    const { onTechnologyDeleted, rerenderList } = renderList();

    fireEvent.click(techActions('React').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');

    holder.state.adminSkills = holder.state.adminSkills.map((entry) =>
      entry.category === 'frontend'
        ? { ...entry, technologies: entry.technologies.filter((tech) => tech.name !== 'React') }
        : entry
    );
    rerenderList();
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    expect(await screen.findByTestId('skills-editor-delete-error')).toHaveTextContent(
      'skillsDeleteError'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsDeleteError', type: 'error' })
    );
    expect(requests.upsertCalls).toEqual([]);
    expect(onTechnologyDeleted).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('technology delete names a preserved technology with an unwritable icon and sends no PUT', async () => {
    holder.state.adminSkills = holder.state.adminSkills.map((entry) =>
      entry.category === 'frontend'
        ? {
            ...entry,
            technologies: [
              ...entry.technologies,
              { name: 'Legacy', iconSvg: '/assets/legacy-Ab12cd34.svg' },
            ],
          }
        : entry
    );
    const { onTechnologyDeleted } = renderList();

    fireEvent.click(techActions('React').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    expect(await screen.findByTestId('skills-editor-delete-error')).toHaveTextContent('Legacy');
    expect(screen.getByTestId('skills-editor-delete-error')).toHaveTextContent(
      'skillsErrIconWritable'
    );
    expect(requests.upsertCalls).toEqual([]);
    expect(onTechnologyDeleted).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('deletes a whole category through Modal confirm and notifies the page', async () => {
    const { onCategoryDeleted } = renderList();

    fireEvent.click(categoryActions('backend').getByRole('button', { name: 'skillsDelete' }));

    const modal = await screen.findByRole('dialog');
    // OPEN-4 + OPEN-10: category confirm names it and shows scale — count when N > 0.
    expect(within(modal).getByText('skillsConfirmDeleteCategory:Backend:1')).toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsDeleted' }))
    );
    expect(requests.deleteCalls).toEqual(['backend']);
    expect(requests.upsertCalls).toEqual([]);
    expect(onCategoryDeleted).toHaveBeenCalledWith('backend');
    // The whole BLOCK disappears with its record.
    await waitFor(() => expect(screen.queryByTestId('skills-category-block-backend')).toBeNull());
    expect(screen.queryByText('Backend')).not.toBeInTheDocument();
  });

  it('category delete failure keeps the block/modal open with an RFC 7807 message', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.deleteError = problemError('Category is locked', 409, 'req-category-delete-1');
    const { onCategoryDeleted } = renderList();

    fireEvent.click(categoryActions('backend').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

    expect(await screen.findByTestId('skills-editor-delete-error')).toHaveTextContent(
      'Delete failed: Category is locked (409)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsDeleteError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminSkills] category delete failed', {
      status: 409,
      requestId: 'req-category-delete-1',
    });
    expect(requests.deleteCalls).toEqual(['backend']);
    expect(onCategoryDeleted).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('skills-category-block-backend')).toBeInTheDocument();
  });

  it('moves focus to «Отмена» after the destructive confirm opens (SPEC §6)', async () => {
    renderList();

    fireEvent.click(techActions('React').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');
    const cancel = within(modal).getByRole('button', { name: 'skillsCancel' });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
  });

  it('category confirm with N=0: names the category and shows NO count (OPEN-4)', async () => {
    holder.state.adminSkills = [
      { category: 'frontend', categoryName: 'Frontend', technologies: [] },
    ];
    renderList();

    fireEvent.click(categoryActions('frontend').getByRole('button', { name: 'skillsDelete' }));
    const modal = await screen.findByRole('dialog');
    // No `count` option → the base key (без количества), but the name is there.
    expect(within(modal).getByText('skillsConfirmDeleteCategory:Frontend')).toBeInTheDocument();
  });

  // ---- Pagination via kit DataTable (plan A5: controls never vanish) ----

  // Shared by the Pagination and Sorting pilots: seed N tech rows per category.
  const makeTechs = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, index) => ({
      name: `${prefix}${index + 1}`,
      iconSvg: 'https://cdn.example/react.svg',
    }));

  const CATEGORIES: SkillCategory[] = ['frontend', 'backend'];

  const setRows = (techsPerCategory: number[]) => {
    holder.state.adminSkills = techsPerCategory.map((count, index) => ({
      category: CATEGORIES[index] as SkillCategory,
      categoryName: `Category ${index + 1}`,
      technologies: makeTechs(`C${index + 1}T`, count),
    }));
  };

  describe('Pagination pilot', () => {
    it('shows controls (size group + nav + range) per block even when everything fits', () => {
      renderList(); // 2 + 1 rows, both blocks ≤ 5

      // A5: every non-empty block renders its own controls.
      expect(screen.getAllByRole('navigation')).toHaveLength(2);
      expect(screen.getAllByTestId(/^skills-pagination-footer/)).toHaveLength(2);
      expect(screen.getAllByText('paginationRange')).toHaveLength(2);
      // Verdict OPEN-1: kit PageSizeGroup (5/10/20, default 5) per block.
      expect(screen.getAllByRole('group', { name: 'perPageLabel' })).toHaveLength(2);
      expect(block('frontend').getByRole('button', { name: '5' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    });

    it('keeps page state independent per block (A4)', async () => {
      setRows([15, 3]); // block1: 15 rows / 5 = 3 pages; block2: 3 → 1 page
      renderList();

      // 3 pages prove the default size is 5, not 12 (kit aria-label
      // `paginationPage` carries the number option).
      expect(
        block('frontend').getByRole('button', { name: 'paginationPage:3' })
      ).toBeInTheDocument();

      fireEvent.click(block('frontend').getByText('2'));
      expect(block('frontend').getByText('2')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').queryByTestId('skill-tech-row-C1T1')).toBeNull();
      expect(block('frontend').getByTestId('skill-tech-row-C1T6')).toBeInTheDocument();

      // The other block is untouched: still its own page 1.
      expect(block('backend').getByText('1')).toHaveAttribute('aria-current', 'page');
      expect(block('backend').getByTestId('skill-tech-row-C2T1')).toBeInTheDocument();

      // Deleting the OTHER block does not disturb this block's page (A4).
      fireEvent.click(categoryActions('backend').getByRole('button', { name: 'skillsDelete' }));
      const modal = await screen.findByRole('dialog');
      fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

      await waitFor(() => expect(screen.queryByTestId('skills-category-block-backend')).toBeNull());
      expect(block('frontend').getByText('2')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').queryByTestId('skill-tech-row-C1T1')).toBeNull();
      expect(block('frontend').getByTestId('skill-tech-row-C1T6')).toBeInTheDocument();
    });

    it('changes the page size per block: reset to page 1, other block untouched', () => {
      setRows([15, 3]);
      renderList();

      fireEvent.click(block('frontend').getByText('2'));
      expect(block('frontend').queryByTestId('skill-tech-row-C1T1')).toBeNull();

      // Verdict OPEN-1: pick 10 in the FRONTEND block only.
      fireEvent.click(
        within(block('frontend').getByRole('group', { name: 'perPageLabel' })).getByRole('button', {
          name: '10',
        })
      );

      // New size → back to page 1 (no hidden top of the re-windowed order).
      expect(block('frontend').getByTestId('skill-tech-row-C1T1')).toBeInTheDocument();
      expect(block('frontend').getByTestId('skill-tech-row-C1T10')).toBeInTheDocument();
      expect(block('frontend').queryByTestId('skill-tech-row-C1T11')).toBeNull();
      expect(
        within(block('frontend').getByRole('group', { name: 'perPageLabel' })).getByRole('button', {
          name: '10',
        })
      ).toHaveAttribute('aria-pressed', 'true');

      // A4: the backend block keeps its own size of 5.
      const backendGroup = within(block('backend').getByRole('group', { name: 'perPageLabel' }));
      expect(backendGroup.getByRole('button', { name: '5' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    });

    it('clamps page to the new totalPages when the last row of the last page is deleted (A10)', async () => {
      setRows([11, 3]); // block1: 11 rows / 5 = 3 pages, page 3 holds C1T11 only
      renderList();

      fireEvent.click(block('frontend').getByText('3'));
      expect(block('frontend').getByTestId('skill-tech-row-C1T11')).toBeInTheDocument();

      fireEvent.click(techActions('C1T11').getByRole('button', { name: 'skillsDelete' }));
      const modal = await screen.findByRole('dialog');
      fireEvent.click(within(modal).getByRole('button', { name: 'skillsDelete' }));

      // 10 rows → 2 pages: the stale page 3 is clamped to page 2 — no empty page.
      await waitFor(() =>
        expect(block('frontend').queryByTestId('skill-tech-row-C1T11')).toBeNull()
      );
      expect(block('frontend').getByText('2')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').getByTestId('skill-tech-row-C1T6')).toBeInTheDocument();
      expect(block('frontend').queryByRole('button', { name: 'paginationPage:3' })).toBeNull();
    });

    it('keeps the current page when a record on that page is edited', () => {
      setRows([15, 3]); // block1: 15 rows / 5 = 3 pages
      const { onEditTechnology } = renderList();

      fireEvent.click(block('frontend').getByText('2'));
      expect(block('frontend').getByText('2')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').queryByTestId('skill-tech-row-C1T1')).toBeNull();

      fireEvent.click(techActions('C1T7').getByRole('button', { name: 'skillsEditTechnology' }));

      expect(onEditTechnology).toHaveBeenCalledWith('frontend', 'C1T7');
      // No router coupling in this component: leaving for the edit form and
      // coming Back cannot reset `page` (manual check in the real router).
      expect(block('frontend').getByText('2')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').queryByTestId('skill-tech-row-C1T1')).toBeNull();
    });
  });

  // ---- Controlled sorting (plan_admin_panel_edit WU-1, kit WU-5 contract) ----
  describe('Sorting (per-block, A4/A9)', () => {
    it('offers a sort toggle on the tech column only (category column is gone)', () => {
      renderList();

      // One toggle per table — no shared flat table, no category column.
      expect(screen.getAllByRole('button', { name: 'technologies' })).toHaveLength(2);
      expect(screen.queryByRole('button', { name: 'projectFieldCategory' })).toBeNull();
      // The actions column is not sortable — its header is plain text.
      expect(screen.queryByRole('button', { name: 'skillsTableActions' })).toBeNull();
      // Unsorted → no aria-sort anywhere (2 tables × 2 columns).
      expect(screen.getAllByRole('columnheader')).toHaveLength(4);
      for (const header of screen.getAllByRole('columnheader')) {
        expect(header).not.toHaveAttribute('aria-sort');
      }
    });

    it('sorts asc → desc → исходный within its block, without touching the other', () => {
      setRows([3, 3]);
      renderList();

      const order = (scope: ReturnType<typeof within>) =>
        scope
          .getAllByRole('row')
          .slice(1) // header row
          .map((row: HTMLElement) => row.querySelector('td')?.textContent ?? '');

      const frontend = block('frontend');
      const backend = block('backend');
      const backendOrderBefore = order(backend);

      fireEvent.click(frontend.getByRole('button', { name: 'technologies' }));
      expect(frontend.getAllByRole('columnheader')[0]).toHaveAttribute('aria-sort', 'ascending');
      expect(order(frontend)).toEqual(['C1T1', 'C1T2', 'C1T3']);
      // A4: sorting one block leaves the other block's sort untouched.
      expect(backend.getAllByRole('columnheader')[0]).not.toHaveAttribute('aria-sort');
      expect(order(backend)).toEqual(backendOrderBefore);

      fireEvent.click(frontend.getByRole('button', { name: 'technologies' }));
      expect(frontend.getAllByRole('columnheader')[0]).toHaveAttribute('aria-sort', 'descending');
      expect(order(frontend)).toEqual(['C1T3', 'C1T2', 'C1T1']);

      // Third click of the same key → back to the исходный порядок.
      fireEvent.click(frontend.getByRole('button', { name: 'technologies' }));
      expect(frontend.getAllByRole('columnheader')[0]).not.toHaveAttribute('aria-sort');
      expect(order(frontend)).toEqual(['C1T1', 'C1T2', 'C1T3']);
    });

    it('resets only its own block to page 1 on sort', () => {
      setRows([15, 3]);
      renderList();

      fireEvent.click(block('frontend').getByText('2'));
      expect(block('frontend').getByText('2')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').queryByTestId('skill-tech-row-C1T1')).toBeNull();

      fireEvent.click(block('frontend').getByRole('button', { name: 'technologies' }));

      // Page returns to 1, so the beginning of the freshly sorted order is
      // what the user actually sees (staying on page 2 would look like a
      // no-op sort) — and only THIS block resets.
      expect(block('frontend').getByText('1')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').getByTestId('skill-tech-row-C1T1')).toBeInTheDocument();
      expect(block('frontend').getAllByRole('columnheader')[0]).toHaveAttribute(
        'aria-sort',
        'ascending'
      );
      expect(block('backend').getAllByRole('columnheader')[0]).not.toHaveAttribute('aria-sort');
    });

    it('renders skillsCategoryEmpty in an empty block (no placeholder row)', () => {
      holder.state.adminSkills = [
        ...SEED.map((entry) => ({ ...entry, technologies: [...entry.technologies] })),
        {
          category: 'devops',
          categoryName: 'DevOps',
          technologies: [],
        },
      ];
      renderList();

      // OPEN-7: the block stays reachable (header actions intact) but its
      // table renders the EmptyState instead of a placeholder row.
      expect(block('devops').getByText('skillsCategoryEmpty')).toBeInTheDocument();
      expect(
        categoryActions('devops').getByRole('button', { name: 'skillsEditCategory' })
      ).toBeInTheDocument();
      expect(block('devops').queryAllByTestId(/^skills-pagination-footer/)).toHaveLength(0);
      expect(block('devops').queryByRole('navigation')).toBeNull();
      // 3 real tech rows total — no placeholder row anywhere.
      expect(screen.getAllByTestId(/^skill-tech-row-/)).toHaveLength(3);
    });
  });

  // ---- rev.4 collapse: cards collapse to a strip (epic skills-card-collapse) ----
  describe('Category card collapse (rev.4)', () => {
    it('renders every card COLLAPSED by default (owner directive 2026-10-13)', () => {
      renderList({}, { expand: false });

      // Captions + expand strips are the initial UI; no tables, no h3.
      expect(screen.getByTestId('skills-category-caption-frontend')).toBeInTheDocument();
      expect(screen.getByTestId('skills-category-caption-backend')).toBeInTheDocument();
      expect(
        block('frontend').getByRole('button', { name: 'skillsExpandCategory:Frontend' })
      ).toBeInTheDocument();
      expect(
        block('backend').getByRole('button', { name: 'skillsExpandCategory:Backend' })
      ).toBeInTheDocument();
      expect(screen.queryAllByRole('table')).toHaveLength(0);
      expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
      // No collapse control while collapsed — only the strip.
      expect(screen.queryByRole('button', { name: /skillsCollapseCategory/ })).toBeNull();
    });

    it('collapses a card: header/table/footer unmount, caption + strip with the expand control appear', () => {
      renderList();

      fireEvent.click(
        block('frontend').getByRole('button', { name: 'skillsCollapseCategory:Frontend' })
      );

      // OPEN-3 r4 + A16: header, actions, table and footer are UNMOUNTED,
      // not CSS-hidden (no focusable leftovers in a hidden tree).
      expect(block('frontend').queryByRole('heading', { level: 3 })).toBeNull();
      expect(screen.queryByRole('table', { name: 'Frontend' })).toBeNull();
      expect(screen.queryByTestId('skill-category-actions-frontend')).toBeNull();
      expect(screen.queryByTestId('skills-pagination-footer-frontend')).toBeNull();

      // OPEN-2 r4 = B1: caption with the category name ABOVE the strip,
      // OUTSIDE the Card (the collapsed card is only the strip).
      const caption = screen.getByTestId('skills-category-caption-frontend');
      expect(caption).toHaveTextContent('Frontend');
      expect(block('frontend').queryByTestId('skills-category-caption-frontend')).toBeNull();

      // The whole strip is the expand control (A17), Plus on its left.
      expect(
        block('frontend').getByRole('button', { name: 'skillsExpandCategory:Frontend' })
      ).toBeInTheDocument();
    });

    it('expands from the strip: card restored (h3 + table + actions), caption gone', () => {
      renderList();

      fireEvent.click(
        block('frontend').getByRole('button', { name: 'skillsCollapseCategory:Frontend' })
      );
      fireEvent.click(
        block('frontend').getByRole('button', { name: 'skillsExpandCategory:Frontend' })
      );

      expect(screen.queryByTestId('skills-category-caption-frontend')).toBeNull();
      expect(block('frontend').getByRole('heading', { level: 3 })).toHaveTextContent('Frontend');
      expect(screen.getByRole('table', { name: 'Frontend' })).toBeInTheDocument();
      expect(screen.getByTestId('skill-category-actions-frontend')).toBeInTheDocument();
      // The collapse control is back for the next toggle.
      expect(
        block('frontend').getByRole('button', { name: 'skillsCollapseCategory:Frontend' })
      ).toBeInTheDocument();
      // Caption appears only for a collapsed card — Backend never gets one.
      expect(screen.queryByTestId('skills-category-caption-backend')).toBeNull();
    });

    it('wires aria-expanded / aria-controls roundtrip on both controls', () => {
      renderList();

      const collapseControl = block('frontend').getByRole('button', {
        name: 'skillsCollapseCategory:Frontend',
      });
      // SPEC rev.4: collapse control = aria-expanded="false" + aria-controls
      // pointing at the content wrapper (the region it hides on click).
      expect(collapseControl).toHaveAttribute('aria-expanded', 'false');
      const controls = collapseControl.getAttribute('aria-controls');
      expect(controls).toBeTruthy();
      const content = document.getElementById(controls ?? '');
      expect(content).toBeInTheDocument();
      expect(content).toContainElement(screen.getByRole('table', { name: 'Frontend' }));

      fireEvent.click(collapseControl);

      // Content wrapper unmounted while collapsed; the strip announces
      // aria-expanded="true" (no aria-controls: its target is unmounted and
      // axe 4.13 flags a dangling idref next to aria-expanded="true").
      expect(document.getElementById(controls ?? '')).toBeNull();
      const strip = block('frontend').getByRole('button', {
        name: 'skillsExpandCategory:Frontend',
      });
      expect(strip).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(strip);

      // Roundtrip: the SAME stable id is back on the collapse control and
      // resolves to the freshly mounted content wrapper again.
      const restored = block('frontend').getByRole('button', {
        name: 'skillsCollapseCategory:Frontend',
      });
      expect(restored).toHaveAttribute('aria-expanded', 'false');
      expect(restored).toHaveAttribute('aria-controls', controls);
      expect(document.getElementById(controls ?? '')).toBeInTheDocument();
    });

    it('keeps collapse state independent per category', () => {
      renderList();

      fireEvent.click(
        block('frontend').getByRole('button', { name: 'skillsCollapseCategory:Frontend' })
      );

      // Frontend collapsed…
      expect(screen.queryByTestId('skills-category-caption-frontend')).toBeInTheDocument();
      expect(screen.queryByRole('table', { name: 'Frontend' })).toBeNull();

      // …while Backend stays fully expanded (per-card state, no coupling).
      expect(screen.queryByTestId('skills-category-caption-backend')).toBeNull();
      expect(block('backend').getByRole('heading', { level: 3 })).toHaveTextContent('Backend');
      expect(screen.getByRole('table', { name: 'Backend' })).toBeInTheDocument();
      expect(
        block('backend').getByRole('button', { name: 'skillsCollapseCategory:Backend' })
      ).toBeInTheDocument();
    });

    it('resets page and sort of a block when it collapses (A16)', () => {
      setRows([15, 3]);
      renderList();

      fireEvent.click(block('frontend').getByText('2'));
      fireEvent.click(block('frontend').getByRole('button', { name: 'technologies' }));
      expect(block('frontend').getAllByRole('columnheader')[0]).toHaveAttribute(
        'aria-sort',
        'ascending'
      );

      fireEvent.click(
        block('frontend').getByRole('button', { name: 'skillsCollapseCategory:Category 1' })
      );
      fireEvent.click(
        block('frontend').getByRole('button', { name: 'skillsExpandCategory:Category 1' })
      );

      // A16: the collapse/expand roundtrip starts over — page 1, default order.
      expect(block('frontend').getByText('1')).toHaveAttribute('aria-current', 'page');
      expect(block('frontend').getAllByRole('columnheader')[0]).not.toHaveAttribute('aria-sort');
      expect(block('frontend').getByTestId('skill-tech-row-C1T1')).toBeInTheDocument();
    });

    it('collapse and strip controls reveal their tooltip on hover (rev.3 pattern)', async () => {
      renderList();

      const collapseControl = block('frontend').getByRole('button', {
        name: 'skillsCollapseCategory:Frontend',
      });
      fireEvent.mouseEnter(collapseControl);
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'skillsCollapseCategory:Frontend'
      );
      fireEvent.mouseLeave(collapseControl);
      await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());

      fireEvent.click(collapseControl);
      const strip = block('frontend').getByRole('button', {
        name: 'skillsExpandCategory:Frontend',
      });
      fireEvent.mouseEnter(strip);
      expect(await screen.findByRole('tooltip')).toHaveTextContent('skillsExpandCategory:Frontend');
    });
  });
});
