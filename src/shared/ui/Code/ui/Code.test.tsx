import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { Code, CODE_LANGUAGES, CODE_SIZES, CODE_VARIANTS } from '@/shared/ui/Code';
import type { CodeInlineProps } from '@/shared/ui/Code';
import { Download, Mail } from 'lucide-react';
import codeBlockStyles from './CodeBlock/CodeBlock.module.scss';
import codeInlineStyles from './CodeInlineUi.module.scss';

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
        codeBlock: 'Code block',
        codeBlockWithTitle: 'Code block: {{title}}',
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

// Mock navigator.clipboard
const mockWriteText = vi.fn();
beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: mockWriteText },
    writable: true,
    configurable: true,
  });
  mockWriteText.mockResolvedValue(undefined);
});

describe('Code (Integration)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Public API', () => {
    it('экспортирует runtime-список известных языков', () => {
      expect(CODE_LANGUAGES).toEqual([
        'typescript',
        'javascript',
        'css',
        'html',
        'json',
        'bash',
        'python',
      ]);
    });

    it('экспортирует runtime-списки размеров и вариантов', () => {
      expect(CODE_SIZES).toEqual(['sm', 'md', 'lg']);
      expect(CODE_VARIANTS).toEqual(['inline', 'block']);
    });

    it('поддерживает публичный <Code asChild> с ref и описанием копирования', () => {
      const ref = createRef<HTMLElement>();
      render(
        <Code variant="inline" copyable asChild ref={ref}>
          <span>run me</span>
        </Code>
      );

      const el = screen.getByTestId('code-inline');
      expect(el.tagName).toBe('SPAN');
      expect(el).toHaveAttribute('role', 'button');
      expect(el).toHaveAttribute('aria-describedby');
      expect(ref.current).toBe(el);
    });

    it('поддерживает ref на корневой <div> блока', () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Code variant="block" ref={ref}>
          const x = 10;
        </Code>
      );

      expect(ref.current).toBe(screen.getByTestId('code-block'));
    });

    it('type-контракт: block-only props недоступны inline, asChild недоступен block', () => {
      const validInline = <Code id="inline-id">code</Code>;
      const validBlock = (
        <Code variant="block" language="ts" title="t" showLineNumbers maxHeight="120px">
          code
        </Code>
      );
      const invalidLanguage = (
        <Code
          variant="inline"
          // @ts-expect-error block-only prop on inline
          language="ts"
        >
          code
        </Code>
      );
      const invalidTitle = (
        <Code
          variant="inline"
          // @ts-expect-error block-only prop on inline
          title="t"
        >
          code
        </Code>
      );
      const invalidShowLineNumbers = (
        <Code
          variant="inline"
          // @ts-expect-error block-only prop on inline
          showLineNumbers
        >
          code
        </Code>
      );
      const invalidMaxHeight = (
        <Code
          variant="inline"
          // @ts-expect-error block-only prop on inline
          maxHeight="120px"
        >
          code
        </Code>
      );
      const invalidAsChild = (
        <Code
          variant="block"
          // @ts-expect-error asChild is inline-only
          asChild
        >
          code
        </Code>
      );
      const inlineAriaBusyProps: CodeInlineProps = {
        children: 'code',
        // @ts-expect-error aria-busy is component-managed on inline
        'aria-busy': true,
      };

      expect(validInline).toBeTruthy();
      expect(validBlock).toBeTruthy();
      expect(invalidLanguage).toBeTruthy();
      expect(invalidTitle).toBeTruthy();
      expect(invalidShowLineNumbers).toBeTruthy();
      expect(invalidMaxHeight).toBeTruthy();
      expect(invalidAsChild).toBeTruthy();
      expect(inlineAriaBusyProps).toBeTruthy();
    });
  });

  describe('Inline variant', () => {
    it('должен рендерить CodeInlineUi с code элементом', () => {
      render(<Code variant="inline">const x = 10;</Code>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toBeInTheDocument();
      expect(codeEl.tagName).toBe('CODE');
      expect(codeEl).toHaveTextContent('const x = 10;');
    });

    it('должен передавать copyable в CodeInlineUi', () => {
      render(
        <Code variant="inline" copyable>
          const x = 10;
        </Code>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('tabIndex', '0');
      expect(codeEl).toHaveAttribute('role', 'button');
      expect(codeEl).not.toHaveAttribute('aria-label');
      expect(codeEl).toHaveAttribute('aria-describedby');
    });

    it('пробрасывает нативные props <code> в inline', () => {
      render(
        <Code variant="inline" id="inline-native" lang="ts" data-custom="yes">
          const x = 10;
        </Code>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('id', 'inline-native');
      expect(codeEl).toHaveAttribute('lang', 'ts');
      expect(codeEl).toHaveAttribute('data-custom', 'yes');
    });
  });

  describe('Block variant', () => {
    it('должен рендерить CodeBlockUi с header и pre/code', () => {
      render(
        <Code variant="block" title="test.ts" language="TypeScript">
          const x = 10;
        </Code>
      );

      const block = screen.getByTestId('code-block');
      expect(block).toBeInTheDocument();
      expect(block).toHaveAttribute('role', 'region');
      expect(block).toHaveAttribute('aria-label', 'Code block: test.ts');
      expect(screen.getByText('test.ts')).toBeInTheDocument();
      expect(screen.getByText('TypeScript')).toBeInTheDocument();
      expect(block.querySelector('pre')).toBeInTheDocument();
    });

    it('должен показывать copy button при copyable=true', () => {
      render(
        <Code variant="block" copyable>
          const x = 10;
        </Code>
      );

      expect(screen.getByTestId('code-copy-button')).toBeInTheDocument();
    });

    it('не выставляет tabIndex=0 на нескроллируемом блоке/скроллере и не создаёт region без имени', () => {
      render(<Code variant="block">const x = 10;</Code>);

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('tabIndex');
      expect(block).not.toHaveAttribute('role');
      expect(block).not.toHaveAttribute('aria-label');
      const content = block.querySelector(`.${codeBlockStyles.blockContent}`);
      expect(content).toBeInTheDocument();
      expect(content).not.toHaveAttribute('tabIndex');
    });

    it('пробрасывает нативные props <div> в block', () => {
      render(
        <Code variant="block" id="block-native" data-custom="yes">
          const x = 10;
        </Code>
      );

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('id', 'block-native');
      expect(block).toHaveAttribute('data-custom', 'yes');
    });

    it('пробрасывает maxHeight в block-контент и skeleton', () => {
      const { container, rerender } = render(
        <Code variant="block" maxHeight="200px">
          const x = 10;
        </Code>
      );

      const content = container.querySelector(`.${codeBlockStyles.blockContent}`);
      expect(content).toBeInTheDocument();
      expect((content as HTMLElement).style.maxHeight).toBe('200px');

      rerender(
        <Code variant="block" skeleton maxHeight="180px">
          const x = 10;
        </Code>
      );
      const skeletonRoot = screen.getByRole('status');
      expect(skeletonRoot.style.getPropertyValue('--code-skeleton-content-height')).toBe('180px');
    });

    it('пробрасывает props и ref на inline-скелетон через публичный Code', () => {
      const ref = createRef<HTMLElement>();
      render(
        <Code variant="inline" skeleton ref={ref} id="code-skeleton" data-testid="custom-skeleton">
          const x = 10;
        </Code>
      );

      const skeleton = screen.getByTestId('custom-skeleton');
      expect(skeleton).toHaveAttribute('id', 'code-skeleton');
      expect(skeleton).toHaveAttribute('aria-busy', 'true');
      expect(ref.current).toBe(skeleton);
    });

    it('не выставляет aria-busy на корне block-скелетона и сохраняет loading-статус', () => {
      render(
        <Code variant="block" skeleton>
          const x = 10;
        </Code>
      );

      const block = screen.getByTestId('code-block');
      expect(block).not.toHaveAttribute('aria-busy');
      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-busy', 'true');
      expect(status).toHaveAccessibleName('loading');
    });

    it('пробрасывает icons, copyButtonSize и copyTimeout в block copy button', async () => {
      mockWriteText.mockResolvedValue(undefined);
      render(
        <Code
          variant="block"
          copyable
          icons={{ copy: Download, copied: Mail }}
          copyButtonSize="lg"
          copyTimeout={300}
        >
          const x = 10;
        </Code>
      );

      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveAttribute('data-size', 'lg');
      expect(button.querySelector('svg')?.getAttribute('class')).toContain('lucide-download');

      fireEvent.click(button);
      await vi.waitFor(() => {
        expect(button.querySelector('svg')?.getAttribute('class')).toContain('lucide-mail');
      });
      await vi.waitFor(
        () => {
          expect(screen.queryByText('Copied!')).not.toBeInTheDocument();
        },
        { timeout: 1000 }
      );
    });
  });

  describe('Keyboard', () => {
    it('должен вызывать clipboard.writeText при Enter на copyable inline', async () => {
      render(
        <Code variant="inline" copyable>
          npm install test
        </Code>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('npm install test');
      });
    });

    it('должен вызывать clipboard.writeText при Space на copyable inline', async () => {
      render(
        <Code variant="inline" copyable>
          npm install test
        </Code>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: ' ' });

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('npm install test');
      });
    });

    it('НЕ должен вызывать clipboard.writeText при других клавишах на copyable inline', () => {
      render(
        <Code variant="inline" copyable>
          npm install test
        </Code>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Escape' });

      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('НЕ должен вызывать clipboard.writeText при Enter на disabled copyable inline', () => {
      render(
        <Code variant="inline" copyable disabled>
          npm install test
        </Code>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('НЕ должен вызывать clipboard.writeText при Enter на non-copyable inline', () => {
      render(<Code variant="inline">npm install test</Code>);

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('пробрасывает публичный onKeyDown в inline и активирует копирование после него', async () => {
      const onKeyDown = vi.fn();
      render(
        <Code variant="inline" copyable onKeyDown={onKeyDown}>
          npm install test
        </Code>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(onKeyDown).toHaveBeenCalledTimes(1);
      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('npm install test');
      });
    });

    it('не активирует inline-копирование, если публичный onKeyDown вызвал preventDefault', () => {
      const onKeyDown = vi.fn((event: ReactKeyboardEvent<HTMLElement>) => {
        event.preventDefault();
      });
      render(
        <Code variant="inline" copyable onKeyDown={onKeyDown}>
          npm install test
        </Code>
      );

      const codeEl = screen.getByTestId('code-inline');
      fireEvent.keyDown(codeEl, { key: 'Enter' });
      fireEvent.keyDown(codeEl, { key: ' ' });

      expect(onKeyDown).toHaveBeenCalledTimes(2);
      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('пробрасывает onKeyDown в block на root region; кнопка копирования сохраняет нативные Enter/Space и не дублирует копирование', async () => {
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: mockWriteText },
        writable: true,
        configurable: true,
      });
      const onKeyDown = vi.fn();
      render(
        <Code variant="block" copyable onKeyDown={onKeyDown}>
          const x = 10;
        </Code>
      );

      const block = screen.getByTestId('code-block');
      fireEvent.keyDown(block, { key: 'Enter' });
      expect(onKeyDown).toHaveBeenCalledTimes(1);
      expect(mockWriteText).not.toHaveBeenCalled();

      const button = screen.getByTestId('code-copy-button');
      button.focus();
      await user.keyboard('{Enter}');

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledTimes(1);
      });
      expect(onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));
      expect(onKeyDown).toHaveBeenCalledTimes(2);
    });
  });

  describe('Copy flow', () => {
    it('должен вызывать clipboard.writeText при клике на copyable inline', async () => {
      render(
        <Code variant="inline" copyable>
          npm install test
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('npm install test');
      });
    });

    it('вызывает нативный onClick inline и затем копирует', async () => {
      const onClick = vi.fn();
      render(
        <Code variant="inline" copyable onClick={onClick}>
          npm install test
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      expect(onClick).toHaveBeenCalledTimes(1);
      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('npm install test');
      });
    });

    it('не копирует inline, если нативный onClick вызвал preventDefault', () => {
      const onClick = vi.fn((event: ReactMouseEvent<HTMLElement>) => {
        event.preventDefault();
      });
      render(
        <Code variant="inline" copyable onClick={onClick}>
          npm install test
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('должен вызывать onCopyResult(true) при успешном копировании', async () => {
      mockWriteText.mockResolvedValue(undefined);
      const onCopyResult = vi.fn();
      render(
        <Code variant="inline" copyable onCopyResult={onCopyResult}>
          npm install
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      await vi.waitFor(() => {
        expect(onCopyResult).toHaveBeenCalledWith(true);
      });
    });

    it('должен вызывать onCopy при успешном копировании', async () => {
      const handleCopy = vi.fn();
      render(
        <Code variant="inline" copyable onCopy={handleCopy}>
          const x = 10;
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      await vi.waitFor(() => {
        expect(handleCopy).toHaveBeenCalledTimes(1);
      });
    });

    it('должен вызывать clipboard.writeText при клике на copy button в block', async () => {
      const multiLine = (
        <>
          <span>line 1</span>
          {'\n'}
          <span>line 2</span>
        </>
      );
      render(
        <Code variant="block" copyable>
          {multiLine}
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-copy-button'));

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('line 1\nline 2');
      });
    });

    it('объявляет block-копирование status-регионом вне pre/code и не добавляет его в копируемый текст', async () => {
      render(
        <Code variant="block" copyable>
          const x = 10;
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-copy-button'));

      await vi.waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent('Code copied to clipboard');
      });
      const codeEl = screen.getByTestId('code-block').querySelector('code');
      expect(codeEl).toBeInTheDocument();
      expect(codeEl?.contains(screen.getByRole('status'))).toBe(false);
      expect(mockWriteText).toHaveBeenCalledWith('const x = 10;');
    });

    it('при ошибке clipboard inline показывает Failed to copy code, не Copied! и сохраняет onCopyResult(false)', async () => {
      mockWriteText.mockRejectedValueOnce(new Error('Clipboard denied'));
      const onCopyResult = vi.fn();
      render(
        <Code variant="inline" copyable onCopyResult={onCopyResult}>
          npm install test
        </Code>
      );

      const codeEl = screen.getByTestId('code-inline');
      fireEvent.click(codeEl);

      await vi.waitFor(() => {
        expect(onCopyResult).toHaveBeenCalledWith(false);
      });
      const statuses = screen.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      expect(statuses[0]).toHaveTextContent('Failed to copy code');
      expect(codeEl).not.toHaveTextContent('Failed to copy code');
      expect(codeEl).not.toHaveTextContent('Code copied to clipboard');
      expect(codeEl).toHaveClass(resolveCssModuleKey(codeInlineStyles, 'error'));
      expect(codeEl).not.toHaveClass(resolveCssModuleKey(codeInlineStyles, 'copied'));
    });

    it('при ошибке clipboard block показывает Failed to copy code, danger-кнопку и сохраняет onCopyResult(false)', async () => {
      mockWriteText.mockRejectedValueOnce(new Error('Clipboard denied'));
      const onCopyResult = vi.fn();
      render(
        <Code variant="block" copyable onCopyResult={onCopyResult}>
          const x = 10;
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-copy-button'));

      await vi.waitFor(() => {
        expect(onCopyResult).toHaveBeenCalledWith(false);
      });
      const status = screen.getByRole('status');
      expect(status).toHaveTextContent('Failed to copy code');
      expect(status).not.toHaveClass(resolveCssModuleKey(codeBlockStyles, 'srOnly'));
      expect(status).toHaveClass(resolveCssModuleKey(codeBlockStyles, 'statusError'));
      const codeEl = screen.getByTestId('code-block').querySelector('code');
      expect(codeEl).not.toHaveTextContent('Failed to copy code');
      expect(screen.queryByText('Copied!')).not.toBeInTheDocument();
      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveTextContent('Copy');
      expect(button).toHaveAttribute('aria-label', 'Copy code');
      expect(button).toHaveAttribute('data-color-scheme', 'danger');
      expect(button.querySelector('svg')?.getAttribute('class')).toContain('lucide-triangle-alert');
    });

    it('не копирует, если дочерний onKeyDown вызвал preventDefault (asChild)', () => {
      const childOnKeyDown = vi.fn((event: ReactKeyboardEvent) => event.preventDefault());
      render(
        <Code variant="inline" copyable asChild>
          <span onKeyDown={childOnKeyDown}>npm install test</span>
        </Code>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(childOnKeyDown).toHaveBeenCalledTimes(1);
      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('выставляет busy во время pending writeText для inline и block и сбрасывает после settle', async () => {
      let resolveInline!: () => void;
      mockWriteText.mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveInline = resolve;
        })
      );
      const inlineRender = render(
        <Code variant="inline" copyable>
          npm install test
        </Code>
      );
      fireEvent.click(screen.getByTestId('code-inline'));
      const inlineEl = screen.getByTestId('code-inline');
      expect(inlineEl).toHaveAttribute('aria-busy', 'true');

      await act(async () => {
        resolveInline();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(inlineEl).not.toHaveAttribute('aria-busy');
      expect(screen.getByRole('status')).toHaveTextContent('Code copied to clipboard');
      inlineRender.unmount();

      let resolveBlock!: () => void;
      mockWriteText.mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveBlock = resolve;
        })
      );
      render(
        <Code variant="block" copyable>
          const x = 10;
        </Code>
      );
      fireEvent.click(screen.getByTestId('code-copy-button'));
      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toHaveAttribute('data-state', 'loading');
      expect(screen.getByTestId('code-block')).not.toHaveAttribute('aria-busy');

      await act(async () => {
        resolveBlock();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(button).not.toHaveAttribute('aria-busy');
      expect(button).toHaveAttribute('data-state', 'idle');
    });

    it('копирует один раз при Enter на кнопке копирования block', async () => {
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: mockWriteText },
        writable: true,
        configurable: true,
      });
      render(
        <Code variant="block" copyable>
          const x = 10;
        </Code>
      );

      const button = screen.getByTestId('code-copy-button');
      button.focus();
      await user.keyboard('{Enter}');

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledTimes(1);
      });
      expect(mockWriteText).toHaveBeenCalledWith('const x = 10;');
    });
  });

  describe('Извлечение текста для копирования (из DOM)', () => {
    it('копирует текст из отрендеренного DOM для copyable inline', async () => {
      render(
        <Code variant="inline" copyable>
          <span>const</span> x = 10;
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('const x = 10;');
      });
    });

    it('безопасно рендерит и копирует компонентный child с hooks', async () => {
      const HookfulChild = () => {
        const [value] = useState(0);
        return <span>hookful {value}</span>;
      };

      render(
        <Code variant="inline" copyable>
          <HookfulChild />
        </Code>
      );

      expect(screen.getByTestId('code-inline')).toHaveTextContent('hookful 0');
      fireEvent.click(screen.getByTestId('code-inline'));

      await vi.waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith('hookful 0');
      });
    });

    it('не рендерит интерактивные copy-элементы в skeleton-режиме', () => {
      const { unmount } = render(
        <Code variant="block" skeleton copyable>
          const x = 10;
        </Code>
      );
      expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
      unmount();

      render(
        <Code variant="inline" skeleton copyable>
          const x = 10;
        </Code>
      );
      expect(screen.queryByTestId('code-inline')).not.toBeInTheDocument();
      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('не копирует при copyable=false', () => {
      render(<Code variant="inline">const x = 10;</Code>);

      fireEvent.click(screen.getByTestId('code-inline'));

      expect(mockWriteText).not.toHaveBeenCalled();
    });

    it('не копирует при disabled', () => {
      render(
        <Code variant="inline" copyable disabled>
          const x = 10;
        </Code>
      );

      fireEvent.click(screen.getByTestId('code-inline'));

      expect(mockWriteText).not.toHaveBeenCalled();
    });
  });
});
