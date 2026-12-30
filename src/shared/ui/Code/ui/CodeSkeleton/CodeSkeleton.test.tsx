import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CodeSkeleton } from './CodeSkeleton';
import styles from './CodeSkeleton.module.scss';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string) => ({ loading: 'Loading' })[key] ?? key,
  }),
}));

describe('CodeSkeleton', () => {
  describe('inline', () => {
    it.each(['sm', 'md', 'lg'] as const)(
      'рендерит inline-скелетон с классом размера "%s"',
      (size) => {
        const { container } = render(<CodeSkeleton variant="inline" size={size} />);
        const el = container.querySelector(`.${styles.inlineSkeleton}`);
        const sizeClass = resolveCssModuleKey(styles, size);

        expect(sizeClass).not.toBe('');
        expect(el).toBeInTheDocument();
        expect(el).toHaveClass(sizeClass);
        expect(el).toHaveAttribute('data-skeleton', 'true');
        expect(el).toHaveAttribute('aria-busy', 'true');
      }
    );

    it('мержит внешний className', () => {
      const { container } = render(<CodeSkeleton variant="inline" className="custom-class" />);

      expect(container.querySelector(`.${styles.inlineSkeleton}`)).toHaveClass('custom-class');
    });
  });

  describe('block', () => {
    it('рендерит block-скелетон с header-плейсхолдерами и контентом', () => {
      const { container } = render(
        <CodeSkeleton variant="block" language="TypeScript" title="developer.ts" copyable />
      );

      expect(container.querySelector(`.${styles.blockSkeleton}`)).toBeInTheDocument();
      expect(container.querySelector(`.${styles.language}`)).toBeInTheDocument();
      expect(container.querySelector(`.${styles.titleSkeleton}`)).toBeInTheDocument();
      expect(container.querySelector(`.${styles.copyButton}`)).toBeInTheDocument();
      expect(container.querySelector(`.${styles.contentSkeleton}`)).toBeInTheDocument();
    });

    it('скрывает опциональные language/title/copy-плейсхолдеры', () => {
      const { container } = render(<CodeSkeleton variant="block" />);

      expect(container.querySelector(`.${styles.language}`)).not.toBeInTheDocument();
      expect(container.querySelector(`.${styles.titleSkeleton}`)).not.toBeInTheDocument();
      expect(container.querySelector(`.${styles.copyButton}`)).not.toBeInTheDocument();
      expect(container.querySelector(`.${styles.contentSkeleton}`)).toBeInTheDocument();
    });

    it('несёт data-skeleton, aria-busy и accessible name из loading на корне', () => {
      const { container } = render(<CodeSkeleton variant="block" />);
      const root = container.querySelector(`.${styles.blockSkeleton}`);

      expect(root).toHaveAttribute('data-skeleton', 'true');
      expect(root).toHaveAttribute('aria-busy', 'true');
      expect(root).toHaveAttribute('role', 'status');
      expect(root).toHaveAttribute('aria-label', 'Loading');
      expect(screen.getByRole('status')).toHaveAccessibleName('Loading');
    });

    it('имеет единственный live region, а вложенные плейсхолдеры скрыты от AT без aria-busy/data-skeleton', () => {
      const { container } = render(
        <CodeSkeleton variant="block" language="TypeScript" title="developer.ts" copyable />
      );

      const statuses = screen.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      expect(statuses[0]).toBe(container.querySelector(`.${styles.blockSkeleton}`));

      const nestedPlaceholders = [
        container.querySelector(`.${styles.language}`),
        container.querySelector(`.${styles.titleSkeleton}`),
        container.querySelector(`.${styles.copyButton}`),
        container.querySelector(`.${styles.contentSkeleton}`),
      ];
      for (const placeholder of nestedPlaceholders) {
        expect(placeholder).toBeInTheDocument();
        expect(placeholder).toHaveAttribute('aria-hidden', 'true');
        expect(placeholder).toHaveAttribute('role', 'presentation');
        expect(placeholder).not.toHaveAttribute('role', 'status');
        expect(placeholder).not.toHaveAttribute('aria-busy');
        expect(placeholder).not.toHaveAttribute('data-skeleton');
      }
      expect(container.querySelector(`.${styles.terminalDots}`)).toHaveAttribute(
        'aria-hidden',
        'true'
      );
    });

    it('пробрасывает maxHeight как CSS-переменную на корень', () => {
      const { container } = render(<CodeSkeleton variant="block" maxHeight="160px" />);
      const root = container.querySelector(`.${styles.blockSkeleton}`);

      expect(root?.getAttribute('style') ?? '').toContain('--code-skeleton-max-height: 160px');
      expect(root).toHaveStyle({ '--code-skeleton-max-height': '160px' });
    });

    it('не выставляет CSS-переменную maxHeight без пропа', () => {
      const { container } = render(<CodeSkeleton variant="block" />);
      const root = container.querySelector(`.${styles.blockSkeleton}`);

      expect(root).not.toHaveAttribute('style');
    });

    it('геометрия header совпадает с CodeBlockHeader (классы header/terminalDots/title)', () => {
      const { container } = render(
        <CodeSkeleton variant="block" language="TypeScript" title="developer.ts" copyable />
      );

      const header = container.querySelector(`.${styles.header}`);
      expect(header).toBeInTheDocument();
      expect(header).toHaveClass(resolveCssModuleKey(styles, 'header'));
      expect(container.querySelector(`.${styles.terminalDots}`)).toBeInTheDocument();
      expect(container.querySelector(`.${styles.title}`)).toBeInTheDocument();
      expect(container.querySelectorAll(`.${styles.dot}`)).toHaveLength(3);
    });
  });
});
