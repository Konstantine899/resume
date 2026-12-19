// ============================================
// Contact tests — E2 §4.5 query states and fallbacks
// ============================================
//
// The server-backed vitrina receives nullable content + query status:
// - first-load pending (nothing loaded) → skeleton, no form/seed;
// - pending refetch with loaded content → keeps the content, no skeleton;
// - rejected without content → error + retry;
// - rejected with loaded content → keeps the content, no error;
// - fulfilled null/empty document → i18n fallback keys, no seed/CONTACT_EMAIL
//   and no links.

import type { ContactContent } from '@/entities/ContactContent';
import { CONTACT_EMAIL } from '@/entities/ContactContent';
import { configureStore } from '@reduxjs/toolkit';
import { apiSlice } from '@/shared/api';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { storeReducers } from '@/storeReducers';
import { Contact } from './Contact';

const { addToast } = vi.hoisted(() => ({ addToast: vi.fn() }));

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({ t: (key: string) => key, language: 'en' }),
}));
vi.mock('@/shared/ui/AnimatedSection', () => ({
  AnimatedSection: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="animated-section">{children}</div>
  ),
}));
vi.mock('@/shared/lib/contexts/ToastContext', () => ({
  useToast: () => ({ addToast, removeToast: vi.fn() }),
}));
vi.mock('@/shared/ui/Card', () => ({
  ContactCard: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="contact-card">{children}</div>
  ),
  CardGrid: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="card-grid">{children}</div>
  ),
}));

const STORE_CONTENT: ContactContent = {
  email: 'store@example.com',
  texts: {
    contactDescription: { en: 'Store description', ru: 'Store description RU' },
    responseTimeHint: { en: 'Store hint', ru: 'Store hint RU' },
  },
  formTexts: {},
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/store' },
  },
};

const renderContact = (props: Parameters<typeof Contact>[0] = {}) => {
  const store = configureStore({
    reducer: storeReducers,
    middleware: (g) => g().concat(apiSlice.middleware),
  });
  return render(
    <Provider store={store}>
      <Contact {...props} />
    </Provider>
  );
};

afterEach(() => {
  vi.clearAllMocks();
});

describe('Contact: first-load skeleton (E2 §4.5)', () => {
  it.each([null, undefined])(
    'renders the skeleton when pending with content %s — no form, seed or links',
    (content) => {
      renderContact({ content, status: 'pending' });

      const skeleton = screen.getByTestId('contact-skeleton');
      expect(skeleton).toHaveAttribute('aria-busy', 'true');
      expect(skeleton).toHaveAttribute('aria-label', 'contactLoading');
      expect(screen.queryByTestId('contact-error')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'sendMessage' })).not.toBeInTheDocument();
      expect(screen.queryByText('contactDescription')).not.toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(screen.queryByText(CONTACT_EMAIL)).not.toBeInTheDocument();
    }
  );

  it('keeps loaded content during a pending background refetch without a skeleton', () => {
    renderContact({ content: STORE_CONTENT, status: 'pending' });

    expect(screen.queryByTestId('contact-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-error')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'store@example.com' })).toHaveAttribute(
      'href',
      'mailto:store@example.com'
    );
  });
});

describe('Contact: rejected query state (E2 §4.5)', () => {
  it('shows the error and retry when rejected without loaded content', () => {
    const onRetry = vi.fn();
    renderContact({ content: null, status: 'rejected', onRetry });

    expect(screen.getByTestId('contact-error')).toHaveAttribute('role', 'alert');
    expect(screen.getByText('contactLoadError')).toBeInTheDocument();
    expect(screen.queryByTestId('contact-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'sendMessage' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(CONTACT_EMAIL)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'contactRetry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('retains loaded content on a rejected refetch — no error or skeleton', () => {
    renderContact({ content: STORE_CONTENT, status: 'rejected' });

    expect(screen.queryByTestId('contact-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-skeleton')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'store@example.com' })).toHaveAttribute(
      'href',
      'mailto:store@example.com'
    );
  });
});

describe('Contact: fulfilled null/empty fallback (E2 §4.5)', () => {
  it('renders i18n fallback keys for a null document — no seed, CONTACT_EMAIL or links', () => {
    renderContact({ content: null, status: 'fulfilled' });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('contact');
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.getByLabelText('nameField')).toHaveValue('');
    expect(screen.getByLabelText('email')).toHaveValue('');
    expect(screen.getByTestId('textarea')).toHaveValue('');
    expect(screen.getByPlaceholderText('namePlaceholder')).toBeInTheDocument();
    expect(screen.getByText('contactDescription')).toBeInTheDocument();
    expect(screen.getByText('responseTimeHint')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(CONTACT_EMAIL)).not.toBeInTheDocument();
  });

  it('renders the same fallback for an empty document with no seed or links', () => {
    renderContact({
      content: { email: '', texts: {}, formTexts: {}, socialLinks: {} },
      status: 'fulfilled',
    });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('contact');
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.getByLabelText('nameField')).toHaveValue('');
    expect(screen.getByText('contactDescription')).toBeInTheDocument();
    expect(screen.getByText('responseTimeHint')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(CONTACT_EMAIL)).not.toBeInTheDocument();
  });

  it('renders a fulfilled document normally with its safe content and links', () => {
    renderContact({ content: STORE_CONTENT, status: 'fulfilled' });

    expect(screen.queryByTestId('contact-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-error')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'store@example.com' })).toHaveAttribute(
      'href',
      'mailto:store@example.com'
    );
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/store'
    );
  });

  it('renders the fallback keys without seed for an uninitialized query', () => {
    renderContact({ content: null, status: 'uninitialized' });

    expect(screen.queryByTestId('contact-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contact-error')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.getByText('contactDescription')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(CONTACT_EMAIL)).not.toBeInTheDocument();
  });
});
