// ============================================
// About tests — E2 §6 query states
// ============================================
//
// The server-backed vitrina receives nullable content + query status:
// - first-load pending (nothing loaded) → skeleton, no real content;
// - pending refetch with loaded content → keeps the content, no skeleton;
// - rejected without content → visible error placeholder with retry;
// - rejected with loaded content → keeps the content, no skeleton;
// - fulfilled/uninitialized null (204 / nothing configured) → visible empty
//   placeholder with a single h1;
// - bare renders without status keep the legacy nullable-content behavior.

import type { AboutContent } from '@/entities/AboutContent';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { About } from './About';
import styles from './About.module.scss';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({ t: (key: string) => key, language: 'ru' }),
}));
vi.mock('@/shared/ui/AnimatedSection', () => ({
  AnimatedSection: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="animated-section">{children}</div>
  ),
}));
vi.mock('@/shared/ui/Image', () => ({
  Image: ({ src, alt }: { src?: string; alt?: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
  ),
}));

const CONTENT: AboutContent = {
  fullName: 'State Full Name',
  descriptions: [{ en: 'State pitch EN', ru: 'STATE_PITCH_RU' }],
  stats: { aboutStatYears: { en: '5+ years', ru: 'STATE_STAT_RU' } },
  ctaLabel: { en: 'Hire me', ru: 'STATE_CTA_RU' },
};

afterEach(() => {
  vi.clearAllMocks();
});

describe('About: first-load skeleton (E2 §6)', () => {
  it.each([null, undefined])(
    'renders the skeleton when pending with content %s — no heading, panel or portrait',
    (content) => {
      render(<About content={content} status="pending" />);

      const skeleton = screen.getByTestId('about-skeleton');
      expect(skeleton).toHaveAttribute('aria-busy', 'true');
      expect(skeleton).toHaveAttribute('aria-label', 'aboutLoading');
      expect(document.getElementById('about')).toBeInTheDocument();
      expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
      expect(screen.queryByTestId('about-portrait')).not.toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    }
  );

  it('keeps loaded content during a pending background refetch without a skeleton', () => {
    render(<About content={CONTENT} status="pending" />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('State Full Name');
    expect(screen.getByText('STATE_PITCH_RU')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'STATE_CTA_RU' })).toHaveAttribute('href', '#contact');
  });
});

describe('About: rejected query state (E2 §6)', () => {
  it('renders the error placeholder with retry when rejected without loaded content', () => {
    const onRetry = vi.fn();
    render(<About content={null} status="rejected" onRetry={onRetry} />);

    expect(document.getElementById('about')).toBeInTheDocument();
    const errorWrapper = screen.getByTestId('about-error').parentElement;
    expect(errorWrapper).toHaveClass(styles.placeholder ?? '');
    expect(errorWrapper).not.toHaveClass(styles.stack ?? '');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('aboutLoadError');
    expect(screen.getByText('aboutLoadError')).toBeInTheDocument();
    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
    expect(screen.queryByText('aboutEmpty')).not.toBeInTheDocument();
    expect(screen.queryByTestId('about-portrait')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'aboutRetry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('retains loaded content on a rejected refetch — no skeleton or error', () => {
    render(<About content={CONTENT} status="rejected" />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByText('aboutLoadError')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('State Full Name');
    expect(screen.getByRole('link', { name: 'STATE_CTA_RU' })).toHaveAttribute('href', '#contact');
  });
});

describe('About: settled empty states (E2 §6)', () => {
  it('renders the empty placeholder with a single h1 when fulfilled with null content (204)', () => {
    render(<About content={null} status="fulfilled" />);

    expect(document.getElementById('about')).toBeInTheDocument();
    const emptyWrapper = screen.getByTestId('about-empty').parentElement;
    expect(emptyWrapper).toHaveClass(styles.placeholder ?? '');
    expect(emptyWrapper).not.toHaveClass(styles.stack ?? '');
    expect(screen.getByText('aboutEmpty')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('aboutEmpty');
    expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
    expect(screen.queryByText('aboutLoadError')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders the empty placeholder with a single h1 when uninitialized with null content', () => {
    render(<About content={null} status="uninitialized" />);

    expect(document.getElementById('about')).toBeInTheDocument();
    expect(screen.getByText('aboutEmpty')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('aboutEmpty');
    expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
    expect(screen.queryByText('aboutLoadError')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders fulfilled content normally', () => {
    render(<About content={CONTENT} status="fulfilled" />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('State Full Name');
    expect(screen.getByText('STATE_PITCH_RU')).toBeInTheDocument();
    expect(screen.getByText('STATE_STAT_RU')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'STATE_CTA_RU' })).toHaveAttribute('href', '#contact');
  });
});

describe('About: bare renders without status (E2 §6 compatibility)', () => {
  it('keeps the legacy empty panel for omitted/null content without status', () => {
    render(<About />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeEmptyDOMElement();
    expect(screen.queryByText('aboutEmpty')).not.toBeInTheDocument();
  });

  it('keeps the legacy empty panel for explicit null content without status', () => {
    render(<About content={null} />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeEmptyDOMElement();
    expect(screen.queryByText('aboutEmpty')).not.toBeInTheDocument();
  });

  it('renders content without status exactly as before', () => {
    render(<About content={CONTENT} />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('State Full Name');
  });
});
