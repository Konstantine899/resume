// ============================================
// Skills tests — E2 §6 query states
// ============================================
//
// The server-backed vitrina receives nullable content + query status:
// - first-load pending (nothing loaded) → skeleton section, no cards/code;
// - pending refetch with loaded content → keeps the content, no skeleton;
// - rejected without content → visible error placeholder + retry;
// - rejected with loaded content → keeps the content, no skeleton;
// - fulfilled/uninitialized without content → visible empty placeholder;
// - a defined status never falls back to the SKILLS_DATA seed;
// - bare renders without status keep the legacy nullable-content behavior.

import type { SkillCategoryData } from '@/entities/Skill';
import { fireEvent, render, screen } from '@testing-library/react';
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
  it.each(['fulfilled', 'uninitialized'] as const)(
    'renders the empty placeholder when %s without loaded content',
    (status) => {
      render(<Skills content={null} status={status} />);

      expect(document.getElementById('skills')).toBeInTheDocument();
      expect(screen.getByText('skillsEmpty')).toBeInTheDocument();
      expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByText('skillsLoadError')).not.toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'skillsAriaLabel' })).toBeInTheDocument();
    }
  );

  it('renders the error placeholder and retry when rejected without loaded content', () => {
    const onRetry = vi.fn();
    render(<Skills content={null} status="rejected" onRetry={onRetry} />);

    expect(document.getElementById('skills')).toBeInTheDocument();
    expect(screen.getByText('skillsLoadError')).toBeInTheDocument();
    expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'skillsRetry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders the error placeholder for rejected with an explicit empty collection', () => {
    const onRetry = vi.fn();
    render(<Skills content={[]} status="rejected" onRetry={onRetry} />);

    expect(document.getElementById('skills')).toBeInTheDocument();
    expect(screen.getByText('skillsLoadError')).toBeInTheDocument();
    expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'skillsRetry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it.each(['fulfilled', 'uninitialized'] as const)(
    'renders the empty placeholder with an explicit empty collection (%s)',
    (status) => {
      render(<Skills content={[]} status={status} />);

      expect(document.getElementById('skills')).toBeInTheDocument();
      expect(screen.getByText('skillsEmpty')).toBeInTheDocument();
      expect(screen.queryByText('skillsLoadError')).not.toBeInTheDocument();
      expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    }
  );

  it('retains loaded content on a rejected refetch — no skeleton or error', () => {
    render(<Skills content={CONTENT} status="rejected" />);

    expect(screen.queryByTestId('skills-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByText('skillsLoadError')).not.toBeInTheDocument();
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

  it.each(['fulfilled', 'uninitialized'] as const)(
    'settles to the empty placeholder with omitted content when status is %s',
    (status) => {
      render(<Skills status={status} />);

      expect(document.getElementById('skills')).toBeInTheDocument();
      expect(screen.getByText('skillsEmpty')).toBeInTheDocument();
      expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
    }
  );

  it('settles to the error placeholder with omitted content when status is rejected', () => {
    render(<Skills status="rejected" />);

    expect(document.getElementById('skills')).toBeInTheDocument();
    expect(screen.getByText('skillsLoadError')).toBeInTheDocument();
    expect(screen.queryByText('skillsEmpty')).not.toBeInTheDocument();
    expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
  });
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
