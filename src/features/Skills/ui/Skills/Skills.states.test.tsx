// ============================================
// Skills tests — E2 §6 query states
// ============================================
//
// The server-backed vitrina receives nullable content + query status:
// - first-load pending (nothing loaded) → skeleton section, no cards/code;
// - pending refetch with loaded content → keeps the content, no skeleton;
// - rejected without content → section hidden (no retry, no logging);
// - rejected with loaded content → keeps the content, no skeleton;
// - fulfilled/uninitialized without content → hidden;
// - a defined status never falls back to the SKILLS_DATA seed;
// - bare renders without status keep the legacy nullable-content behavior.

import type { SkillCategoryData } from '@/entities/Skill';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Skills } from './Skills';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({ t: (key: string) => key, language: 'ru' }),
}));
vi.mock('@/shared/ui/AnimatedSection', () => ({
  AnimatedSection: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="animated-section">{children}</div>
  ),
}));
vi.mock('@/shared/lib/contexts/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light' }),
}));
// SkillsInner wires the code-copy toast — spy provider (useToast throws outside
// a provider), same pattern as Skills.test.tsx.
vi.mock('@/shared/lib/contexts/ToastContext', () => ({
  useToast: () => ({ addToast: vi.fn() }),
}));

const CONTENT: SkillCategoryData[] = [
  {
    category: 'frontend',
    categoryName: 'State Frontend',
    technologies: [{ name: 'StateReact', iconSvg: 'https://cdn.example/react.svg' }],
  },
];

afterEach(() => {
  vi.clearAllMocks();
});

describe('Skills: first-load skeleton (E2 §6)', () => {
  it.each([null, undefined])(
    'renders the skeleton when pending with content %s — no cards, no code block',
    (content) => {
      render(<Skills content={content} status="pending" />);

      const skeleton = screen.getByTestId('skills-skeleton');
      expect(skeleton).toHaveAttribute('aria-busy', 'true');
      expect(skeleton).toHaveAttribute('aria-label', 'loading');
      expect(document.getElementById('skills')).toBeInTheDocument();
      expect(screen.queryByTestId('skill-item')).not.toBeInTheDocument();
      expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();
      expect(screen.queryByTestId('code-block')).not.toBeInTheDocument();
    }
  );

  it('renders the skeleton when pending with an explicit empty collection', () => {
    render(<Skills content={[]} status="pending" />);

    expect(screen.getByTestId('skills-skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-item')).not.toBeInTheDocument();
    expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();
  });

  it('keeps loaded content during a pending background refetch without a skeleton', () => {
    render(<Skills content={CONTENT} status="pending" />);

    expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('State Frontend')).toBeInTheDocument();
    expect(screen.getByTestId('code-block')).toBeInTheDocument();
  });
});

describe('Skills: settled empty states (E2 §6)', () => {
  it.each(['fulfilled', 'rejected', 'uninitialized'] as const)(
    'hides the section when %s without loaded content',
    (status) => {
      const { container } = render(<Skills content={null} status={status} />);

      expect(container).toBeEmptyDOMElement();
      expect(document.getElementById('skills')).not.toBeInTheDocument();
      expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();
    }
  );

  it('hides the section when rejected with an explicit empty collection', () => {
    const { container } = render(<Skills content={[]} status="rejected" />);

    expect(container).toBeEmptyDOMElement();
    expect(document.getElementById('skills')).not.toBeInTheDocument();
  });

  it('hides the section when fulfilled with an explicit empty collection', () => {
    const { container } = render(<Skills content={[]} status="fulfilled" />);

    expect(container).toBeEmptyDOMElement();
    expect(document.getElementById('skills')).not.toBeInTheDocument();
  });

  it('hides the section when uninitialized with an explicit empty collection', () => {
    const { container } = render(<Skills content={[]} status="uninitialized" />);

    expect(container).toBeEmptyDOMElement();
    expect(document.getElementById('skills')).not.toBeInTheDocument();
  });

  it('retains loaded content on a rejected refetch — no skeleton or hide', () => {
    render(<Skills content={CONTENT} status="rejected" />);

    expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('State Frontend')).toBeInTheDocument();
    expect(screen.getByTestId('code-block')).toBeInTheDocument();
  });

  it('renders fulfilled content normally', () => {
    render(<Skills content={CONTENT} status="fulfilled" />);

    expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('State Frontend')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'skillsAriaLabel' })).toBeInTheDocument();
  });
});

describe('Skills: a defined status never uses the seed (E2 §6)', () => {
  it('pending with omitted content renders the skeleton, not SKILLS_DATA categories', () => {
    render(<Skills status="pending" />);

    expect(screen.getByTestId('skills-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
  });

  it.each(['fulfilled', 'rejected', 'uninitialized'] as const)(
    'settles to hidden with omitted content when status is %s',
    (status) => {
      const { container } = render(<Skills status={status} />);

      expect(container).toBeEmptyDOMElement();
      expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
    }
  );
});

describe('Skills: bare renders without status (E2 §6 compatibility)', () => {
  it.each([undefined, null])(
    'keeps the legacy SKILLS_DATA seed for omitted/null content (%s)',
    (content) => {
      render(<Skills content={content} />);

      expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
      expect(screen.getByText('Frontend')).toBeInTheDocument();
      expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();
    }
  );

  it('keeps the legacy empty state for an explicit empty collection', () => {
    render(<Skills content={[]} />);

    expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    const empty = screen.getByText('skillsEmpty');
    expect(empty).toHaveAttribute('data-theme', 'tertiary');
    expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
  });
});
