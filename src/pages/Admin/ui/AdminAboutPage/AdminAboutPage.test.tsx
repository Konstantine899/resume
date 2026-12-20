import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderAdminPage } from '@/shared/tests';
import { AdminAboutPage } from './AdminAboutPage';

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  const data = {
    fullName: 'Ada Lovelace',
    descriptions: [{ en: 'Hello', ru: 'Привет' }],
    stats: { aboutStatYears: { en: '6+', ru: '6+' } },
    ctaLabel: { en: 'Hire', ru: 'Наймите' },
    stack: ['react'],
    updatedAt: '2026-10-28T10:00:00.000Z',
  };
  const promise = Promise.resolve(data);
  const result = Object.assign(promise, { unwrap: () => promise, unsubscribe: () => {} });
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        getAboutContent: {
          ...actual.apiSlice.endpoints.getAboutContent,
          initiate: (() => () =>
            result) as unknown as typeof actual.apiSlice.endpoints.getAboutContent.initiate,
        },
      },
    },
  };
});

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
  useToast: () => ({ addToast: vi.fn(), removeToast: vi.fn() }),
}));

describe('AdminAboutPage (WU-4 section cards)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders the About vitrina with 5 cards after admin GET /about loads', async () => {
    renderAdminPage(<AdminAboutPage />);

    expect(screen.getByRole('heading', { level: 2, name: 'adminAboutTitle' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByTestId(/^admin-about-card-/)).toHaveLength(5);
    });
    expect(screen.queryByTestId('about-editor-loading')).not.toBeInTheDocument();
  });
});
