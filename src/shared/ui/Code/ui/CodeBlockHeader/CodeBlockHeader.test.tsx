import { fireEvent, render, screen } from '@testing-library/react';
import { forwardRef } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import buttonWithIconStyles from '../../../Button/ui/ButtonWithIcon/ButtonWithIcon.module.scss';
import { CodeBlockHeader } from './CodeBlockHeader';
import styles from './CodeBlockHeader.module.scss';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string) =>
      ({
        copy: 'Copy',
        copied: 'Copied!',
        copyCode: 'Copy code',
        clickToCopy: 'Click to copy code',
        codeCopyFailed: 'Failed to copy code',
      })[key] ?? key,
  }),
}));

describe('CodeBlockHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('должен рендерить terminal dots и скрывать их от AT', () => {
      const { container } = render(<CodeBlockHeader />);

      const terminalDots = container.querySelector(`.${styles.terminalDots}`);
      expect(terminalDots).toBeInTheDocument();
      expect(terminalDots).toHaveAttribute('aria-hidden', 'true');
      const dots = terminalDots?.querySelectorAll(`.${styles.dot}`) ?? [];
      expect(dots).toHaveLength(3);
    });

    it('должен рендерить title и language', () => {
      render(<CodeBlockHeader title="test.ts" language="TypeScript" />);

      expect(screen.getByText('test.ts')).toBeInTheDocument();
      expect(screen.getByText('TypeScript')).toBeInTheDocument();
    });

    it('должен рендерить language badge без title', () => {
      render(<CodeBlockHeader language="TypeScript" />);

      expect(screen.getByText('TypeScript')).toBeInTheDocument();
    });

    it('должен рендерить кнопку Copy при copyable=true', () => {
      render(<CodeBlockHeader copyable />);

      const button = screen.getByTestId('code-copy-button');
      expect(button).toBeInTheDocument();
      expect(screen.getByText('Copy')).toBeInTheDocument();
    });

    it('НЕ должен рендерить кнопку при copyable=false', () => {
      render(<CodeBlockHeader copyable={false} />);

      expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
    });

    it('НЕ должен рендерить кнопку при disabled=true', () => {
      render(<CodeBlockHeader copyable disabled />);

      expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
    });

    it('разделяет language и title separator-символом, сохраняя доступные запросы', () => {
      render(<CodeBlockHeader title="developer.ts" language="TypeScript" />);

      expect(screen.getByText('developer.ts')).toBeInTheDocument();
      expect(screen.getByText('TypeScript')).toBeInTheDocument();
      const separator = screen.getByText('·');
      expect(separator).toHaveAttribute('aria-hidden', 'true');
      const titleContainer = screen.getByText('TypeScript').parentElement;
      expect(titleContainer?.childNodes).toHaveLength(3);
      expect(titleContainer?.childNodes[1]).toBe(separator);
      expect(titleContainer?.childNodes[2]).toHaveTextContent('developer.ts');
      expect(titleContainer?.childNodes[2]).toHaveClass(resolveCssModuleKey(styles, 'titleText'));
    });

    it('рендерит длинный title в отдельный .titleText-элемент для ellipsis', () => {
      const longTitle = 'very-long-file-name-that-should-be-truncated-with-ellipsis.tsx';
      render(<CodeBlockHeader title={longTitle} language="TypeScript" />);

      const titleText = screen.getByText(longTitle);
      expect(titleText).toHaveClass(resolveCssModuleKey(styles, 'titleText'));
      expect(resolveCssModuleKey(styles, 'titleText')).not.toBe('');
    });
  });

  describe('Copy States', () => {
    it('должен показывать иконку Copy и текст "Copy" в idle состоянии', () => {
      render(<CodeBlockHeader copyable isCopied={false} />);

      expect(screen.getByText('Copy')).toBeInTheDocument();
      expect(screen.getByTestId('code-copy-button').querySelector('svg')).toBeInTheDocument();
    });

    it('должен показывать иконку Check и текст "Copied!" при isCopied=true', () => {
      render(<CodeBlockHeader copyable isCopied />);

      expect(screen.getByText('Copied!')).toBeInTheDocument();
      expect(screen.getByTestId('code-copy-button').querySelector('svg')).toBeInTheDocument();
    });

    it('должен вызывать onCopy при клике на кнопку', () => {
      const handleCopy = vi.fn();
      render(<CodeBlockHeader copyable onCopy={handleCopy} />);

      fireEvent.click(screen.getByTestId('code-copy-button'));
      expect(handleCopy).toHaveBeenCalledTimes(1);
    });

    it('в idle состоянии использует brand colorScheme', () => {
      render(<CodeBlockHeader copyable isCopied={false} />);

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveClass(resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-brand'));
      expect(button).not.toHaveClass(
        resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-success')
      );
    });

    it('в copied состоянии использует success colorScheme', () => {
      render(<CodeBlockHeader copyable isCopied />);

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveClass(resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-success'));
      expect(button).not.toHaveClass(
        resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-brand')
      );
    });

    it('в error состоянии использует danger colorScheme, AlertTriangle и сохраняет Copy-лейбл без codeCopyFailed в кнопке', () => {
      render(<CodeBlockHeader copyable isError />);

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveTextContent('Copy');
      expect(button).toHaveAttribute('aria-label', 'Copy code');
      expect(button).not.toHaveTextContent('Failed to copy code');
      expect(button).toHaveClass(resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-danger'));
      expect(button).not.toHaveClass(
        resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-brand')
      );
      expect(button).not.toHaveClass(
        resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-success')
      );
      expect(button.querySelector('svg')?.getAttribute('class')).toContain('lucide-triangle-alert');
    });

    it('copied имеет приоритет над isError (успех не показывает danger)', () => {
      render(<CodeBlockHeader copyable isCopied isError />);

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveTextContent('Copied!');
      expect(button).toHaveAttribute('aria-label', 'Copied!');
      expect(button).toHaveClass(resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-success'));
      expect(button).not.toHaveClass(
        resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-danger')
      );
      expect(button.querySelector('svg')?.getAttribute('class')).not.toContain(
        'lucide-triangle-alert'
      );
    });
  });

  describe('Accessibility', () => {
    it('должен иметь aria-label="Copy code" в idle состоянии', () => {
      render(<CodeBlockHeader copyable isCopied={false} />);

      expect(screen.getByTestId('code-copy-button')).toHaveAttribute('aria-label', 'Copy code');
    });

    it('должен иметь aria-label="Copied!" при isCopied=true', () => {
      render(<CodeBlockHeader copyable isCopied />);

      expect(screen.getByTestId('code-copy-button')).toHaveAttribute('aria-label', 'Copied!');
    });
  });

  describe('Custom Icons', () => {
    const createIconFixture = (testId: string): LucideIcon =>
      forwardRef<SVGSVGElement, Omit<LucideProps, 'ref'>>((_props, ref) => (
        <svg ref={ref} data-testid={testId} />
      ));

    it('должен использовать кастомную иконку copy', () => {
      const CustomCopyIcon = createIconFixture('custom-copy');
      render(<CodeBlockHeader copyable icons={{ copy: CustomCopyIcon }} />);

      expect(screen.getByTestId('custom-copy')).toBeInTheDocument();
    });

    it('должен использовать кастомную иконку copied', () => {
      const CustomCopiedIcon = createIconFixture('custom-copied');
      render(<CodeBlockHeader copyable isCopied icons={{ copied: CustomCopiedIcon }} />);

      expect(screen.getByTestId('custom-copied')).toBeInTheDocument();
    });
  });
});
