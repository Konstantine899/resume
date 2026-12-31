import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CodeSkeleton } from './CodeSkeleton';
import type { CodeSkeletonProps } from './CodeSkeleton';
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

    it('пробрасывает props, data-testid и ref на корень inline-скелетона', () => {
      const ref = createRef<HTMLElement>();
      render(
        <CodeSkeleton
          variant="inline"
          ref={ref}
          id="inline-skeleton"
          data-testid="custom-inline-skeleton"
          style={{ width: '10px' }}
        />
      );

      const root = screen.getByTestId('custom-inline-skeleton');
      expect(root).toHaveAttribute('id', 'inline-skeleton');
      expect(root).toHaveStyle({ width: '10px' });
      expect(ref.current).toBe(root);
    });

    it('не позволяет rest-props переопределить управляемые атрибуты inline-корня', () => {
      const overrideProps = {
        variant: 'inline',
        'aria-busy': false,
        'data-skeleton': false,
        role: 'presentation',
        'aria-label': 'Hacked label',
      } as unknown as CodeSkeletonProps;
      const { container } = render(<CodeSkeleton {...overrideProps} />);

      const root = container.querySelector(`.${styles.inlineSkeleton}`);
      expect(root).toHaveAttribute('aria-busy', 'true');
      expect(root).toHaveAttribute('data-skeleton', 'true');
      expect(root).toHaveAttribute('role', 'status');
      expect(root).toHaveAttribute('aria-label', 'Loading');
      expect(screen.getByRole('status')).toHaveAccessibleName('Loading');
    });

    it('без consumer style сохраняет внутренний style Skeleton (а не перетирает его undefined)', () => {
      const { container } = render(<CodeSkeleton variant="inline" />);
      const root = container.querySelector(`.${styles.inlineSkeleton}`);

      expect(root).toBeInTheDocument();
      expect(root).toHaveAttribute('role', 'status');
      expect(root).toHaveAttribute('aria-busy', 'true');
      expect(root).toHaveAttribute('aria-label', 'Loading');
      const styleAttr = root?.getAttribute('style') ?? '';
      expect(styleAttr).not.toBe('');
      expect(styleAttr).toContain('--skeleton-duration');
      expect(styleAttr).toContain('--skeleton-delay');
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

    it('имеет единственный live region, а вложенные плейсхолдеры используют общий декоративный контракт', () => {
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
        expect(placeholder).not.toHaveAttribute('aria-label');
        expect(placeholder).not.toHaveAttribute('data-skeleton');
      }
      expect(container.querySelector(`.${styles.terminalDots}`)).toHaveAttribute(
        'aria-hidden',
        'true'
      );
    });

    it('не позволяет rest-props переопределить управляемые атрибуты block-корня', () => {
      const overrideProps = {
        variant: 'block',
        'aria-busy': false,
        'data-skeleton': false,
        role: 'presentation',
        'aria-label': 'Hacked label',
      } as unknown as CodeSkeletonProps;
      const { container } = render(<CodeSkeleton {...overrideProps} />);

      const root = container.querySelector(`.${styles.blockSkeleton}`);
      expect(root).toHaveAttribute('aria-busy', 'true');
      expect(root).toHaveAttribute('data-skeleton', 'true');
      expect(root).toHaveAttribute('role', 'status');
      expect(root).toHaveAttribute('aria-label', 'Loading');
      expect(screen.getByRole('status')).toHaveAccessibleName('Loading');
    });

    it('пробрасывает maxHeight как CSS-переменную на корень', () => {
      const { container } = render(<CodeSkeleton variant="block" maxHeight="160px" />);
      const root = container.querySelector(`.${styles.blockSkeleton}`);

      expect(root?.getAttribute('style') ?? '').toContain('--code-skeleton-content-height: 160px');
      expect(root).toHaveStyle({ '--code-skeleton-content-height': '160px' });
    });

    it('пробрасывает props, data-testid, style и ref на корень block-скелетона', () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <CodeSkeleton
          variant="block"
          ref={ref}
          id="block-skeleton"
          data-testid="custom-block-skeleton"
          maxHeight="100px"
          style={{ marginTop: '4px' }}
        />
      );

      const root = screen.getByTestId('custom-block-skeleton');
      expect(root).toHaveAttribute('id', 'block-skeleton');
      expect(root).toHaveStyle({
        '--code-skeleton-content-height': '100px',
        marginTop: '4px',
      });
      expect(ref.current).toBe(root);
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
      const terminalDots = container.querySelector(`.${styles.terminalDots}`);
      expect(terminalDots).toBeInTheDocument();
      expect(terminalDots).toHaveClass(resolveCssModuleKey(styles, 'terminalDots'));
      const title = container.querySelector(`.${styles.title}`);
      expect(title).toBeInTheDocument();
      expect(title).toHaveClass(resolveCssModuleKey(styles, 'title'));
      const titleSkeleton = container.querySelector(`.${styles.titleSkeleton}`);
      expect(titleSkeleton).toBeInTheDocument();
      expect(titleSkeleton).toHaveClass(resolveCssModuleKey(styles, 'titleSkeleton'));
      expect(container.querySelectorAll(`.${styles.dot}`)).toHaveLength(3);
    });
  });

  describe('type-контракт', () => {
    it('inline не принимает block-props, block требует variant и не принимает size', () => {
      const validInline = <CodeSkeleton variant="inline" size="md" />;
      const validInlineDefault = <CodeSkeleton />;
      const validBlock = (
        <CodeSkeleton variant="block" language="ts" title="t" copyable maxHeight="120px" />
      );
      // @ts-expect-error block-only prop on inline skeleton
      const invalidInlineLanguage: CodeSkeletonProps = {
        variant: 'inline',
        language: 'ts',
      };
      // @ts-expect-error block-only prop on inline skeleton
      const invalidInlineTitle: CodeSkeletonProps = {
        variant: 'inline',
        title: 't',
      };
      // @ts-expect-error block-only prop on inline skeleton
      const invalidInlineCopyable: CodeSkeletonProps = {
        variant: 'inline',
        copyable: true,
      };
      // @ts-expect-error block-only prop on inline skeleton
      const invalidInlineMaxHeight: CodeSkeletonProps = {
        variant: 'inline',
        maxHeight: '120px',
      };
      const invalidBlockSize: CodeSkeletonProps = {
        variant: 'block',
        // @ts-expect-error inline-only prop on block skeleton
        size: 'md',
      };
      // @ts-expect-error block-only props require variant="block"
      const invalidBlockPropsWithoutVariant: CodeSkeletonProps = {
        language: 'ts',
      };

      expect(validInline).toBeTruthy();
      expect(validInlineDefault).toBeTruthy();
      expect(validBlock).toBeTruthy();
      expect(invalidInlineLanguage).toBeTruthy();
      expect(invalidInlineTitle).toBeTruthy();
      expect(invalidInlineCopyable).toBeTruthy();
      expect(invalidInlineMaxHeight).toBeTruthy();
      expect(invalidBlockSize).toBeTruthy();
      expect(invalidBlockPropsWithoutVariant).toBeTruthy();
    });
  });
});
