// ============================================
// TechnologiesList tests (E2 §4.1: RTK Query delete mutation)
// ============================================
//
// Contract:
// - flat rows from the store, windowed by the container (sizes 5/10/20,
//   default 5 — owner directive 2026-10-17; MyWork pilot rule);
// - row actions: Pencil → onEditTechnology(key), Trash2 → confirm modal
//   whose subtitle NAMES the key (OPEN-10 parity);
// - D6 guard: a key in `usedKeys` CANNOT be deleted — `adminTechDeleteInUse`
//   renders INSIDE the still-open modal, nothing is sent;
// - delete goes through `deleteTechnology.initiate(key)`; failure keeps the
//   modal open with the RFC 7807 message and logs x-request-id;
// - row icon renders only when the url passes `isTechnologyUrl`;
// - empty catalog → EmptyState.

import type { Technology } from '@/entities/Technology';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TechnologiesList } from './TechnologiesList';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    deleteCalls: [] as string[],
    deleteError: null as unknown,
  },
  addToast: vi.fn(),
  holder: {
    state: {
      technologies: [
        {
          key: 'react',
          url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
        },
        {
          key: 'nextjs',
          url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg',
          invertInDark: true,
        },
      ] as Technology[],
    },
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
        deleteTechnology: {
          ...actual.apiSlice.endpoints.deleteTechnology,
          initiate: ((key: string) => {
            requests.deleteCalls.push(key);
            const result =
              requests.deleteError !== null ? errorResult(requests.deleteError) : okResult({});
            if (requests.deleteError === null) {
              // Mirror the tag-invalidation refetch the real query performs.
              holder.state.technologies = holder.state.technologies.filter(
                (tech: Technology) => tech.key !== key
              );
            }
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.deleteTechnology.initiate,
        },
      },
    },
  };
});

