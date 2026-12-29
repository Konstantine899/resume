import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CodeSkeleton } from './CodeSkeleton';
import styles from './CodeSkeleton.module.scss';

describe('CodeSkeleton', () => {
  describe('inline', () => {
    it.each(['sm', 'md', 'lg'] as const)(
      'рендерит inline-скелетон с классом размера "%s"',
      (size) => {
        const { container } = render(<CodeSkeleton variant="inline" size={size} />);
        const el = container.querySelector(`.${styles.inlineSkeleton}`);

        expect(el).toBeInTheDocument();
        expect(el).toHaveClass(styles[size] ?? '');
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

    it('несёт data-skeleton и aria-busy на корне', () => {
      const { container } = render(<CodeSkeleton variant="block" />);
      const root = container.querySelector(`.${styles.blockSkeleton}`);

      expect(root).toHaveAttribute('data-skeleton', 'true');
      expect(root).toHaveAttribute('aria-busy', 'true');
    });
  });
});
