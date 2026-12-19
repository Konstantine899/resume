// ============================================
// TechnologyForm tests (E2 §4.3 — server-backed, catalog-selected)
// ============================================
//
// The form picks a Technology catalog entry and persists ONLY
// `name` (derived) / `iconSvg` (writable catalog url) / `invertInDark`
// through `upsertSkillCategory` with a full-category body. No localStorage,
// no local slice write; failures keep the form open with an RFC 7807 message
// and log `x-request-id`.

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SkillCategoryData } from '@/entities/Skill';
import type { SkillCategoryUpsertDto } from '@/shared/api';
import type { Technology } from '@/entities/Technology';
import { TechnologyForm } from './TechnologyForm';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    upsertCalls: [] as unknown[],
    upsertError: null as unknown,
  },
  addToast: vi.fn(),
  holder: {
    state: {
      technologies: [] as Technology[],
      adminSkills: [] as SkillCategoryData[],
    },
  },
}));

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
            return () =>
              requests.upsertError !== null ? errorResult(requests.upsertError) : okResult(body);
          }) as unknown as typeof actual.apiSlice.endpoints.upsertSkillCategory.initiate,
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

const UUID_KEY = '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.svg';

const CATALOG: Technology[] = [
  {
    key: 'react',
    name: 'React',
    url: 'https://cdn.example/react.svg',
    invertInDark: true,
  },
  { key: 'nodejs', name: 'Node.js', url: 'https://cdn.example/nodejs.svg' },
  { key: 'legacy', name: 'Legacy', url: '/assets/legacy.svg' },
  { key: 'react2', name: 'React', url: 'https://cdn.example/react2.svg' },
];

const FRONTEND_CATEGORY: SkillCategoryData = {
  category: 'frontend',
  categoryName: 'Frontend',
  technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
};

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
    useSelector: (selector: (state: typeof holder.state) => unknown) => selector(holder.state),
    useDispatch: () => (action: unknown) =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  };
});

const select = () => screen.getByLabelText('skillsSelectTechnology');
const submitButton = () => screen.getByRole('button', { name: 'skillsSave' });

