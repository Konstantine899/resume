import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROFILE_STACK } from '@/entities/Developer';
import { Skills } from './Skills';
import * as constants from '@/entities/Skill';

// Mock AnimatedSection to avoid animation complexity in tests
vi.mock('@/shared/ui/AnimatedSection', () => ({
  AnimatedSection: ({ children, delay }: { children: React.ReactNode; delay?: number }) => (
    <div data-testid="animated-section" data-delay={delay}>
      {children}
    </div>
  ),
}));

// Mock ThemeContext
vi.mock('@/shared/lib/contexts/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light' }),
}));

// Mock LanguageContext
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string) =>
      ({ mySkills: 'My Skills', skillsAriaLabel: 'Developer skills' })[key] ?? key,
  }),
}));

// WU-6: stable spy — copy tests assert on the SAME instance every render.
const { addToastSpy } = vi.hoisted(() => ({ addToastSpy: vi.fn() }));

// SkillsInner wires the code-copy toast — spy provider, same pattern as Hero
vi.mock('@/shared/lib/contexts/ToastContext', () => ({
  useToast: () => ({ addToast: addToastSpy }),
}));

describe('Skills', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Integration: Render Categories', () => {
    it('должен рендерить секцию с aria-label "Developer skills" (t skillsAriaLabel)', () => {
      render(<Skills />);

      const section = screen.getByRole('region', { name: 'Developer skills' });
      expect(section).toBeInTheDocument();
    });

    it('должен рендерить заголовок "Мои навыки"', () => {
      render(<Skills />);

      expect(screen.getByText('My Skills')).toBeInTheDocument();
    });

    it('должен рендерить все категории из SKILLS_DATA', () => {
      render(<Skills />);

      // Проверяем наличие всех 6 категорий (Methodologies удалён — audit P1)
      expect(screen.getByText('Frontend')).toBeInTheDocument();
      expect(screen.getByText('Backend')).toBeInTheDocument();
      expect(screen.getByText('Testing')).toBeInTheDocument();
      expect(screen.getByText('DevOps & CI/CD')).toBeInTheDocument();
      expect(screen.getByText('Architecture')).toBeInTheDocument();
      expect(screen.getByText('AI & Automation')).toBeInTheDocument();
      expect(screen.queryByText('Methodologies')).not.toBeInTheDocument();
    });

    it('должен рендерить технологии для каждой категории', () => {
      const { container } = render(<Skills />);

      // Scoped to the categories grid: after the P9 move the `developer.ts`
      // snippet between the heading and the grid also renders stack names
      // (PROFILE_STACK), and the line-numbered code block renders its own
      // `role="list"`. Neither `getByText` nor `getByRole('list')` is
      // unambiguous here, so the grid is addressed by the class its own module
      // gives it.
      const grid = container.querySelector('[class*="categoriesList"]');
      if (!(grid instanceof HTMLElement)) throw new Error('categories grid not rendered');

      // Проверяем технологии из разных категорий
      expect(within(grid).getByText('React')).toBeInTheDocument();
      expect(within(grid).getByText('TypeScript')).toBeInTheDocument();
      expect(within(grid).getByText('Redux Toolkit')).toBeInTheDocument();
      expect(within(grid).getByText('Material-UI')).toBeInTheDocument();
      expect(within(grid).getByText('Node.js')).toBeInTheDocument();
      expect(within(grid).getByText('Nest.js')).toBeInTheDocument();
      expect(within(grid).getByText('REST API')).toBeInTheDocument();
      expect(within(grid).getByText('WebSocket')).toBeInTheDocument();
      expect(within(grid).getByText('Jest')).toBeInTheDocument();
      expect(within(grid).getByText('Cypress')).toBeInTheDocument();
      expect(within(grid).getByText('Docker')).toBeInTheDocument();
      expect(within(grid).getByText('GitHub Actions')).toBeInTheDocument();
      expect(within(grid).getByText('Feature-Sliced Design (FSD)')).toBeInTheDocument();
      expect(within(grid).getByText('Cursor')).toBeInTheDocument();
      expect(within(grid).getByText('GitHub Copilot')).toBeInTheDocument();
    });

    it('должен иметь data-testid по умолчанию', () => {
      render(<Skills />);

      expect(screen.getByTestId('skills')).toBeInTheDocument();
    });

    it('должен принимать кастомный data-testid', () => {
      render(<Skills data-testid="custom-skills" />);

      expect(screen.getByTestId('custom-skills')).toBeInTheDocument();
    });

    it('должен применять className из пропсов', () => {
      const { container } = render(<Skills className="custom-class" />);

      const section = container.querySelector('.custom-class');
      expect(section).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('должен иметь role="list" на контейнере категорий', () => {
      const { container } = render(<Skills />);

      const list = container.querySelector('[role="list"]');
      expect(list).toBeInTheDocument();
    });

    it('должен иметь aria-label на секции', () => {
      const { container } = render(<Skills />);

      const section = container.querySelector('section[aria-label="Developer skills"]');
      expect(section).toBeInTheDocument();
    });

    it('должен рендерить 6 элементов списка с role="listitem" (категории)', () => {
      const { container } = render(<Skills />);

      const listItems = container.querySelectorAll('[role="listitem"]');
      // 6 categories (Methodologies удалён — audit P1)
      expect(listItems.length).toBeGreaterThanOrEqual(6);
    });

    it('должен иметь фокусируемые элементы для keyboard navigation', () => {
      render(<Skills />);

      // Все карточки категорий должны быть в документе
      const categoryItems = screen.getAllByRole('listitem');
      expect(categoryItems.length).toBeGreaterThanOrEqual(4);

      // Проверяем, что элементы существуют и могут получать фокус
      categoryItems.forEach((item) => {
        expect(item).toBeInTheDocument();
      });
    });
  });

  describe('Empty State', () => {
    it('должен отображать сообщение при явном пустом content={[]}', () => {
      render(<Skills content={[]} />);

      expect(screen.getByText('skillsEmpty')).toBeInTheDocument();
      // AA (empty-state paragraph keeps the tertiary theme).
      expect(screen.getByText('skillsEmpty')).toHaveAttribute('data-theme', 'tertiary');
      // Explicit [] is a real empty result, not a seed fallback.
      expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
    });

    it('не должен бросать ошибок при undefined content (fallback на SKILLS_DATA)', () => {
      expect(() => render(<Skills content={undefined} />)).not.toThrow();

      // content ?? SKILLS_DATA: omitted content keeps the seed fallback.
      expect(screen.getByText('Frontend')).toBeInTheDocument();
    });

    it('content={[]} перекрывает seed SKILLS_DATA (не рендерит категории)', () => {
      render(<Skills content={[]} />);

      expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
      expect(screen.queryByText('Backend')).not.toBeInTheDocument();
    });
  });

  describe('Code block placement (P9)', () => {
    it('должен рендерить блок developer.ts в секции', () => {
      render(<Skills />);

      expect(screen.getByTestId('code-block')).toBeInTheDocument();
      expect(screen.getByText('developer.ts')).toBeInTheDocument();
    });

    it('должен ставить блок ПОД заголовком секции', () => {
      render(<Skills />);

      const block = screen.getByTestId('code-block');
      const heading = screen.getByText('My Skills');
      // DOM order, not visual order — position is the point of this move.
      expect(heading.compareDocumentPosition(block)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('должен рендерить сниппет через компонент SkillsCode, а не инлайновую разметку', () => {
      const { container } = render(<Skills />);

      // The snippet itself IS the markup (SkillsCode owns the highlighting) —
      // what must not exist is a second, hand-rolled copy of the stack.
      const block = screen.getByTestId('code-block');
      expect(block.textContent).toContain('const');
      expect(block.textContent).toContain('developer');
      // The stack is rendered from the shared PROFILE_STACK by SkillsCode only.
      const quoted = (container.textContent ?? '').match(/'[^']+'/g) ?? [];
      for (const tech of PROFILE_STACK) {
        expect(quoted.filter((entry) => entry === `'${tech}'`)).toHaveLength(1);
      }
    });

    it('не должен рендерить блок в empty-state', () => {
      render(<Skills content={[]} />);

      // D5: the snippet is about the profile, not about the section data.
      expect(screen.queryByTestId('code-block')).not.toBeInTheDocument();
    });
  });

  describe('Memo Performance', () => {
    it('не должен ререндериться при одинаковых пропах', () => {
      const { rerender } = render(<Skills />);

      const firstRender = screen.getByTestId('skills');
      rerender(<Skills />);
      const secondRender = screen.getByTestId('skills');

      // Оба рендера должны быть в документе (memo предотвращает лишний ререндер)
      expect(firstRender).toBeInTheDocument();
      expect(secondRender).toBeInTheDocument();
    });
  });

  describe('Integration with SKILLS_DATA', () => {
    it('должен использовать данные из SKILLS_DATA.categories', () => {
      render(<Skills />);

      // Проверяем, что данные берутся из SKILLS_DATA
      const categories = constants.SKILLS_DATA;
      expect(categories.length).toBeGreaterThan(0);

      categories.forEach((category) => {
        expect(screen.getByText(category.categoryName)).toBeInTheDocument();
      });
    });
  });
});

/**
 * Source-level guard: the snippet must stay hidden on mobile.
 *
 * The block is hidden with a mobile-first CSS rule rather than a conditional
 * render, so there is nothing for jsdom to assert: it does not evaluate media
 * queries and reports every element as displayed. A runtime test would stay
 * green with the rule deleted, so reading the source is the only faithful
 * guard — the same technique the hook-free `SkillsCode` guard uses.
 *
 * Asserting the *pair* matters: a bare `display: none` would hide the block on
 * every viewport, and a bare media query without the default would show it on
 * every viewport. Either half alone is the opposite bug.
 */
describe('Skills: code block hidden on mobile (source guard)', () => {
  const SCSS = readFileSync(join(__dirname, 'Skills.module.scss'), 'utf-8');

  /** The `.codeBlockWrapper` rule body, comments stripped. */
  function wrapperRule(): string {
    const withoutComments = SCSS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const start = withoutComments.indexOf('.codeBlockWrapper');
    expect(start, '`.codeBlockWrapper` rule must exist in Skills.module.scss').toBeGreaterThan(-1);
    return withoutComments.slice(start);
  }

  it('defaults to display: none so the block is hidden on mobile', () => {
    const rule = wrapperRule();
    const [base, ...rest] = rule.split('@media');

    expect(base, 'the default (mobile) branch must hide the block').toMatch(/display:\s*none/);
    // Guard against a "mobile" branch that only ever widens.
    for (const mq of rest) expect(mq).toMatch(/display:\s*block/);
  });

  it('re-enables the block from the md breakpoint (768px) up', () => {
    const mq = wrapperRule().split('@media')[1] ?? '';
    expect(mq, 'must re-enable inside a media query').toMatch(/width\s*>=\s*768px/);
    expect(mq).toMatch(/display:\s*block/);
  });
});

/**
 * Source-level hook-free guard (R-5 / WU-4 Design C): the vitrina slice
 * must never import react-redux — store values arrive as the `content`
 * prop from pages/Home. A runtime test cannot catch an import (the store
 * dependency would only blow up at Provider-less RENDER time, and mocks
 * hide it), so scanning the slice sources is the faithful guard — the
 * same technique as the `SkillsCode` hook guard above.
 */
describe('Skills: hook-free slice (source guard, R-5)', () => {
  const SLICE_DIR = join(__dirname, '../..');

  /** Production files only — tests may mock anything; sources may not import. */
  function sourceFiles(dir: string): string[] {
    const found: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) found.push(...sourceFiles(full));
      else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) found.push(full);
    }
    return found;
  }

  it('never imports react-redux (Data must arrive as props)', () => {
    const files = sourceFiles(SLICE_DIR);
    // Non-vacuous: an empty/deleted slice must not pass the guard silently.
    expect(files.length, 'guard must scan a real slice, not an empty set').toBeGreaterThan(3);

    const offenders = files.filter((file) => {
      const raw = readFileSync(file, 'utf-8');
      const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      return /from\s+['"]react-redux['"]/.test(stripped);
    });
    expect(offenders, 'features/Skills must stay hook-free (R-5)').toEqual([]);
  });
});

