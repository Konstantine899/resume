// ============================================
// SkillCategoryForm tests (E2 §4.3 — server-backed writes)
// ============================================
//
// Writes go through the RTK Query `upsertSkillCategory` mutation with a DTO
// built by `toSkillCategoryUpsertDto`; there is no localStorage persistence
// and no local slice write. Failures keep the form open with an RFC 7807
// message and log `x-request-id`.

import type { SkillCategoryData } from '@/entities/Skill';
import type { SkillCategoryUpsertDto } from '@/shared/api';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkillCategoryForm } from './SkillCategoryForm';

const { requests, addToast, holder } = vi.hoisted(() => ({
  requests: {
    upsertCalls: [] as unknown[],
    upsertError: null as unknown,
  },
  addToast: vi.fn(),
  holder: {
    state: {
      adminSkills: [
        {
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
        },
      ] as SkillCategoryData[],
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

const categoryInput = () => screen.getByLabelText('skillsCategoryType');
const nameInput = () => screen.getByLabelText('skillsCategoryName');
const submitButton = () => screen.getByRole('button', { name: 'skillsSave' });

const fillCreate = (category: string, categoryName: string) => {
  fireEvent.change(categoryInput(), { target: { value: category } });
  fireEvent.change(nameInput(), { target: { value: categoryName } });
};

describe('SkillCategoryForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.upsertCalls.length = 0;
    requests.upsertError = null;
    holder.state.adminSkills = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
      },
    ];
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('create mode: Save starts disabled and enables when dirty', () => {
    render(<SkillCategoryForm />);

    expect(submitButton()).toBeDisabled();
    fireEvent.change(nameInput(), { target: { value: 'Testing' } });
    expect(submitButton()).toBeEnabled();
  });

  it('create mode: shows skillsErrCategoryName for a short display name', async () => {
    render(<SkillCategoryForm />);
    fillCreate('testing', 'AB');

    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('skillsErrCategoryName');
    expect(requests.upsertCalls).toEqual([]);
  });

  it('create mode: shows skillsErrCategoryExists for a duplicate category key', async () => {
    render(<SkillCategoryForm />);
    fillCreate('frontend', 'Frontend again');

    fireEvent.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('skillsErrCategoryExists');
    expect(requests.upsertCalls).toEqual([]);
  });

  it('create mode: sends an empty technologies array, toasts skillsSaved and exits', async () => {
    const onExitEdit = vi.fn();
    render(<SkillCategoryForm onExitEdit={onExitEdit} />);
    fillCreate('testing', 'Testing');

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'skillsSaved' }))
    );
    expect(requests.upsertCalls).toEqual([
      { category: 'testing', categoryName: 'Testing', technologies: [] },
    ]);
    expect(onExitEdit).toHaveBeenCalled();
  });

  it('create mode: mutation failure keeps the form open with RFC 7807 + request-id log', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    requests.upsertError = problemError('Category name taken', 409, 'req-category-save-1');
    const onExitEdit = vi.fn();

    render(<SkillCategoryForm onExitEdit={onExitEdit} />);
    fillCreate('testing', 'Testing');

    fireEvent.click(submitButton());

    expect(await screen.findByTestId('skill-category-form-error')).toHaveTextContent(
      'Save failed: Category name taken (409)'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsSaveError', type: 'error' })
    );
    expect(errorSpy).toHaveBeenCalledWith('[AdminSkills] category save failed', {
      status: 409,
      requestId: 'req-category-save-1',
    });
    expect(onExitEdit).not.toHaveBeenCalled();
    // The form keeps its values for a retry.
    expect(nameInput()).toHaveValue('Testing');
  });

  it('edit mode: pre-fills the record, disables category and preserves technologies', async () => {
    const onExitEdit = vi.fn();
    render(
      <SkillCategoryForm
        category={{
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [],
        }}
        onExitEdit={onExitEdit}
      />
    );

    expect(categoryInput()).toHaveValue('frontend');
    expect(categoryInput()).toBeDisabled();
    expect(nameInput()).toHaveValue('Frontend');
    // Save starts pristine → disabled until a change.
    expect(submitButton()).toBeDisabled();

    fireEvent.change(nameInput(), { target: { value: 'Frontend Web' } });
    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(requests.upsertCalls).toEqual([
        {
          category: 'frontend',
          categoryName: 'Frontend Web',
          technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
        },
      ])
    );
    await waitFor(() => expect(onExitEdit).toHaveBeenCalled());
  });

  it('edit mode stale guard: refuses to resurrect a category missing from the store', async () => {
    const onExitEdit = vi.fn();
    const category: SkillCategoryData = {
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [],
    };
    const view = render(<SkillCategoryForm category={category} onExitEdit={onExitEdit} />);

    fireEvent.change(nameInput(), { target: { value: 'Frontend Web' } });
    holder.state.adminSkills = [];
    view.rerender(<SkillCategoryForm category={category} onExitEdit={onExitEdit} />);
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('skill-category-form-error')).toHaveTextContent(
      'skillsSaveError'
    );
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'skillsSaveError', type: 'error' })
    );
    expect(requests.upsertCalls).toEqual([]);
    expect(onExitEdit).not.toHaveBeenCalled();
  });

  it('edit mode blocks the PUT and names a preserved technology with an unwritable icon', async () => {
    holder.state.adminSkills = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'Legacy', iconSvg: '/assets/legacy-Ab12cd34.svg' },
          { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
        ],
      },
    ];
    const onExitEdit = vi.fn();
    render(
      <SkillCategoryForm
        category={{
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [
            { name: 'Legacy', iconSvg: '/assets/legacy-Ab12cd34.svg' },
            { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
          ],
        }}
        onExitEdit={onExitEdit}
      />
    );
    fireEvent.change(nameInput(), { target: { value: 'Frontend Web' } });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('skill-category-form-error')).toHaveTextContent('Legacy');
    expect(screen.getByTestId('skill-category-form-error')).toHaveTextContent(
      'skillsErrIconWritable'
    );
    expect(requests.upsertCalls).toEqual([]);
    expect(onExitEdit).not.toHaveBeenCalled();
  });
});