// Identity t with options — the confirm subtitle must name the key.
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
const problemError = (
  detail = 'Technology is in use',
  status = 409,
  requestId = 'req-tech-del-1'
) => ({
  status,
  data: {
    title: 'Conflict',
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

const rowActions = (key: string) => screen.getByTestId(`tech-actions-${key}`);
const confirmModal = () => screen.getByRole('dialog');

describe('TechnologiesList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.deleteCalls.length = 0;
    requests.deleteError = null;
    holder.state.technologies = [
      {
        key: 'react',
        url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
      },
      {
        key: 'nextjs',
        url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg',
        invertInDark: true,
      },
    ];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('renders one row per store record with the icon url', () => {
    render(<TechnologiesList />);

    expect(screen.getByTestId('tech-row-react')).toBeInTheDocument();
    expect(screen.getByTestId('tech-row-nextjs')).toBeInTheDocument();
    expect(screen.getByTestId('tech-icon-react')).toHaveAttribute(
      'src',
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg'
    );
  });

  it('does not render an image for a row whose url fails isTechnologyUrl', () => {
    holder.state.technologies = [
      { key: 'unsafe', url: 'javascript' + ':alert(1)' } as Technology,
      { key: 'react', url: 'https://cdn.example/react.svg' },
    ];
    render(<TechnologiesList />);

    expect(screen.queryByTestId('tech-icon-unsafe')).not.toBeInTheDocument();
    expect(screen.getByTestId('tech-icon-react')).toBeInTheDocument();
  });

  it('«Add» calls onAddTechnology', () => {
    const onAddTechnology = vi.fn();
    render(<TechnologiesList onAddTechnology={onAddTechnology} />);

    fireEvent.click(screen.getByRole('button', { name: 'adminTechnologiesAdd' }));

    expect(onAddTechnology).toHaveBeenCalled();
  });

  it('Pencil calls onEditTechnology with the row key', () => {
    const onEditTechnology = vi.fn();
    render(<TechnologiesList onEditTechnology={onEditTechnology} />);

    fireEvent.click(
      within(rowActions('nextjs')).getByRole('button', { name: 'adminTechnologiesEdit' })
    );

    expect(onEditTechnology).toHaveBeenCalledWith('nextjs');
  });

  it('Trash2 opens a confirm modal whose subtitle NAMES the key', () => {
    render(<TechnologiesList />);

    fireEvent.click(
      within(rowActions('react')).getByRole('button', { name: 'adminTechnologiesDelete' })
    );

    expect(within(confirmModal()).getByText('adminTechConfirmDelete:react')).toBeInTheDocument();
  });

  it('confirm delete: dispatches deleteTechnology(key), toasts, closes, fires callback', async () => {
    const onTechnologyDeleted = vi.fn();

    render(<TechnologiesList onTechnologyDeleted={onTechnologyDeleted} />);
    fireEvent.click(
      within(rowActions('react')).getByRole('button', { name: 'adminTechnologiesDelete' })
    );
    fireEvent.click(
      within(confirmModal()).getByRole('button', { name: 'adminTechnologiesDelete' })
    );

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'adminTechDeleted' })
      )
    );
    expect(requests.deleteCalls).toEqual(['react']);
    expect(onTechnologyDeleted).toHaveBeenCalledWith('react');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('D6 guard: a used key cannot be deleted — error INSIDE the open modal, nothing sent', async () => {
    render(<TechnologiesList usedKeys={new Set(['react'])} />);

    fireEvent.click(
      within(rowActions('react')).getByRole('button', { name: 'adminTechnologiesDelete' })
    );
    fireEvent.click(
      within(confirmModal()).getByRole('button', { name: 'adminTechnologiesDelete' })
    );

    expect(await within(confirmModal()).findByRole('alert')).toHaveTextContent(
      'adminTechDeleteInUse'
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(requests.deleteCalls).toHaveLength(0);
    expect(addToast).not.toHaveBeenCalled();
  });

  it('an UNUSED key deletes fine even when usedKeys is provided', async () => {
    render(<TechnologiesList usedKeys={new Set(['react'])} />);

    fireEvent.click(
      within(rowActions('nextjs')).getByRole('button', { name: 'adminTechnologiesDelete' })
    );
    fireEvent.click(
      within(confirmModal()).getByRole('button', { name: 'adminTechnologiesDelete' })
    );

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'adminTechDeleted' })
      )
    );
    expect(requests.deleteCalls).toEqual(['nextjs']);
  });

  it('mutation failure keeps the modal open with the RFC 7807 message and logs x-request-id', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.deleteError = problemError('Technology is in use', 409, 'req-tech-del-log');
    const onTechnologyDeleted = vi.fn();

    render(<TechnologiesList onTechnologyDeleted={onTechnologyDeleted} />);
    fireEvent.click(
      within(rowActions('react')).getByRole('button', { name: 'adminTechnologiesDelete' })
    );
    fireEvent.click(
      within(confirmModal()).getByRole('button', { name: 'adminTechnologiesDelete' })
    );

    expect(await screen.findByTestId('technologies-list-delete-error')).toHaveTextContent(
      'Conflict: Technology is in use (409)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'adminTechDeleteError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminTechnologies] technology delete failed', {
      status: 409,
      requestId: 'req-tech-del-log',
    });
    expect(requests.deleteCalls).toEqual(['react']);
    expect(onTechnologyDeleted).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(holder.state.technologies).toHaveLength(2);
  });

  it('Cancel closes the confirm modal without deleting', () => {
    render(<TechnologiesList />);
    fireEvent.click(
      within(rowActions('react')).getByRole('button', { name: 'adminTechnologiesDelete' })
    );

    fireEvent.click(within(confirmModal()).getByRole('button', { name: 'adminTechCancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.deleteCalls).toHaveLength(0);
  });

  it('empty catalog renders the EmptyState', () => {
    holder.state.technologies = [];
    render(<TechnologiesList />);

    expect(screen.getByText('adminTechnologiesEmpty')).toBeInTheDocument();
    expect(screen.queryByTestId('tech-row-react')).not.toBeInTheDocument();
  });

  // ---- technologies-pagination epic (owner directive 2026-10-16) --------
  // ---- REVISED: owner directive 2026-10-17 -----------------------------
  //
  // Container contract (MyWork pilot rule): the LIST owns {page, pageSize}
  // (sizes 5/10/20, DEFAULT 5), windows the rows as a render-time
  // derivation (no setState-in-effect) and renders the kit PageSizeGroup
  // ABOVE the table and the kit Pagination BELOW it.

  const catalogOf14: Technology[] = Array.from({ length: 14 }, (_, index) => ({
    key: `tech-${index + 1}`,
    url: `https://cdn.example.com/tech-${index + 1}.svg`,
  }));

  describe('pagination', () => {
    const root = () => screen.getByTestId('technologies-list');
    const sizeGroup = () => within(root()).getByRole('group', { name: 'perPageLabel' });
    const pagination = () => within(root()).getByRole('navigation', { name: 'paginationNav' });
    const table = () => within(root()).getByRole('table');
    const currentPage = () => pagination().querySelector('[aria-current="page"]');

    beforeEach(() => {
      holder.state.technologies = [...catalogOf14];
    });

    it('shows exactly 5 rows at the default size 5 (3 pages 5+5+4)', () => {
      render(<TechnologiesList />);

      expect(screen.getAllByTestId(/^tech-row-/)).toHaveLength(5);
      expect(screen.getByTestId('tech-row-tech-1')).toBeInTheDocument();
      expect(screen.getByTestId('tech-row-tech-5')).toBeInTheDocument();
      expect(screen.queryByTestId('tech-row-tech-6')).not.toBeInTheDocument();
      expect(within(sizeGroup()).getByRole('button', { name: '5' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(within(pagination()).getByLabelText('paginationNext')).toBeEnabled();
    });

    it('offers 5/10/20 sizes; picking 5 windows the rows across pages 2/3', () => {
      render(<TechnologiesList />);

      const group = sizeGroup();
      for (const size of ['5', '10', '20']) {
        expect(within(group).getByRole('button', { name: size })).toBeInTheDocument();
      }

      fireEvent.click(within(group).getByRole('button', { name: '5' }));
      expect(screen.getAllByTestId(/^tech-row-/)).toHaveLength(5);
      expect(within(group).getByRole('button', { name: '5' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      // Page 3 carries the TAIL of the catalog (14 = 5 + 5 + 4).
      fireEvent.click(within(pagination()).getByText('3'));
      expect(screen.getAllByTestId(/^tech-row-/)).toHaveLength(4);
      expect(screen.getByTestId('tech-row-tech-11')).toBeInTheDocument();
      expect(screen.getByTestId('tech-row-tech-14')).toBeInTheDocument();
      expect(screen.queryByTestId('tech-row-tech-10')).not.toBeInTheDocument();

      // Size 20 keeps the full-catalog coverage on a single page.
      fireEvent.click(within(group).getByRole('button', { name: '20' }));
      expect(screen.getAllByTestId(/^tech-row-/)).toHaveLength(14);
      expect(within(group).getByRole('button', { name: '20' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(within(pagination()).getByLabelText('paginationNext')).toBeDisabled();
    });

    it('switching the page size resets the window to page 1', () => {
      render(<TechnologiesList />);

      fireEvent.click(within(sizeGroup()).getByRole('button', { name: '5' }));
      fireEvent.click(within(pagination()).getByLabelText('paginationNext'));
      expect(currentPage()).toHaveTextContent('2');

      fireEvent.click(within(sizeGroup()).getByRole('button', { name: '10' }));

      expect(currentPage()).toHaveTextContent('1');
      expect(screen.getByTestId('tech-row-tech-1')).toBeInTheDocument();
      expect(screen.queryByTestId('tech-row-tech-11')).not.toBeInTheDocument();
    });

    it('deleting the last row on the last page clamps back into range (no effect)', async () => {
      holder.state.technologies = Array.from({ length: 6 }, (_, index) => ({
        key: `tech-${index + 1}`,
        url: `https://cdn.example.com/tech-${index + 1}.svg`,
      })) as Technology[];

      render(<TechnologiesList />);
      fireEvent.click(within(sizeGroup()).getByRole('button', { name: '5' }));
      fireEvent.click(within(pagination()).getByLabelText('paginationNext'));
      expect(currentPage()).toHaveTextContent('2');
      expect(screen.getByTestId('tech-row-tech-6')).toBeInTheDocument();

      // Delete the ONLY row of the last page.
      fireEvent.click(
        within(rowActions('tech-6')).getByRole('button', { name: 'adminTechnologiesDelete' })
      );
      fireEvent.click(
        within(confirmModal()).getByRole('button', { name: 'adminTechnologiesDelete' })
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      // 5 records fit ONE page — the view derives back into range at render.
      expect(currentPage()).toHaveTextContent('1');
      expect(screen.getByTestId('tech-row-tech-1')).toBeInTheDocument();
      expect(within(pagination()).getByLabelText('paginationNext')).toBeDisabled();
    });

    it('renders the size group ABOVE the table and the pagination BELOW it', () => {
      render(<TechnologiesList />);

      // DOM order: page-size control → table → Pagination (FOLLOWING bit).
      const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;
      expect(sizeGroup().compareDocumentPosition(table()) & FOLLOWING).toBe(FOLLOWING);
      expect(table().compareDocumentPosition(pagination()) & FOLLOWING).toBe(FOLLOWING);
    });

    it('keeps the key-column sort toggle (asc → desc → none, aria-sort marked)', () => {
      render(<TechnologiesList />);

      const header = () => within(table()).getByRole('columnheader', { name: 'adminTechTableKey' });
      const rowKeys = () =>
        Array.from(document.querySelectorAll('[data-testid^="tech-row-"]')).map((node) =>
          node.getAttribute('data-testid')
        );

      const sortButton = within(table()).getByRole('button', { name: 'adminTechTableKey' });
      fireEvent.click(sortButton);
      // localeCompare order — NOT insertion order (tech-1 < tech-10 < …).
      // Default size 5 windows page 1, so the assertion pins the visible
      // window instead of the whole catalog.
      expect(header()).toHaveAttribute('aria-sort', 'ascending');
      expect(rowKeys()).toEqual([
        'tech-row-tech-1',
        'tech-row-tech-10',
        'tech-row-tech-11',
        'tech-row-tech-12',
        'tech-row-tech-13',
      ]);

      fireEvent.click(sortButton);
      expect(header()).toHaveAttribute('aria-sort', 'descending');
      expect(rowKeys()[0]).toBe('tech-row-tech-9');

      fireEvent.click(sortButton);
      expect(header()).not.toHaveAttribute('aria-sort');
      expect(rowKeys()[0]).toBe('tech-row-tech-1');
      expect(rowKeys()[1]).toBe('tech-row-tech-2');
    });
  });
});
