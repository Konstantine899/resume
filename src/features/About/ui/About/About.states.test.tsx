// ============================================
// About tests — E2 §6 query states
// ============================================
//
// The server-backed vitrina receives nullable content + query status:
// - first-load pending (nothing loaded) → skeleton, no real content;
// - pending refetch with loaded content → keeps the content, no skeleton;
// - rejected without content → section hidden (error is logged by HomePage);
// - rejected with loaded content → keeps the content, no skeleton;
// - fulfilled/uninitialized null (204 / nothing configured) → hidden;
// - bare renders without status keep the legacy nullable-content behavior.

import type { AboutContent } from '@/entities/AboutContent';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { About } from './About';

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
  it('hides the section when rejected without loaded content', () => {
    const { container } = render(<About content={null} status="rejected" />);

    expect(container).toBeEmptyDOMElement();
    expect(document.getElementById('about')).not.toBeInTheDocument();
    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
  });

  it('retains loaded content on a rejected refetch — no skeleton or hide', () => {
    render(<About content={CONTENT} status="rejected" />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('State Full Name');
    expect(screen.getByRole('link', { name: 'STATE_CTA_RU' })).toHaveAttribute('href', '#contact');
  });
});

describe('About: settled empty states (E2 §6)', () => {
  it('hides the section when fulfilled with null content (204)', () => {
    const { container } = render(<About content={null} status="fulfilled" />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
  });

  it('hides the section when uninitialized with null content', () => {
    const { container } = render(<About content={null} status="uninitialized" />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('about-panel')).not.toBeInTheDocument();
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
  });

  it('keeps the legacy empty panel for explicit null content without status', () => {
    render(<About content={null} />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeEmptyDOMElement();
  });

  it('renders content without status exactly as before', () => {
    render(<About content={CONTENT} />);

    expect(screen.queryByTestId('about-skeleton')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('State Full Name');
  });
});