describe('TechnologyForm (single-source selector)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.upsertCalls.length = 0;
    requests.upsertError = null;
    holder.state.technologies = CATALOG.map((tech) => ({ ...tech }));
    holder.state.adminSkills = [
      {
        ...FRONTEND_CATEGORY,
        technologies: FRONTEND_CATEGORY.technologies.map((tech) => ({ ...tech })),
      },
    ];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('keeps Save disabled until a technology is selected', () => {
    render(<TechnologyForm categoryId="frontend" />);
    expect(submitButton()).toBeDisabled();

    fireEvent.change(select(), { target: { value: 'nodejs' } });
    expect(submitButton()).toBeEnabled();
  });

  it('create save: full-category upsert with only name/iconSvg/invertInDark, toast and exit', async () => {
    const onExitEdit = vi.fn();
    render(<TechnologyForm categoryId="frontend" onExitEdit={onExitEdit} />);
    fireEvent.change(select(), { target: { value: 'nodejs' } });
    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsSaved' }))
    );
    expect(requests.upsertCalls).toEqual([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
          { name: 'Node.js', iconSvg: 'https://cdn.example/nodejs.svg', invertInDark: false },
        ],
      },
    ]);
    const body = requests.upsertCalls[0] as SkillCategoryUpsertDto;
    const added = body.technologies[1];
    expect(added).toEqual({
      name: 'Node.js',
      iconSvg: 'https://cdn.example/nodejs.svg',
      invertInDark: false,
    });
    expect(added).not.toHaveProperty('selectedTechKey');
    expect(added).not.toHaveProperty('techKey');
    expect(added).not.toHaveProperty('invertInDarkOverride');
    expect(added).not.toHaveProperty('iconFilter');
    expect(onExitEdit).toHaveBeenCalled();
  });

  it('mutation failure keeps the form open with RFC 7807 + request-id log', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.upsertError = problemError('Technology name taken', 409, 'req-tech-save-1');
    const onExitEdit = vi.fn();

    render(<TechnologyForm categoryId="frontend" onExitEdit={onExitEdit} />);
    fireEvent.change(select(), { target: { value: 'nodejs' } });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toHaveTextContent(
      'Save failed: Technology name taken (409)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsSaveError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminSkills] technology save failed', {
      status: 409,
      requestId: 'req-tech-save-1',
    });
    expect(onExitEdit).not.toHaveBeenCalled();
    expect(select()).toHaveValue('nodejs');
  });

  it('blocks a legacy Vite icon URL from the catalog → skillsErrIconWritable', async () => {
    render(<TechnologyForm categoryId="frontend" />);
    fireEvent.change(select(), { target: { value: 'legacy' } });
    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('skillsErrIconWritable');
    expect(requests.upsertCalls).toEqual([]);
  });

  it('writes a relative /media/<base key> catalog URL as the raw media key', async () => {
    const onExitEdit = vi.fn();
    holder.state.technologies = [
      ...CATALOG,
      { key: 'media', name: 'Media Icon', url: `/media/${UUID_KEY}` },
    ];
    render(<TechnologyForm categoryId="frontend" onExitEdit={onExitEdit} />);
    fireEvent.change(select(), { target: { value: 'media' } });
    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsSaved' }))
    );
    expect(requests.upsertCalls).toEqual([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
          { name: 'Media Icon', iconSvg: UUID_KEY, invertInDark: false },
        ],
      },
    ]);
    expect(onExitEdit).toHaveBeenCalled();
  });

  it('stale edit: refuses to append when the original technology is missing', async () => {
    const onExitEdit = vi.fn();
    render(
      <TechnologyForm
        categoryId="frontend"
        technology={{ name: 'Vue', iconSvg: 'https://cdn.example/vue.svg' }}
        onExitEdit={onExitEdit}
      />
    );
    fireEvent.change(select(), { target: { value: 'nodejs' } });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toHaveTextContent('skillsSaveError');
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsSaveError', type: 'error' })
    );
    expect(requests.upsertCalls).toEqual([]);
    expect(onExitEdit).not.toHaveBeenCalled();
  });

  it('blocks the whole-category PUT and names a preserved technology with an unwritable icon', async () => {
    holder.state.adminSkills = [
      {
        ...FRONTEND_CATEGORY,
        technologies: [
          { name: 'Legacy', iconSvg: '/assets/legacy-Ab12cd34.svg' },
          ...FRONTEND_CATEGORY.technologies,
        ],
      },
    ];
    render(<TechnologyForm categoryId="frontend" />);
    fireEvent.change(select(), { target: { value: 'nodejs' } });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('technology-form-error')).toHaveTextContent('Legacy');
    expect(screen.getByTestId('technology-form-error')).toHaveTextContent('skillsErrIconWritable');
    expect(requests.upsertCalls).toEqual([]);
  });

  it('blocks a duplicate derived name inside the category → skillsErrTechExists', async () => {
    render(<TechnologyForm categoryId="frontend" />);
    fireEvent.change(select(), { target: { value: 'react2' } });
    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('skillsErrTechExists');
    expect(requests.upsertCalls).toEqual([]);
  });

  it('edit mode replaces the original technology by derived name', async () => {
    const onExitEdit = vi.fn();
    render(
      <TechnologyForm
        categoryId="frontend"
        technology={{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }}
        onExitEdit={onExitEdit}
      />
    );

    // Prefilled from the catalog by matching the persisted name.
    expect(select()).toHaveValue('react');

    fireEvent.change(select(), { target: { value: 'nodejs' } });
    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(requests.upsertCalls).toEqual([
        {
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [
            { name: 'Node.js', iconSvg: 'https://cdn.example/nodejs.svg', invertInDark: false },
          ],
        },
      ])
    );
    expect(onExitEdit).toHaveBeenCalled();
  });

  it('cancel calls onExitEdit', () => {
    const onExitEdit = vi.fn();
    render(<TechnologyForm categoryId="frontend" onExitEdit={onExitEdit} />);

    fireEvent.click(screen.getByRole('button', { name: 'skillsCancel' }));
    expect(onExitEdit).toHaveBeenCalledTimes(1);
  });
});
