import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CodeBlockUi } from './CodeBlock';
import styles from './CodeBlock.module.scss';
import codeSkeletonStyles from '../CodeSkeleton/CodeSkeleton.module.scss';

type LayoutMetric = 'scrollHeight' | 'clientHeight' | 'scrollWidth' | 'clientWidth';
const LAYOUT_METRICS: readonly LayoutMetric[] = [
  'scrollHeight',
  'clientHeight',
  'scrollWidth',
  'clientWidth',
];
const originalLayoutDescriptors = new Map<LayoutMetric, PropertyDescriptor | undefined>();

/** Мокает layout-метрики jsdom (по умолчанию все 0) для проверки scrollable-логики. */
const mockLayoutMetrics = (metrics: Partial<Record<LayoutMetric, number>>) => {
  for (const key of LAYOUT_METRICS) {
    if (!originalLayoutDescriptors.has(key)) {
      originalLayoutDescriptors.set(
        key,
        Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)
      );
    }
    Object.defineProperty(HTMLElement.prototype, key, {
      configurable: true,
      get: () => metrics[key] ?? 0,
    });
  }
};

const restoreLayoutMetrics = () => {
  for (const [key, descriptor] of originalLayoutDescriptors) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, key, descriptor);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, key);
    }
  }
  originalLayoutDescriptors.clear();
};

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      const map: Record<string, string> = {
        copy: 'Copy',
        copied: 'Copied!',
        copyCode: 'Copy code',
        clickToCopy: 'Copy code',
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
    restoreLayoutMetrics();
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

    it('consumer data-testid переопределяет дефолтный code-block', () => {
      render(<CodeBlockUi data-testid="custom-block">const x = 10;</CodeBlockUi>);

      expect(screen.getByTestId('custom-block')).toBeInTheDocument();
      expect(screen.queryByTestId('code-block')).not.toBeInTheDocument();
    });

    it('передаёт maxHeight в block-скелетон через CSS-переменную', () => {
      render(
        <CodeBlockUi skeleton maxHeight="160px">
          const x = 10;
        </CodeBlockUi>
      );

      const skeletonRoot = screen.getByRole('status');
      expect(skeletonRoot.style.getPropertyValue('--code-skeleton-content-height')).toBe('160px');
    });

    it('не выставляет aria-busy на корне блока, а loading-статус скелетона сохраняет aria-busy', () => {
      const { rerender } = render(<CodeBlockUi skeleton>const x = 10;</CodeBlockUi>);

      const root = screen.getByTestId('code-block');
      expect(root).not.toHaveAttribute('aria-busy');
      const skeletonStatus = screen.getByRole('status');
      expect(skeletonStatus).toHaveAttribute('aria-busy', 'true');
      expect(skeletonStatus).toHaveAccessibleName('loading');

      rerender(<CodeBlockUi>const x = 10;</CodeBlockUi>);
      expect(screen.getByTestId('code-block')).not.toHaveAttribute('aria-busy');
    });

    it('передаёт состояние isCopying в header-кнопку как loading', () => {
      const { rerender } = render(
        <CodeBlockUi copyable isCopying>
          const x = 10;
        </CodeBlockUi>
      );

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toHaveAttribute('data-state', 'loading');
      expect(screen.getByTestId('code-block')).not.toHaveAttribute('aria-busy');

      rerender(
        <CodeBlockUi copyable isCopying={false}>
          const x = 10;
        </CodeBlockUi>
      );
      const idleButton = screen.getByTestId('code-copy-button');
      expect(idleButton).not.toHaveAttribute('aria-busy');
      expect(idleButton).toHaveAttribute('data-state', 'idle');
    });

    it('передаёт в block-скелетон copyable только при активном копировании', () => {
      const { container, rerender } = render(
        <CodeBlockUi skeleton copyable>
          const x = 10;
        </CodeBlockUi>
      );

      expect(container.querySelector(`.${codeSkeletonStyles.copyButton}`)).toBeInTheDocument();

      rerender(
        <CodeBlockUi skeleton copyable disabled>
          const x = 10;
        </CodeBlockUi>
      );
      expect(container.querySelector(`.${codeSkeletonStyles.copyButton}`)).not.toBeInTheDocument();
    });

    it('передаёт maxHeight в block-контент через style', () => {
      const { container } = render(<CodeBlockUi maxHeight="240px">const x = 10;</CodeBlockUi>);

      const content = container.querySelector(`.${styles.blockContent}`);
      expect(content).toBeInTheDocument();
      expect((content as HTMLElement).style.maxHeight).toBe('240px');
    });
  });

  describe('Accessibility', () => {
    const getContent = (): HTMLElement => {
      const content = screen.getByTestId('code-block').querySelector(`.${styles.blockContent}`);
      if (!(content instanceof HTMLElement)) {
        throw new Error('Expected blockContent element');
      }
      return content;
    };

    it('не выставляет tabIndex=0 для нескроллируемого контента и не создаёт region без имени', () => {
      render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('tabIndex');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');
      const content = getContent();
      expect(content).not.toHaveAttribute('tabIndex');
      expect(content).not.toHaveAttribute('role');
      expect(content).not.toHaveAttribute('aria-label');
    });

    it('выставляет tabIndex=0 на скроллере при вертикальном overflow и даёт ему доступное имя', () => {
      mockLayoutMetrics({ scrollHeight: 240, clientHeight: 120 });
      render(
        <CodeBlockUi maxHeight="120px" title="example.ts">
          {['line 1', 'line 2', 'line 3', 'line 4'].join('\n')}
        </CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('tabIndex');
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute(
        'aria-label',
        '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: example.ts'
      );
      const content = getContent();
      expect(content).toHaveAttribute('tabIndex', '0');
      expect(content).toHaveAttribute('role', 'group');
      expect(content).toHaveAccessibleName('__LOCALIZED_CODE_BLOCK_WITH_TITLE__: example.ts');
    });

    it('выставляет tabIndex=0 на скроллере при горизонтальном overflow', () => {
      mockLayoutMetrics({
        scrollHeight: 100,
        clientHeight: 100,
        scrollWidth: 320,
        clientWidth: 120,
      });
      render(<CodeBlockUi>{'const longLine = "0123456789".repeat(20);'}</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('tabIndex');
      expect(block).not.toHaveAttribute('role');
      const content = getContent();
      expect(content).toHaveAttribute('tabIndex', '0');
      expect(content).toHaveAttribute('role', 'group');
      expect(content).toHaveAccessibleName('__LOCALIZED_CODE_BLOCK__');
    });

    it('не выставляет tabIndex=0 в skeleton-режиме даже при overflow-метриках', () => {
      mockLayoutMetrics({ scrollHeight: 240, clientHeight: 120 });
      render(
        <CodeBlockUi skeleton maxHeight="120px">
          const x = 10;
        </CodeBlockUi>
      );

      expect(screen.getByTestId('code-block')).not.toHaveAttribute('tabIndex');
      expect(screen.getByTestId('code-block')).not.toHaveAttribute('role');
      expect(screen.getByTestId('code-block')).not.toHaveAttribute('aria-label');
      expect(screen.getByTestId('code-block').querySelector(`.${styles.blockContent}`)).toBeNull();
    });

    it('обновляет scrollable-состояние при callback ResizeObserver', () => {
      let observerCallback: ResizeObserverCallback | undefined;
      const observe = vi.fn();
      const disconnect = vi.fn();
      class MockResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          observerCallback = callback;
        }

        observe = observe;
        unobserve = vi.fn();
        disconnect = disconnect;
      }
      vi.stubGlobal('ResizeObserver', MockResizeObserver);
      try {
        mockLayoutMetrics({ scrollHeight: 100, clientHeight: 100 });
        const { unmount } = render(<CodeBlockUi>const x = 10;</CodeBlockUi>);

        const content = getContent();
        expect(content).not.toHaveAttribute('tabIndex');
        expect(observe).toHaveBeenCalled();
        expect(observerCallback).toBeTypeOf('function');

        mockLayoutMetrics({ scrollHeight: 240, clientHeight: 100 });
        act(() => {
          observerCallback?.([], {} as ResizeObserver);
        });

        expect(content).toHaveAttribute('tabIndex', '0');
        unmount();
        expect(disconnect).toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('обновляет scrollable-состояние при внутренней DOM-мутации', async () => {
      mockLayoutMetrics({ scrollHeight: 240, clientHeight: 120 });
      render(
        <CodeBlockUi maxHeight="120px">
          <span>line 1</span>
        </CodeBlockUi>
      );

      const content = getContent();
      expect(content).toHaveAttribute('tabIndex', '0');
      expect(content).toHaveAttribute('role', 'group');
      expect(content).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK__');

      const codeEl = screen.getByTestId('code-block').querySelector('code');
      expect(codeEl).toBeInTheDocument();
      mockLayoutMetrics({ scrollHeight: 100, clientHeight: 100 });
      await act(async () => {
        if (!codeEl) return;
        const appended = document.createElement('span');
        appended.textContent = 'line 2';
        codeEl.append(appended);
        await Promise.resolve();
      });

      await waitFor(() => {
        expect(content).not.toHaveAttribute('tabIndex');
        expect(content).not.toHaveAttribute('role');
        expect(content).not.toHaveAttribute('aria-label');
      });
    });

    it('работает без ResizeObserver (guard при undefined)', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      try {
        mockLayoutMetrics({ scrollHeight: 240, clientHeight: 120 });
        render(<CodeBlockUi maxHeight="120px">{['line 1', 'line 2'].join('\n')}</CodeBlockUi>);

        expect(getContent()).toHaveAttribute('tabIndex', '0');
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('пересчитывает scrollable-состояние при изменении maxHeight без ResizeObserver', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      try {
        mockLayoutMetrics({ scrollHeight: 100, clientHeight: 100 });
        const { rerender } = render(
          <CodeBlockUi maxHeight="200px">{['line 1', 'line 2'].join('\n')}</CodeBlockUi>
        );
        expect(getContent()).not.toHaveAttribute('tabIndex');

        mockLayoutMetrics({ scrollHeight: 240, clientHeight: 120 });
        rerender(<CodeBlockUi maxHeight="120px">{['line 1', 'line 2'].join('\n')}</CodeBlockUi>);

        expect(getContent()).toHaveAttribute('tabIndex', '0');
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('создаёт role="region" на контейнере при явном title', () => {
      render(<CodeBlockUi title="test.ts">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: test.ts');
    });

    it('должен принимать aria-label и создавать region', () => {
      render(<CodeBlockUi ariaLabel="Code block: test.ts">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute('aria-label', 'Code block: test.ts');
    });

    it('не создаёт region на корне без title/ariaLabel, но даёт скроллеру локализованное имя', () => {
      mockLayoutMetrics({ scrollHeight: 240, clientHeight: 120 });
      render(
        <CodeBlockUi maxHeight="120px">{['line 1', 'line 2', 'line 3'].join('\n')}</CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');
      const content = getContent();
      expect(content).toHaveAttribute('role', 'group');
      expect(content).toHaveAccessibleName('__LOCALIZED_CODE_BLOCK__');
    });

    it('должен использовать локализованный aria-label с title', () => {
      render(<CodeBlockUi title="test.ts">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: test.ts');
    });

    it('обрезает пробелы title в aria-label региона и отображаемом header', () => {
      render(<CodeBlockUi title="  test.ts  ">const x = 10;</CodeBlockUi>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: test.ts');
      expect(screen.getByText('test.ts')).toBeInTheDocument();
      expect(screen.queryByText('  test.ts  ')).not.toBeInTheDocument();
    });

    it('не рендерит header title/separator и skeleton title для пробельного title', () => {
      const { container, rerender } = render(
        <CodeBlockUi title="   " language="TypeScript">
          const x = 10;
        </CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');
      expect(screen.getByText('TypeScript').parentElement?.childNodes).toHaveLength(1);
      expect(screen.queryByText('·')).not.toBeInTheDocument();

      rerender(
        <CodeBlockUi skeleton title="   " language="TypeScript">
          const x = 10;
        </CodeBlockUi>
      );
      expect(container.querySelector(`.${codeSkeletonStyles.language}`)).toBeInTheDocument();
      expect(
        container.querySelector(`.${codeSkeletonStyles.titleSkeleton}`)
      ).not.toBeInTheDocument();
    });

    it('не создаёт region при пустом или пробельном ariaLabel', () => {
      const { rerender } = render(<CodeBlockUi ariaLabel="">const x = 10;</CodeBlockUi>);

      let block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');

      rerender(<CodeBlockUi ariaLabel="   ">const x = 10;</CodeBlockUi>);
      block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');
    });

    it('не создаёт region при пустом или пробельном ariaLabel в skeleton-режиме', () => {
      const { rerender } = render(
        <CodeBlockUi skeleton ariaLabel="">
          const x = 10;
        </CodeBlockUi>
      );

      let block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');

      rerender(
        <CodeBlockUi skeleton ariaLabel="   ">
          const x = 10;
        </CodeBlockUi>
      );
      block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');
    });

    it('использует title для region при пустом ariaLabel', () => {
      render(
        <CodeBlockUi ariaLabel="" title="test.ts">
          const x = 10;
        </CodeBlockUi>
      );

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute('aria-label', '__LOCALIZED_CODE_BLOCK_WITH_TITLE__: test.ts');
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

    it('объявляет ошибку копирования единственным видимым status-регионом вне pre/code и не подменяет её на codeCopied', () => {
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
      expect(status).not.toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'statusError'));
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
      expect(button).toHaveAttribute('data-color-scheme', 'danger');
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
      expect(screen.getByTestId('code-copy-button')).toHaveAttribute(
        'data-color-scheme',
        'success'
      );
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

    it('пробрасывает onKeyDown на корень блока, а кнопка сохраняет нативные Enter/Space', async () => {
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

    it('пересчитывает line numbers при внутренней DOM-мутации компонентного child (MutationObserver)', async () => {
      render(
        <CodeBlockUi showLineNumbers>
          <span>line 1</span>
        </CodeBlockUi>
      );

      const codeEl = screen.getByTestId('code-block').querySelector('code');
      expect(codeEl).toBeInTheDocument();
      expect(screen.queryByText('2')).not.toBeInTheDocument();

      await act(async () => {
        if (!codeEl) return;
        const appended = document.createElement('span');
        appended.textContent = 'line 2';
        codeEl.append('\n', appended);
        await Promise.resolve();
      });

      await waitFor(() => {
        expect(screen.getByText('2')).toBeInTheDocument();
      });
    });

    it('сохраняет DOM-узлы номеров строк при изменении copy-состояния (мемоизация)', () => {
      const { container, rerender } = render(
        <CodeBlockUi showLineNumbers copyable>
          {multiLineCode}
        </CodeBlockUi>
      );
      const lineNumbersBefore = container.querySelector(`.${styles.lineNumbers}`);
      const firstLineBefore = container.querySelector(`.${styles.lineNumber}`);
      expect(lineNumbersBefore).toBeInTheDocument();

      rerender(
        <CodeBlockUi showLineNumbers copyable isCopied>
          {multiLineCode}
        </CodeBlockUi>
      );

      expect(container.querySelector(`.${styles.lineNumbers}`)).toBe(lineNumbersBefore);
      expect(container.querySelector(`.${styles.lineNumber}`)).toBe(firstLineBefore);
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