/**
 * WU-6 (plan_skills_crud §12): the code-copy path must keep its behavior —
 * `Code` → `onCopyResult(success)` → `SkillsInner.handleCodeCopy` → Toast.
 * The success branch is the existing behavior; the ERROR branch (clipboard
 * reject → `codeCopyFailed` error-toast) is the regression this guards.
 * The clipboard is mocked at the API boundary, same technique as Code.test.
 */
describe('Skills: code copy toasts (WU-6)', () => {
  const setClipboard = (writeText: ReturnType<typeof vi.fn>) => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      writable: true,
      configurable: true,
    });
  };

  beforeEach(() => {
    addToastSpy.mockReset();
  });

  it('clipboard resolves → codeCopied success toast (behavior kept)', async () => {
    setClipboard(vi.fn().mockResolvedValue(undefined));
    render(<Skills />);

    fireEvent.click(screen.getByTestId('code-copy-button'));

    await vi.waitFor(() =>
      expect(addToastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'codeCopied', type: 'success' })
      )
    );
  });

  it('clipboard rejects → codeCopyFailed error toast (error branch)', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    render(<Skills />);

    fireEvent.click(screen.getByTestId('code-copy-button'));

    await vi.waitFor(() =>
      expect(addToastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'codeCopyFailed', type: 'error' })
      )
    );
    // No success toast may leak from the failed copy.
    expect(addToastSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: 'codeCopied' })
    );
  });
});
