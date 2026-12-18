// ============================================
// MyWorkEditorList tests (mywork-detail-table WU-2, SPEC R-1/R-3/R-5)
// ============================================
//
// RED-first contract: the DataTable vitrina is replaced by one COLLAPSED
// ProjectCard per record (Jobs #225 parity) — no pagination, no range
// counter; the header carries the kit sort Select (storage/title/
// category/year) plus the add IconButton (the reset control was relocated
// out of the list). Delete goes through the card Trash2 → kit Modal
// confirm → `deleteProject.initiate(id)` (E2 §4.2: the record id rides the
// arg, the backend owns storage). A failed delete keeps the modal open
// (R-2) and surfaces the RFC 7807 message in the `project-delete-error`
// alert. The react-redux store is a mutable holder.

import type { Project } from '@/entities/Project';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyWorkEditorList } from './MyWorkEditorList';

const { deleteCalls, deleteState, addToast, holder } = vi.hoisted(() => ({
  deleteCalls: [] as string[],
  deleteState: { error: null as unknown },
  addToast: vi.fn(),
  holder: { state: { myWork: [] as Project[] } },
}));

// E2 §4.2 delete seam: the list dispatches `deleteProject.initiate(id)`;
// no storage round-trip remains (the backend is the source of truth).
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
        deleteProject: {
          ...actual.apiSlice.endpoints.deleteProject,
          initiate: ((id: string) => {
            deleteCalls.push(id);
            const result =
              deleteState.error !== null ? errorResult(deleteState.error) : okResult(undefined);
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.deleteProject.initiate,
        },
      },
    },
  };
});

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (requestId = 'req-delete-1') => ({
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

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
// Interpolation renders as `key:values` — confirm subtitles name the
// entity, expand/collapse labels stay addressable.
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: { name?: string; title?: string }) => {
      const parts = [options?.name, options?.title].filter((value) => value !== undefined);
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
// hop; the REAL selectors run against whatever state the test installs.
// Dispatch executes thunk-shaped actions (the RTK `initiate` thunks).
vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useSelector: (selector: (state: { myWork: Project[] }) => unknown) => selector(holder.state),
    useDispatch: () => (action: unknown) =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  };
});

/** Minimal valid record — sort fixtures override title/category/year. */
const makeProject = (id: string, title: string, patch: Partial<Project> = {}): Project => ({
  id,
  title,
  description: { en: '', ru: '' },
  techIcons: [],
  link: null,
  image: '',
  category: 'other',
  status: 'completed',
  featured: false,
  ...patch,
});

/** Sort fixture: insertion order Bravo, Charlie, Alpha (≠ title order). */
const SORT_PROJECTS: Project[] = [
  makeProject('2', 'Bravo', { category: 'saas', year: 2024 }),
  makeProject('3', 'Charlie', { category: 'other', year: 2022 }),
  makeProject('1', 'Alpha', { category: 'ecommerce', year: 2020 }),
];

const seedProjects = [
  makeProject('1', 'Shop'),
  makeProject('2', 'Blog'),
  makeProject('3', 'CRM'),
  makeProject('4', 'Landing'),
  makeProject('5', 'Chat'),
  makeProject('6', 'Todo'),
  makeProject('7', 'Wiki'),
];

const renderList = (props: Partial<React.ComponentProps<typeof MyWorkEditorList>> = {}) => {
  const defaults = {
    onAdd: vi.fn(),
    onEdit: vi.fn(),
    onDeleted: vi.fn(),
  };
  const merged = { ...defaults, ...props };
  render(<MyWorkEditorList {...merged} />);
  return merged;
};

/** Captions in DOM order — every project renders as a collapsed card. */
const captions = (): Array<string | null> =>
  screen.queryAllByTestId(/^project-card-caption-/).map((el) => el.textContent);

const changeSort = (value: string) =>
  fireEvent.change(screen.getByTestId('admin-mywork-sort'), { target: { value } });

/** Collapsed by default — expand the card so its header actions exist. */
const expandCard = (title: string) =>
  fireEvent.click(screen.getByRole('button', { name: `adminMyWorkExpand:${title}` }));

/** Header Trash2 of an EXPANDED card → opens the list-level confirm modal. */
const openConfirmFromCard = (id: string) =>
  fireEvent.click(
    within(screen.getByTestId(`project-card-actions-${id}`)).getByRole('button', {
      name: 'projectDelete',
    })
  );

const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

beforeEach(() => {
  vi.clearAllMocks();
  deleteCalls.length = 0;
  deleteState.error = null;
  holder.state = { myWork: seedProjects };
});

