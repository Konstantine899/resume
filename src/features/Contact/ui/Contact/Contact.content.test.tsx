/* eslint-disable no-script-url */
// Contact read-path via the `content` prop (plan Contact CRUD §10 WU-2).
//
// The 4 social/integration cases in `Contact.test.tsx` stay untouched and
// keep rendering WITHOUT `content` (fallback branch, §11). This file
// covers the store-fed branch: every editable value comes from the prop,
// the `contact` heading stays i18n-owned (§2), safe server social links
// render while unsafe schemes stay hidden, and the resolved `formTexts`
// reach the Create toasts (R-11).

import type { ContactContent } from '@/entities/ContactContent';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Contact } from './Contact';
import { configureStore } from '@reduxjs/toolkit';
import { apiSlice } from '@/shared/api';
import { Provider } from 'react-redux';
import { storeReducers } from '@/storeReducers';

const { addToast } = vi.hoisted(() => ({ addToast: vi.fn() }));

vi.mock('@/shared/lib/i18n/hooks', () => ({
  // `language` is what the store branch indexes content by; `t` keeps
  // returning raw keys so fallback assertions stay trivial.
  useLanguage: () => ({ t: (key: string) => key, language: 'ru' }),
}));
vi.mock('@/shared/ui/AnimatedSection', () => ({
  AnimatedSection: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="animated-section">{children}</div>
  ),
}));
vi.mock('@/shared/lib/contexts/ToastContext', () => ({
  useToast: () => ({ addToast }),
}));
vi.mock('@/shared/ui/Card', () => ({
  ContactCard: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="contact-card">{children}</div>
  ),
  CardGrid: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="card-grid">{children}</div>
  ),
}));
vi.stubGlobal(
  'fetch',
  vi.fn(
    async () =>
      new Response(JSON.stringify({ id: 'mock-id' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
  )
);

const STORE_CONTENT: ContactContent = {
  email: 'store@example.com',
  texts: {
    contactDescription: { en: 'store desc en', ru: 'STORE_DESC_RU' },
    responseTimeHint: { en: 'store hint en', ru: 'STORE_HINT_RU' },
    nameField: { en: 'store name en', ru: 'STORE_NAME_LABEL_RU' },
    email: { en: 'store email en', ru: 'STORE_EMAIL_LABEL_RU' },
    message: { en: 'store message en', ru: 'STORE_MESSAGE_LABEL_RU' },
    namePlaceholder: { en: 'store name ph en', ru: 'STORE_NAME_PH_RU' },
    emailPlaceholder: { en: 'store email ph en', ru: 'STORE_EMAIL_PH_RU' },
    messagePlaceholder: { en: 'store message ph en', ru: 'STORE_MESSAGE_PH_RU' },
    sendMessage: { en: 'store send en', ru: 'STORE_SEND_RU' },
    sending: { en: 'store sending en', ru: 'STORE_SENDING_RU' },
  },
  formTexts: {
    contactFormRequired: { en: 'store required en', ru: 'STORE_REQUIRED_RU' },
    contactFormSent: { en: 'store sent en', ru: 'STORE_SENT_RU' },
    contactFormError: { en: 'store error en', ru: 'STORE_ERROR_RU' },
    contactFormConfigError: { en: 'store config en', ru: 'STORE_CONFIG_RU' },
  },
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/store' },
    site: { name: 'Site', href: 'http://example.com' },
    emailLink: { name: 'Email', href: 'mailto:store@example.com' },
    phone: { name: 'Phone', href: 'tel:+123456' },
    xss: { name: 'XSS', href: 'javascript:alert(1)' },
    data: { name: 'Data', href: 'data:text/html,hi' },
    ftp: { name: 'FTP', href: 'ftp://example.com/file' },
    relative: { name: 'Relative', href: '/relative' },
    protocolRelative: { name: 'Proto', href: '//example.com' },
  },
};

describe('Contact: read-path via the content prop (WU-2)', () => {
  beforeEach(() => {});

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('renders editable text and the mailto target from the content prop (language=ru)', () => {
    render(
      <Provider
        store={configureStore({
          reducer: storeReducers,
          middleware: (g) => g().concat(apiSlice.middleware),
        })}
      >
        <Contact content={STORE_CONTENT} />
      </Provider>
    );

    // The mailto target and label come from the store, not CONTACT_EMAIL.
    const mailto = screen.getByRole('link', { name: 'store@example.com' });
    expect(mailto).toHaveAttribute('href', 'mailto:store@example.com');

    // Section description + hint.
    expect(screen.getByText('STORE_DESC_RU')).toBeInTheDocument();
    expect(screen.getByText('STORE_HINT_RU')).toBeInTheDocument();

    // Form labels and the submit button.
    expect(screen.getByText('STORE_NAME_LABEL_RU')).toBeInTheDocument();
    expect(screen.getByText('STORE_EMAIL_LABEL_RU')).toBeInTheDocument();
    expect(screen.getByText('STORE_MESSAGE_LABEL_RU')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'STORE_SEND_RU' })).toBeInTheDocument();

    // h2 stays i18n-owned (§2 split-brain guard) — t('contact') → 'contact'.
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('contact');
  });

  it('falls back to the i18n key when the admin deleted a texts row (contact-rows-crud R-1)', () => {
    // The open record (D1) may miss any key — the read path must degrade
    // to the i18n default instead of throwing on `undefined[language]`.
    const texts = { ...STORE_CONTENT.texts };
    Reflect.deleteProperty(texts, 'sendMessage');
    render(
      <Provider
        store={configureStore({
          reducer: storeReducers,
          middleware: (g) => g().concat(apiSlice.middleware),
        })}
      >
        <Contact content={{ ...STORE_CONTENT, texts }} />
      </Provider>
    );

    // Identity t returns the raw key — the fallback is observable.
    expect(screen.getByRole('button', { name: 'sendMessage' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'STORE_SEND_RU' })).not.toBeInTheDocument();
  });

  it('routes resolved formTexts into the Create toasts (R-11)', async () => {
    render(
      <Provider
        store={configureStore({
          reducer: storeReducers,
          middleware: (g) => g().concat(apiSlice.middleware),
        })}
      >
        <Contact content={STORE_CONTENT} />
      </Provider>
    );

    fireEvent.change(screen.getByPlaceholderText('STORE_NAME_PH_RU'), {
      target: { value: 'John' },
    });
    fireEvent.change(screen.getByPlaceholderText('STORE_EMAIL_PH_RU'), {
      target: { value: 'john@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('STORE_MESSAGE_PH_RU'), {
      target: { value: 'Hello, this is a test message' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'STORE_SEND_RU' }));

    // Default send (RTK Query) resolves -> success toast uses the
    // STORE value, proving Contact passes `content.formTexts` down (R-11).
    await waitFor(() => {
      expect(addToast).toHaveBeenCalledWith({
        message: 'STORE_SENT_RU',
        type: 'success',
        duration: 5000,
      });
    });
  });

  it('renders only safe server social links and hides unsafe schemes', () => {
    render(
      <Provider
        store={configureStore({
          reducer: storeReducers,
          middleware: (g) => g().concat(apiSlice.middleware),
        })}
      >
        <Contact content={STORE_CONTENT} />
      </Provider>
    );

    const github = screen.getByRole('link', { name: 'GitHub' });
    expect(github).toHaveAttribute('href', 'https://github.com/store');
    expect(github).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      'http://example.com'
    );
    expect(screen.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      'mailto:store@example.com'
    );
    expect(screen.getByRole('link', { name: 'Phone' })).toHaveAttribute('href', 'tel:+123456');

    // The primary mailto plus the four safe server rows; unsafe entries hidden.
    expect(screen.getAllByRole('link')).toHaveLength(5);
    for (const name of ['XSS', 'Data', 'FTP', 'Relative', 'Proto']) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
  });

  it('shows the store-edited formTexts error toast when the API rejects', async () => {
    const previousFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(JSON.stringify({ title: 'Bad request', status: 400 }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );
    try {
      render(
        <Provider
          store={configureStore({
            reducer: storeReducers,
            middleware: (g) => g().concat(apiSlice.middleware),
          })}
        >
          <Contact content={STORE_CONTENT} />
        </Provider>
      );

      fireEvent.change(screen.getByPlaceholderText('STORE_NAME_PH_RU'), {
        target: { value: 'John' },
      });
      fireEvent.change(screen.getByPlaceholderText('STORE_EMAIL_PH_RU'), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByPlaceholderText('STORE_MESSAGE_PH_RU'), {
        target: { value: 'Hello, this is a test message' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'STORE_SEND_RU' }));

      await waitFor(() => {
        expect(addToast).toHaveBeenCalledWith({
          message: 'STORE_ERROR_RU',
          type: 'error',
          duration: 5000,
        });
      });
    } finally {
      vi.stubGlobal('fetch', previousFetch);
    }
  });
});
