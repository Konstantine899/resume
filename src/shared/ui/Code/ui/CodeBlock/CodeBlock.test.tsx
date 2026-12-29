import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  });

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
