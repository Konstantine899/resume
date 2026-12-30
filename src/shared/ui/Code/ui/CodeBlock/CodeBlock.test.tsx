import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CodeBlockUi } from './CodeBlock';
import styles from './CodeBlock.module.scss';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      const map: Record<string, string> = {
        copy: 'Copy',
        copied: 'Copied!',
        copyCode: 'Copy code',
        clickToCopy: 'Click to copy code',
        codeCopied: 'Code copied to clipboard',
        codeCopyFailed: 'Failed to copy code',
        codeBlock: '__LOCALIZED_CODE_BLOCK__',
        codeBlockWithTitle: '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: {{title}}',
      };
      let value = map[key] ?? key;
      if (opts) {
        for (const [k, val] of Object.entries(opts)) {
          value = value.replace(new RegExp(`{{${k}}}`, 'g'), String(val));
        }
      }
      return value;
    },
  }),
}));

describe('CodeBlockUi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('должен рендерить базовую структуру: container с pre/code', () => {
      const { container } = render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

      const blockContainer = container.querySelector(`.${styles.blockContainer}`);
      expect(blockContainer).toBeInTheDocument();
      expect(container.querySelector('pre')).toBeInTheDocument();
      expect(container.querySelector('code')).toBeInTheDocument();
    });

    it('должен рендерить header с title и language', () => {
      render(
        <CodeBlockUi title="test.ts" language="TypeScript">
          const x = 10;
        </CodeBlockUi>
      );

      expect(screen.getByText('test.ts')).toBeInTheDocument();
      expect(screen.getByText('TypeScript')).toBeInTheDocument();
    });

    it('должен применять кастомный className', () => {
      const { container } = render(
        <CodeBlockUi className="custom-class">const x = 10;</CodeBlockUi>
      );

      const blockContainer = container.querySelector(`.${styles.blockContainer}`);
      expect(blockContainer).toHaveClass('custom-class');
    });

    it('должен иметь data-testid="code-block"', () => {
      render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

      expect(screen.getByTestId('code-block')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('должен иметь tabIndex={0} на контейнере для фокусировки', () => {
      render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('tabIndex', '0');
    });

    it('должен иметь role="region" на контейнере', () => {
      render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('role', 'region');
    });

    it('должен принимать aria-label', () => {
      render(<CodeBlockUi ariaLabel="Code block: test.ts">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('aria-label', 'Code block: test.ts');
    });

    it('должен использовать локализованный aria-label без title', () => {
      render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK__');
    });

    it('должен использовать локализованный aria-label с title', () => {
      render(<CodeBlockUi title="test.ts">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: test.ts');
    });

    it('должен сохранять явный пустой ariaLabel', () => {
      render(<CodeBlockUi ariaLabel="">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('aria-label', '');
    });

    it('должен сохранять явный пустой ariaLabel в skeleton-режиме', () => {
      render(
        <CodeBlockUi skeleton ariaLabel="">
          const x = 10;
        </CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('aria-label', '');
    });

    it('объявляет копирование единственным status-регионом вне pre/code только при активном копировании', () => {
      const { rerender } = render(<CodeBlockUi copyable>const x = 10;</CodeBlockUi>);

      const status = screen.getByRole('status');
      expect(status).toHaveTextContent('');
      const block = screen.getByTestId('code-block');
      const codeEl = block.querySelector('code');
      const preEl = block.querySelector('pre');
      expect(codeEl).toBeInTheDocument();
      expect(preEl).toBeInTheDocument();
      expect(codeEl?.contains(status)).toBe(false);
      expect(preEl?.contains(status)).toBe(false);

      rerender(
        <CodeBlockUi copyable isCopied>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(screen.getByRole('status')).toHaveTextContent('Code copied to clipboard');

      rerender(
        <CodeBlockUi copyable={false} isCopied>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.queryByRole('status')).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi copyable disabled isCopied>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.queryByRole('status')).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi copyable skeleton isCopied>
          const x = 10;
        </CodeBlockUi>
      );
      // Skeleton has its own single loading status and does not announce copy state.
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(screen.getByRole('status')).not.toHaveTextContent('Code copied to clipboard');
    });

    it('объявляет ошибку копирования единственным sr-only status-регионом вне pre/code и не подменяет её на codeCopied', () => {
      const { rerender } = render(
        <CodeBlockUi copyable isError>
          const x = 10;
        </CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      const codeEl = block.querySelector('code');
      const preEl = block.querySelector('pre');
      expect(codeEl).toBeInTheDocument();
      expect(preEl).toBeInTheDocument();
      const statuses = screen.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      const status = statuses[0];
      expect(status).toHaveTextContent('Failed to copy code');
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      expect(codeEl).not.toBeNull();
      expect(preEl).not.toBeNull();
      if (!codeEl || !preEl || !status) {
        throw new Error('Expected code, pre and status elements');
      }
      expect(codeEl.contains(status)).toBe(false);
      expect(preEl.contains(status)).toBe(false);
      expect(codeEl).not.toHaveTextContent('Failed to copy code');

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveTextContent('Copy');
      expect(button).toHaveAttribute('aria-label', 'Copy code');
      expect(button.className).toMatch(/color-scheme-danger/);
      const icon = button.querySelector('svg');
      expect(icon?.getAttribute('class')).toContain('lucide-triangle-alert');

      rerender(
        <CodeBlockUi copyable isCopied isError>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(screen.getByRole('status')).toHaveTextContent('Code copied to clipboard');
      expect(screen.queryByText('Failed to copy code')).not.toBeInTheDocument();
      expect(screen.getByTestId('code-copy-button').className).toMatch(/color-scheme-success/);
    });

    it('не показывает status-регион ошибки при copyable=false, disabled или skeleton', () => {
      const { rerender } = render(
        <CodeBlockUi copyable={false} isError>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.queryByRole('status')).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi copyable disabled isError>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.queryByRole('status')).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi copyable skeleton isError>
          const x = 10;
        </CodeBlockUi>
      );
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(screen.getByRole('status')).not.toHaveTextContent('Failed to copy code');
    });

    it('пробрасывает onKeyDown на root region, а кнопка сохраняет нативные Enter/Space', async () => {
      const user = userEvent.setup();
      const onKeyDown = vi.fn();
      const onCopy = vi.fn();
      render(
        <CodeBlockUi copyable onKeyDown={onKeyDown} onCopy={onCopy}>
          const x = 10;
        </CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      fireEvent.keyDown(block, { key: 'Enter' });
      expect(onKeyDown).toHaveBeenCalledTimes(1);
      expect(onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));

      const button = screen.getByTestId('code-copy-button');
      button.focus();
      await user.keyboard('{Enter}');
      await user.keyboard(' ');
      expect(onKeyDown).toHaveBeenCalledTimes(3);
      expect(onCopy).toHaveBeenCalledTimes(2);
    });
  });

  // Container queries in CodeBlock.module.scss scale font-size from the inline
  // size of .blockContainer. jsdom has no layout engine, so that responsive
  // ladder is verified by visual/Storybook review rather than unit tests here.

  describe('Line Numbers', () => {
    const multiLineCode = (
      <>
        <span>line 1</span>
        {'\n'}
        <span>line 2</span>
        {'\n'}
        <span>line 3</span>
      </>
    );

    it('должен показывать line numbers при showLineNumbers=true и мульти-лайн коде', () => {
      const { container } = render(<CodeBlockUi showLineNumbers>{multiLineCode}</CodeBlockUi>);

      const lineNumbers = container.querySelector(`.${styles.lineNumbers}`);
      expect(lineNumbers).toBeInTheDocument();
      expect(lineNumbers).toHaveAttribute('aria-hidden', 'true');
    });

    it('должен показывать номера 1-3 для трёх строк', () => {
      render(<CodeBlockUi showLineNumbers>{multiLineCode}</CodeBlockUi>);

      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('НЕ должен показывать line numbers для одной строки', () => {
      const { container } = render(<CodeBlockUi showLineNumbers>const x = 10;</CodeBlockUi>);

      const lineNumbers = container.querySelector(`.${styles.lineNumbers}`);
      expect(lineNumbers).not.toBeInTheDocument();
    });

    it('НЕ должен показывать line numbers при showLineNumbers=false', () => {
      const { container } = render(
        <CodeBlockUi showLineNumbers={false}>{multiLineCode}</CodeBlockUi>
      );

      const lineNumbers = container.querySelector(`.${styles.lineNumbers}`);
      expect(lineNumbers).not.toBeInTheDocument();
    });

    it('показывает line numbers для компонентного children по DOM-тексту', () => {
      const CodeChild = () => (
        <>
          <span>line 1</span>
          {'\n'}
          <span>line 2</span>
          {'\n'}
          <span>line 3</span>
        </>
      );

      render(
        <CodeBlockUi showLineNumbers>
          <CodeChild />
        </CodeBlockUi>
      );

      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('пересчитывает line numbers при переключении showLineNumbers и skeleton с компонентным child', () => {
      const CodeChild = () => (
        <>
          <span>line 1</span>
          {'\n'}
          <span>line 2</span>
          {'\n'}
          <span>line 3</span>
        </>
      );
      const { container, rerender } = render(
        <CodeBlockUi showLineNumbers={false} skeleton>
          <CodeChild />
        </CodeBlockUi>
      );

      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers={false} skeleton={false}>
          <CodeChild />
        </CodeBlockUi>
      );
      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers skeleton={false}>
          <CodeChild />
        </CodeBlockUi>
      );
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers skeleton>
          <CodeChild />
        </CodeBlockUi>
      );
      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers skeleton={false}>
          <CodeChild />
        </CodeBlockUi>
      );
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('пересчитывает line numbers при изменении некомпонентных children', () => {
      const { container, rerender } = render(
        <CodeBlockUi showLineNumbers>{['line 1', 'line 2'].join('\n')}</CodeBlockUi>
      );

      expect(container.querySelector(`.${styles.lineNumbers}`)).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();

      rerender(<CodeBlockUi showLineNumbers>single line</CodeBlockUi>);
      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers>{['line 1', 'line 2', 'line 3'].join('\n')}</CodeBlockUi>
      );
      expect(container.querySelector(`.${styles.lineNumbers}`)).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('пересчитывает line numbers при изменении props компонентного child', () => {
      const LinesChild = ({ count }: { count: number }) => (
        <>
          {Array.from({ length: count }, (_, index) => (
            <span key={index}>{`line ${index + 1}`}</span>
          )).reduce((acc, line, index) => (
            <>
              {acc}
              {index > 0 && '\n'}
              {line}
            </>
          ))}
        </>
      );
      const { container, rerender } = render(
        <CodeBlockUi showLineNumbers>
          <LinesChild count={1} />
        </CodeBlockUi>
      );

      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers>
          <LinesChild count={3} />
        </CodeBlockUi>
      );
      expect(container.querySelector(`.${styles.lineNumbers}`)).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers>
          <LinesChild count={1} />
        </CodeBlockUi>
      );
      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();
    });

    it('считает однострочный компонентный child одной строкой, а двухстрочный — двумя (граница 1→2)', () => {
      const OneLineChild = () => <span>const x = 10;</span>;
      const TwoLineChild = () => (
        <>
          <span>line 1</span>
          {'\n'}
          <span>line 2</span>
        </>
      );

      const { container, rerender } = render(
        <CodeBlockUi showLineNumbers>
          <OneLineChild />
        </CodeBlockUi>
      );

      expect(container.querySelector('code')).toHaveTextContent('const x = 10;');
      expect(container.querySelector(`.${styles.lineNumbers}`)).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers>
          <TwoLineChild />
        </CodeBlockUi>
      );

      expect(container.querySelector(`.${styles.lineNumbers}`)).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.queryByText('3')).not.toBeInTheDocument();
    });
  });

  describe('Copy Button', () => {
    it('должен показывать copy button при copyable=true', () => {
      render(<CodeBlockUi copyable>const x = 10;</CodeBlockUi>);

      expect(screen.getByTestId('code-copy-button')).toBeInTheDocument();
    });

    it('НЕ должен показывать copy button при copyable=false', () => {
      render(<CodeBlockUi copyable={false}>const x = 10;</CodeBlockUi>);

      expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
    });

    it('НЕ должен показывать copy button при disabled=true', () => {
      render(
        <CodeBlockUi copyable disabled>
          const x = 10;
        </CodeBlockUi>
      );

      expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
    });
  });
});
