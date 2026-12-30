import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Code, CODE_LANGUAGES } from '@/shared/ui/Code';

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
  });

  describe('Block variant', () => {
    it('должен рендерить CodeBlockUi с header и pre/code', () => {
      render(
        <Code variant="block" title="test.ts" language="TypeScript">
          const x = 10;
        </Code>
      );

      expect(screen.getByTestId('code-block')).toBeInTheDocument();
      expect(screen.getByText('test.ts')).toBeInTheDocument();
      expect(screen.getByText('TypeScript')).toBeInTheDocument();
      expect(screen.getByTestId('code-block').querySelector('pre')).toBeInTheDocument();
    });

    it('должен показывать copy button при copyable=true', () => {
      render(
        <Code variant="block" copyable>
          const x = 10;
        </Code>
      );

      expect(screen.getByTestId('code-copy-button')).toBeInTheDocument();
    });

    it('должен иметь tabIndex=0 и role="region" на блоке', () => {
      render(<Code variant="block">const x = 10;</Code>);

      const block = screen.getByTestId('code-block');
      expect(block).toHaveAttribute('tabIndex', '0');
      expect(block).toHaveAttribute('role', 'region');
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
      expect(codeEl.className).toMatch(/error/);
      expect(codeEl.className).not.toMatch(/copied/);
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
      const codeEl = screen.getByTestId('code-block').querySelector('code');
      expect(codeEl).not.toHaveTextContent('Failed to copy code');
      expect(screen.queryByText('Copied!')).not.toBeInTheDocument();
      const button = screen.getByTestId('code-copy-button');
      expect(button).toHaveTextContent('Copy');
      expect(button).toHaveAttribute('aria-label', 'Copy code');
      expect(button.className).toMatch(/color-scheme-danger/);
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