describe('MyWorkEditorList: cards + header (R-1/R-5)', () => {
  it('renders one collapsed card per project in insertion order; no tables', () => {
    renderList();

    expect(captions()).toEqual(['Shop', 'Blog', 'CRM', 'Landing', 'Chat', 'Todo', 'Wiki']);
    expect(screen.getByRole('heading', { level: 2, name: 'adminMyWorkTitle' })).toBeInTheDocument();
    // Collapsed by default — no detail tables in the document.
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders ALL cards — pagination is gone with the DataTable (R-1)', () => {
    renderList();

    // 7 > the old DEFAULT_PAGE_SIZE (5): every record is visible, no window.
    expect(captions()).toHaveLength(7);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByText(/^paginationRange/)).not.toBeInTheDocument();
  });

  it('renders the kit EmptyState instead of cards (R-5)', () => {
    holder.state = { myWork: [] };
    renderList();

    const title = screen.getByText('noProjectsYet');
    expect(title.tagName).toBe('DIV');
    expect(captions()).toHaveLength(0);
  });

  it('header add control is the kit IconButton and fires onAdd', () => {
    const { onAdd } = renderList();

    const add = screen.getByRole('button', { name: 'adminMyWorkAdd' });
    expect(add).toHaveAttribute('data-testid', 'icon-button');

    fireEvent.click(add);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('does NOT render a reset control (relocated out of the list)', () => {
    renderList();

    expect(screen.queryByRole('button', { name: 'projectReset' })).toBeNull();
    expect(screen.queryByText('projectResetConfirm')).toBeNull();
  });

  it('expanded card Pencil fires onEdit with the record id', () => {
    const { onEdit } = renderList();

    expandCard('Shop');
    fireEvent.click(
      within(screen.getByTestId('project-card-actions-1')).getByRole('button', {
        name: 'projectEdit',
      })
    );
    expect(onEdit).toHaveBeenCalledWith('1');
  });

  it('collapsed card Pencil fires onEdit with the record id (R-A1)', () => {
    const { onEdit } = renderList();

    fireEvent.click(
      within(screen.getByTestId('project-card-actions-1')).getByRole('button', {
        name: 'projectEdit',
      })
    );
    expect(onEdit).toHaveBeenCalledWith('1');
  });

  it('header add button reveals its tooltip on hover (R-A2)', async () => {
    renderList();

    const add = screen.getByRole('button', { name: 'adminMyWorkAdd' });
    fireEvent.mouseEnter(add);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('adminMyWorkAdd');
    fireEvent.mouseLeave(add);
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  });
});

describe('MyWorkEditorList: sort Select (R-1 D3)', () => {
  beforeEach(() => {
    holder.state = { myWork: SORT_PROJECTS };
  });

  it('sort Select defaults to storage; title/category/year reorder the cards', () => {
    renderList();

    const select = screen.getByTestId('admin-mywork-sort');
    expect(select).toHaveValue('storage');
    // Storage = insertion order (Bravo, Charlie, Alpha) — NOT title order.
    expect(captions()).toEqual(['Bravo', 'Charlie', 'Alpha']);

    changeSort('title');
    expect(captions()).toEqual(['Alpha', 'Bravo', 'Charlie']);

    changeSort('category');
    // ecommerce (Alpha) < other (Charlie) < saas (Bravo).
    expect(captions()).toEqual(['Alpha', 'Charlie', 'Bravo']);

    changeSort('year');
    // Year DESC: Bravo 2024 → Charlie 2022 → Alpha 2020.
    expect(captions()).toEqual(['Bravo', 'Charlie', 'Alpha']);

    changeSort('storage');
    expect(captions()).toEqual(['Bravo', 'Charlie', 'Alpha']);
  });
});

describe('MyWorkEditorList: delete (Modal confirm → deleteProject.initiate)', () => {
  it('does nothing when the confirm is declined', async () => {
    renderList();

    expandCard('Shop');
    openConfirmFromCard('1');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('projectDeleteConfirm')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'projectCancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(deleteCalls).toEqual([]);
    expect(addToast).not.toHaveBeenCalled();
    // The card survives the declined confirm. (captions() would miss it —
    // the expand in this test unmounts the collapsed caption.)
    expect(screen.getByTestId('project-card-1')).toBeInTheDocument();
  });

  it('initiates deleteProject with the record id, toasts projectDeleted and closes', async () => {
    const { onDeleted } = renderList();

    expandCard('Shop');
    openConfirmFromCard('1');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'projectDelete' }));

    await waitFor(() => expect(deleteCalls).toEqual(['1']));
    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith({ message: 'projectDeleted', type: 'success' })
    );
    expect(onDeleted).toHaveBeenCalledWith('1');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes the record the user confirmed under a SORTED view (R-3)', async () => {
    holder.state = { myWork: SORT_PROJECTS }; // insertion: Bravo, Charlie, Alpha
    renderList();

    changeSort('title'); // render: Alpha, Bravo, Charlie
    expandCard('Bravo');
    openConfirmFromCard('2');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'projectDelete' }));

    // The id of the confirmed card travels to the mutation, not the position.
    await waitFor(() => expect(deleteCalls).toEqual(['2']));
  });

  it('RFC 7807 delete failure: alert + error toast + log, modal stays open', async () => {
    deleteState.error = problemError('req-delete-1');
    renderList();

    expandCard('Shop');
    openConfirmFromCard('1');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'projectDelete' }));

    await waitFor(() =>
      expect(screen.getByTestId('project-delete-error')).toHaveTextContent(
        'Conflict: Project was changed elsewhere (409)'
      )
    );
    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith({ message: 'projectSaveError', type: 'error' })
    );
    expect(consoleError).toHaveBeenCalledWith('[AdminMyWork] project delete failed', {
      status: 409,
      requestId: 'req-delete-1',
    });
    expect(addToast).not.toHaveBeenCalledWith({ message: 'projectDeleted', type: 'success' });
    // Skills OPEN-9 parity: the modal does NOT close on failure — the user
    // can retry the same delete.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'projectDelete' })).toBeEnabled();
  });

  it('confirm modal names the project in its subtitle and a title ≠ button label (R-2)', async () => {
    renderList();

    expandCard('Shop');
    openConfirmFromCard('1');
    const modal = await screen.findByRole('dialog');

    expect(within(modal).getByText(`projectConfirmDeleteName:${'Shop'}`)).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 2 })).toHaveTextContent(
      'projectDeleteConfirm'
    );
  });

  it('confirm modal focuses the Cancel button on open (R-2)', async () => {
    renderList();

    expandCard('Shop');
    openConfirmFromCard('1');
    const modal = await screen.findByRole('dialog');
    const cancel = within(modal).getByRole('button', { name: 'projectCancel' });

    await waitFor(() => expect(document.activeElement).toBe(cancel));
  });
});
