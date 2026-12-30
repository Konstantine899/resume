import { fireEvent, render, screen } from '@testing-library/react';
import { cloneElement, createRef, forwardRef, Fragment } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CodeInlineUi } from './CodeInlineUi';
import styles from './CodeInlineUi.module.scss';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string) =>
      ({
        copy: 'Copy',
        copied: 'Copied!',
        copyCode: 'Copy code',
        clickToCopy: 'Click to copy code',
        codeCopied: 'Code copied to clipboard',
        codeCopyFailed: 'Failed to copy code',
      })[key] ?? key,
  }),
}));

describe('CodeInlineUi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('должен рендерить code элемент с children', () => {
      render(<CodeInlineUi>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toBeInTheDocument();
      expect(codeEl.tagName).toBe('CODE');
      expect(codeEl).toHaveTextContent('const x = 10;');
    });
  });

  describe('Sizes', () => {
    const sizes = ['sm', 'md', 'lg'] as const;

    sizes.forEach((size) => {
      it(`должен применять класс для size="${size}"`, () => {
        const { container } = render(<CodeInlineUi size={size}>const x = 10;</CodeInlineUi>);

        const codeEl = container.querySelector('code');
        const sizeClass = resolveCssModuleKey(styles, size);
        expect(sizeClass).not.toBe('');
        expect(codeEl).toHaveClass(sizeClass);
      });
    });

    it('должен использовать size="md" по умолчанию', () => {
      const { container } = render(<CodeInlineUi>const x = 10;</CodeInlineUi>);

      const codeEl = container.querySelector('code');
      const mdClass = resolveCssModuleKey(styles, 'md');
      expect(mdClass).not.toBe('');
      expect(codeEl).toHaveClass(mdClass);
    });
  });

  describe('Copyable UI', () => {
    it('должен иметь класс .copyable при copyable=true', () => {
      const { container } = render(<CodeInlineUi copyable>const x = 10;</CodeInlineUi>);

      const codeEl = container.querySelector('code');
      const copyableClass = resolveCssModuleKey(styles, 'copyable');
      expect(copyableClass).not.toBe('');
      expect(codeEl).toHaveClass(copyableClass);
    });

    it('должен иметь класс .copied при isCopied=true', () => {
      const { container } = render(
        <CodeInlineUi copyable isCopied>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      const copiedClass = resolveCssModuleKey(styles, 'copied');
      expect(copiedClass).not.toBe('');
      expect(codeEl).toHaveClass(copiedClass);
    });

    it('должен иметь класс .error при isError=true и не isCopied', () => {
      const { container } = render(
        <CodeInlineUi copyable isError>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      const errorClass = resolveCssModuleKey(styles, 'error');
      expect(errorClass).not.toBe('');
      expect(codeEl).toHaveClass(errorClass);
      expect(codeEl).not.toHaveClass(resolveCssModuleKey(styles, 'copied'));
    });

    it('не применяет .error при isError=true и isCopied=true (copied имеет приоритет)', () => {
      const { container } = render(
        <CodeInlineUi copyable isCopied isError>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      expect(codeEl).toHaveClass(resolveCssModuleKey(styles, 'copied'));
      expect(codeEl).not.toHaveClass(resolveCssModuleKey(styles, 'error'));
    });

    it('НЕ должен иметь класс .copyable при disabled=true', () => {
      const { container } = render(
        <CodeInlineUi copyable disabled>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      const copyableClass = resolveCssModuleKey(styles, 'copyable');
      expect(copyableClass).not.toBe('');
      expect(codeEl).not.toHaveClass(copyableClass);
    });

    it('должен вызывать onCopy при клике', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable onCopy={handleCopy}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.click(screen.getByTestId('code-inline'));
      expect(handleCopy).toHaveBeenCalledTimes(1);
    });

    it('НЕ должен вызывать onCopy при disabled=true', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable disabled onCopy={handleCopy}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.click(screen.getByTestId('code-inline'));
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('НЕ должен вызывать onCopy при copyable=false', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable={false} onCopy={handleCopy}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.click(screen.getByTestId('code-inline'));
      expect(handleCopy).not.toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('должен иметь tabIndex=0 при copyable=true', () => {
      render(<CodeInlineUi copyable>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('tabIndex', '0');
    });

    it('должен иметь role="button" при copyable=true', () => {
      render(<CodeInlineUi copyable>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('role', 'button');
    });

    it('сохраняет текст кода как accessible name и добавляет aria-describedby вместо aria-label', () => {
      render(<CodeInlineUi copyable>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).not.toHaveAttribute('aria-label');
      expect(codeEl).toHaveAccessibleName('const x = 10;');
      const describedBy = codeEl.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      const description = document.getElementById(describedBy ?? '');
      expect(description).toHaveTextContent('Click to copy code');
      expect(description).toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
    });

    it('объявляет копирование единственным role=status вне копируемого элемента', () => {
      const { container } = render(
        <CodeInlineUi copyable isCopied>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      const statuses = screen.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      const status = statuses[0];
      expect(status).toHaveTextContent('Code copied to clipboard');
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      expect(status ? codeEl.contains(status) : true).toBe(false);
      expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
    });

    it('объявляет ошибку копирования единственным видимым status-регионом вне копируемого текста', () => {
      const { container } = render(
        <CodeInlineUi copyable isError>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      const statuses = screen.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      const status = statuses[0];
      expect(status).toHaveTextContent('Failed to copy code');
      expect(status).not.toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'statusError'));
      expect(status ? codeEl.contains(status) : true).toBe(false);
      expect(codeEl).not.toHaveTextContent('Failed to copy code');
      expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
    });

    it('при isCopied и isError сохраняет success-статус sr-only и текст codeCopied', () => {
      render(
        <CodeInlineUi copyable isCopied isError>
          const x = 10;
        </CodeInlineUi>
      );

      const status = screen.getByRole('status');
      expect(status).toHaveTextContent('Code copied to clipboard');
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      expect(status).not.toHaveClass(resolveCssModuleKey(styles, 'statusError'));
      expect(screen.queryByText('Failed to copy code')).not.toBeInTheDocument();
    });

    it('должен использовать переданный ariaLabel', () => {
      render(
        <CodeInlineUi copyable ariaLabel="Copy this command">
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('aria-label', 'Copy this command');
    });

    it('НЕ должен иметь tabIndex при copyable=false', () => {
      render(<CodeInlineUi copyable={false}>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).not.toHaveAttribute('tabIndex');
    });

    it('НЕ должен иметь role="button" при copyable=false', () => {
      render(<CodeInlineUi copyable={false}>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).not.toHaveAttribute('role');
    });

    it('НЕ должен иметь role, tabIndex и aria-label при copyable=true и disabled=true', () => {
      render(
        <CodeInlineUi copyable disabled>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).not.toHaveAttribute('role');
      expect(codeEl).not.toHaveAttribute('tabIndex');
      expect(codeEl).not.toHaveAttribute('aria-label');
      expect(codeEl).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('сохраняет явный ariaLabel при copyable=true и disabled=true', () => {
      render(
        <CodeInlineUi copyable disabled ariaLabel="Explicit label">
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('aria-label', 'Explicit label');
      expect(codeEl).not.toHaveAttribute('role');
      expect(codeEl).not.toHaveAttribute('tabIndex');
    });

    it('сохраняет явный ariaLabel при copyable=false', () => {
      render(
        <CodeInlineUi copyable={false} ariaLabel="Explicit label">
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('aria-label', 'Explicit label');
      expect(codeEl).not.toHaveAttribute('role');
      expect(codeEl).not.toHaveAttribute('tabIndex');
    });
  });

  describe('Keyboard', () => {
    it('должен вызывать onKeyDown при нажатии Enter', () => {
      const handleKeyDown = vi.fn();
      render(
        <CodeInlineUi copyable onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));
    });

    it('должен вызывать onKeyDown при нажатии Space', () => {
      const handleKeyDown = vi.fn();
      render(
        <CodeInlineUi copyable onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: ' ' });
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: ' ' }));
    });

    it('должен пробрасывать onKeyDown при copyable=false', () => {
      const handleKeyDown = vi.fn();
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable={false} onCopy={handleCopy} onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('должен пробрасывать onKeyDown при disabled=true', () => {
      const handleKeyDown = vi.fn();
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable disabled onCopy={handleCopy} onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('должен пробрасывать onKeyDown для не-активирующих клавиш', () => {
      const handleKeyDown = vi.fn();
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Escape' });
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Escape' }));
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('должен вызывать onCopy при Enter и Space, когда copyable=true', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi copyable onCopy={handleCopy}>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      fireEvent.keyDown(codeEl, { key: 'Enter' });
      fireEvent.keyDown(codeEl, { key: ' ' });

      expect(handleCopy).toHaveBeenCalledTimes(2);
    });

    it('НЕ должен вызывать onCopy при Enter, когда copyable=false или disabled', () => {
      const handleCopy = vi.fn();
      const { rerender } = render(
        <CodeInlineUi copyable={false} onCopy={handleCopy}>
          const x = 10;
        </CodeInlineUi>
      );
      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      rerender(
        <CodeInlineUi copyable disabled onCopy={handleCopy}>
          const x = 10;
        </CodeInlineUi>
      );
      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('НЕ должен вызывать onCopy при Enter и Space, если внешний onKeyDown вызвал preventDefault', () => {
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn((event: ReactKeyboardEvent) => event.preventDefault());
      render(
        <CodeInlineUi copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      fireEvent.keyDown(codeEl, { key: 'Enter' });
      fireEvent.keyDown(codeEl, { key: ' ' });

      expect(handleKeyDown).toHaveBeenCalledTimes(2);
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('должен применять кастомный className', () => {
      const { container } = render(
        <CodeInlineUi className="custom-class">const x = 10;</CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      expect(codeEl).toHaveClass('custom-class');
    });
  });

  describe('Skeleton', () => {
    it('должен рендерить Skeleton при skeleton={true}', () => {
      const { container } = render(<CodeInlineUi skeleton>const x = 10;</CodeInlineUi>);

      const skeleton = container.querySelector('[data-skeleton="true"]');
      expect(skeleton).toBeInTheDocument();
    });

    it('должен иметь aria-busy="true" при skeleton={true}', () => {
      render(<CodeInlineUi skeleton>const x = 10;</CodeInlineUi>);

      const skeleton = screen.getByRole('status');
      expect(skeleton).toHaveAttribute('aria-busy', 'true');
    });
  });

  describe('asChild', () => {
    it('должен рендерить предоставленный дочерний элемент вместо <code>', () => {
      render(
        <CodeInlineUi asChild>
          <span>const x = 10;</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el.tagName).toBe('SPAN');
      expect(el).toHaveTextContent('const x = 10;');
    });

    it('должен мержить code-классы и кастомный className в дочерний элемент', () => {
      const { container } = render(
        <CodeInlineUi asChild className="custom-class">
          <span>code</span>
        </CodeInlineUi>
      );

      const el = container.querySelector('span');
      expect(el).toHaveClass(resolveCssModuleKey(styles, 'code'));
      expect(el).toHaveClass('custom-class');
    });

    it('должен вызывать onCopy при клике на дочерний элемент (copyable)', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy}>
          <span>code</span>
        </CodeInlineUi>
      );

      fireEvent.click(screen.getByTestId('code-inline'));
      expect(handleCopy).toHaveBeenCalledTimes(1);
    });

    it('должен иметь role="button" и tabIndex при copyable', () => {
      render(
        <CodeInlineUi asChild copyable>
          <span>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('role', 'button');
      expect(el).toHaveAttribute('tabIndex', '0');
    });

    it('не навязывает aria-label, а добавляет описание и status копируемому неинтерактивному дочернему элементу', () => {
      const { container } = render(
        <CodeInlineUi asChild copyable isCopied>
          <span>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('aria-label');
      const describedBy = el.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy ?? '')).toHaveTextContent('Click to copy code');
      const status = screen.getByRole('status');
      expect(status).toHaveTextContent('Code copied to clipboard');
      expect(el.contains(status)).toBe(false);
      expect(container.contains(status)).toBe(true);
    });

    it('объединяет существующий aria-describedby дочернего элемента с описанием копирования', () => {
      render(
        <CodeInlineUi asChild copyable>
          <span aria-describedby="child-hint">code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/);
      expect(ids).toContain('child-hint');
      expect(ids).toHaveLength(2);
      const generatedId = ids.find((id) => id !== 'child-hint');
      expect(generatedId).toBeTruthy();
      expect(document.getElementById(generatedId ?? '')).toHaveTextContent('Click to copy code');
    });

    it('не добавляет copy-UI и не копирует интерактивный дочерний <a>, сохраняя его поведение', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy}>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('href', '#docs');
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      fireEvent.click(el);
      fireEvent.keyDown(el, { key: 'Enter' });
      fireEvent.keyDown(el, { key: ' ' });
      expect(handleCopy).not.toHaveBeenCalled();
    });

    const interactiveHintChildren: Array<[string, ReactElement]> = [
      ['a[href]', <a href="#docs">docs</a>],
      ['button', <button type="button">code</button>],
      ['contentEditable', <div contentEditable>code</div>],
      ['audio[controls]', <audio controls />],
    ];

    it.each(interactiveHintChildren)(
      'не копирует и не добавляет clickToCopy-подсказку интерактивному <%s>',
      (_name, child) => {
        const handleCopy = vi.fn();
        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy}>
            {child}
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el).not.toHaveAttribute('role');
        expect(el).not.toHaveAttribute('tabIndex');
        expect(el).not.toHaveAttribute('aria-describedby');
        expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(el);
        fireEvent.keyDown(el, { key: 'Enter' });
        expect(handleCopy).not.toHaveBeenCalled();
      }
    );

    it('сохраняет aria-describedby интерактивного дочернего элемента без clickToCopy-подсказки', () => {
      render(
        <CodeInlineUi asChild copyable>
          <button type="button" aria-describedby="child-hint">
            code
          </button>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      expect(el).toHaveAttribute('aria-describedby', 'child-hint');
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
    });

    it('не добавляет clickToCopy-подсказку и aria-describedby при disabled или copyable=false', () => {
      const { rerender } = render(
        <CodeInlineUi asChild copyable disabled>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );
      let el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();

      rerender(
        <CodeInlineUi asChild copyable={false}>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );
      el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
    });

    it('не применяет copy-state классы и не показывает status интерактивному asChild', () => {
      const { container, rerender } = render(
        <CodeInlineUi asChild copyable isError>
          <button type="button">code</button>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'code'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'md'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'error'));
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
      expect(screen.queryByText('Failed to copy code')).not.toBeInTheDocument();

      rerender(
        <CodeInlineUi asChild copyable isCopied isError>
          <button type="button">code</button>
        </CodeInlineUi>
      );
      const rerendered = screen.getByTestId('code-inline');
      expect(rerendered).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
      expect(rerendered).not.toHaveClass(resolveCssModuleKey(styles, 'copied'));
      expect(rerendered).not.toHaveClass(resolveCssModuleKey(styles, 'error'));
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(container).not.toHaveTextContent('Click to copy code');
    });

    it('для интерактивного asChild мержит только consumer и child className без Code-классов', () => {
      render(
        <CodeInlineUi asChild copyable className="wrapper-class">
          <button type="button" className="child-class">
            code
          </button>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveClass('wrapper-class');
      expect(el).toHaveClass('child-class');
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'code'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'md'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copied'));
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'error'));
      const classList = el.className.split(/\s+/);
      expect(classList.indexOf('wrapper-class')).toBeLessThan(classList.indexOf('child-class'));
    });

    it('не копирует по клику и keyboard-активации дочерний <a>, но пробрасывает onKeyDown', () => {
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el.tagName).toBe('A');
      expect(el).toHaveAttribute('href', '#docs');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      fireEvent.click(el);
      fireEvent.keyDown(el, { key: 'Enter' });
      fireEvent.keyDown(el, { key: ' ' });
      expect(handleKeyDown).toHaveBeenCalledTimes(2);
      expect(handleCopy).not.toHaveBeenCalled();
    });

    const interactiveChildren: Array<[string, ReactElement]> = [
      ['button', <button type="button">code</button>],
      ['input', <input defaultValue="code" />],
      [
        'select',
        <select defaultValue="a">
          <option value="a">a</option>
        </select>,
      ],
      ['summary', <summary>code</summary>],
      ['textarea', <textarea defaultValue="code" />],
    ];

    it.each(interactiveChildren)(
      'не копирует и не навязывает copy-UI интерактивному <%s>, сохраняя обработчики',
      (tag, child) => {
        const handleCopy = vi.fn();
        const handleKeyDown = vi.fn();
        const childClick = vi.fn();
        const childKeyDown = vi.fn();
        const interactiveChild = child as ReactElement<{
          onClick?: (event: React.MouseEvent) => void;
          onKeyDown?: (event: ReactKeyboardEvent) => void;
        }>;
        const childWithHandlers = cloneElement(interactiveChild, {
          onClick: childClick,
          onKeyDown: childKeyDown,
        });

        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
            {childWithHandlers}
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el.tagName).toBe(tag.toUpperCase());
        expect(el).not.toHaveAttribute('role');
        expect(el).not.toHaveAttribute('tabIndex');
        expect(el).not.toHaveAttribute('aria-describedby');
        expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'code'));
        expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'md'));
        expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
        expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();

        fireEvent.click(el);
        expect(childClick).toHaveBeenCalledTimes(1);
        expect(handleCopy).not.toHaveBeenCalled();

        fireEvent.keyDown(el, { key: 'Enter' });
        fireEvent.keyDown(el, { key: ' ' });
        expect(childKeyDown).toHaveBeenCalledTimes(2);
        expect(handleKeyDown).toHaveBeenCalledTimes(2);
        expect(handleCopy).not.toHaveBeenCalled();
      }
    );

    it.each([
      ['audio', <audio controls />],
      ['video', <video controls />],
    ] as Array<[string, ReactElement]>)(
      'считает <%s controls> интерактивным и не включает копирование',
      (tag, child) => {
        const handleCopy = vi.fn();
        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy}>
            {child}
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el.tagName).toBe(tag.toUpperCase());
        expect(el).not.toHaveAttribute('role');
        expect(el).not.toHaveAttribute('tabIndex');
        expect(el).not.toHaveAttribute('aria-describedby');
        expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(el);
        fireEvent.keyDown(el, { key: 'Enter' });
        expect(handleCopy).not.toHaveBeenCalled();
      }
    );

    it('считает contentEditable дочерний элемент интерактивным и не копирует его', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy}>
          <div contentEditable>code</div>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      fireEvent.click(el);
      fireEvent.keyDown(el, { key: 'Enter' });
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('обрабатывает <a> без href как неинтерактивный, сохраняя обработчики', () => {
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn();
      const childClick = vi.fn();
      const childKeyDown = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <a onClick={childClick} onKeyDown={childKeyDown}>
            docs
          </a>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el.tagName).toBe('A');
      expect(el).toHaveAttribute('role', 'button');
      expect(el).toHaveAttribute('tabIndex', '0');

      fireEvent.click(el);
      expect(childClick).toHaveBeenCalledTimes(1);
      expect(handleCopy).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(el, { key: 'Enter' });
      expect(childKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
    });

    it('не вызывает onKeyDown и onCopy родителя, если дочерний onKeyDown вызвал preventDefault', () => {
      const handleKeyDown = vi.fn();
      const handleCopy = vi.fn();
      const childKeyDown = vi.fn((event: ReactKeyboardEvent) => event.preventDefault());
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <span onKeyDown={childKeyDown}>code</span>
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(childKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).not.toHaveBeenCalled();
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('не вызывает onCopy, если внешний onKeyDown вызвал preventDefault на Enter и Space (asChild)', () => {
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn((event: ReactKeyboardEvent) => event.preventDefault());
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <span>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      fireEvent.keyDown(el, { key: 'Enter' });
      fireEvent.keyDown(el, { key: ' ' });

      expect(handleKeyDown).toHaveBeenCalledTimes(2);
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('вызывает onCopy при Enter на неинтерактивном дочернем элементе', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy}>
          <span>code</span>
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(handleCopy).toHaveBeenCalledTimes(1);
    });

    it('вызывает child onKeyDown → внешний onKeyDown → активацию копирования', () => {
      const order: string[] = [];
      const handleCopy = vi.fn(() => order.push('copy'));
      const handleKeyDown = vi.fn(() => order.push('external'));
      const childKeyDown = vi.fn(() => order.push('child'));
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <span onKeyDown={childKeyDown}>code</span>
        </CodeInlineUi>
      );

      fireEvent.keyDown(screen.getByTestId('code-inline'), { key: 'Enter' });

      expect(order).toEqual(['child', 'external', 'copy']);
    });

    it('сохраняет role, tabIndex и обработчики дочернего элемента', () => {
      const childClick = vi.fn();
      const childKeyDown = vi.fn();
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn();
      render(
        <CodeInlineUi
          asChild
          copyable
          ariaLabel="Override label"
          onCopy={handleCopy}
          onKeyDown={handleKeyDown}
        >
          <span
            role="link"
            tabIndex={2}
            aria-label="Child label"
            onClick={childClick}
            onKeyDown={childKeyDown}
          >
            code
          </span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('role', 'link');
      expect(el).toHaveAttribute('tabIndex', '2');
      expect(el).toHaveAttribute('aria-label', 'Override label');
      fireEvent.click(el);
      expect(childClick).toHaveBeenCalledTimes(1);
      expect(handleCopy).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(el, { key: 'Enter' });
      expect(childKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
    });

    it('сохраняет aria-label дочернего элемента, если ariaLabel не передан', () => {
      render(
        <CodeInlineUi asChild copyable>
          <span aria-label="Child label">code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('aria-label', 'Child label');
    });

    it('сохраняет явный ariaLabel при disabled', () => {
      render(
        <CodeInlineUi asChild copyable disabled ariaLabel="Explicit label">
          <span>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('aria-label', 'Explicit label');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
    });

    it('сохраняет явный ariaLabel при copyable=false', () => {
      render(
        <CodeInlineUi asChild copyable={false} ariaLabel="Explicit label">
          <span aria-label="Child label">code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('aria-label', 'Explicit label');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
    });

    it('объединяет нативный aria-describedby с описанием копирования', () => {
      render(
        <CodeInlineUi copyable aria-describedby="native-hint">
          code
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/);
      expect(ids).toContain('native-hint');
      expect(ids).toHaveLength(2);
      const generatedId = ids.find((id) => id !== 'native-hint');
      expect(document.getElementById(generatedId ?? '')).toHaveTextContent('Click to copy code');
    });

    it('не копирует, если дочерний onClick вызвал preventDefault', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy}>
          <span onClick={(event) => event.preventDefault()}>code</span>
        </CodeInlineUi>
      );

      fireEvent.click(screen.getByTestId('code-inline'));
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('при copyable=true и disabled=true не добавляет role, tabIndex и aria-label', () => {
      const handleCopy = vi.fn();
      const childClick = vi.fn();
      render(
        <CodeInlineUi asChild copyable disabled onCopy={handleCopy}>
          <span onClick={childClick}>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
      fireEvent.click(el);
      expect(childClick).toHaveBeenCalledTimes(1);
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it('сохраняет обработчики дочернего элемента при copyable=false', () => {
      const childClick = vi.fn();
      const childKeyDown = vi.fn();
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn();
      render(
        <CodeInlineUi asChild copyable={false} onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <span onClick={childClick} onKeyDown={childKeyDown}>
            code
          </span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      fireEvent.click(el);
      fireEvent.keyDown(el, { key: 'Enter' });
      expect(childClick).toHaveBeenCalledTimes(1);
      expect(childKeyDown).toHaveBeenCalledTimes(1);
      expect(handleCopy).not.toHaveBeenCalled();
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('tabIndex');
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Click to copy code')).not.toBeInTheDocument();
    });

    it('сохраняет data-testid и data-* дочернего элемента (child wins) и мержит className детерминированно', () => {
      render(
        <CodeInlineUi asChild className="wrapper-class">
          <span data-testid="custom-inline" data-size="lg" data-extra="1" className="child-class">
            code
          </span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('custom-inline');
      expect(el).toHaveAttribute('data-size', 'lg');
      expect(el).toHaveAttribute('data-variant', 'inline');
      expect(el).toHaveAttribute('data-extra', '1');
      expect(el).toHaveClass(resolveCssModuleKey(styles, 'code'));
      expect(el).toHaveClass('wrapper-class');
      expect(el).toHaveClass('child-class');
      const classList = el.className.split(/\s+/);
      expect(classList.indexOf('wrapper-class')).toBeLessThan(classList.indexOf('child-class'));
    });

    it('пробрасывает props и ref кастомному компоненту в asChild', () => {
      const CustomSpan = forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
        (props, forwardedRef) => <span {...props} ref={forwardedRef} />
      );
      const outerRef = createRef<HTMLElement>();
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} ref={outerRef}>
          <CustomSpan data-testid="custom-span" className="custom-child">
            custom code
          </CustomSpan>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('custom-span');
      expect(el.tagName).toBe('SPAN');
      expect(el).toHaveAttribute('role', 'button');
      expect(el).toHaveAttribute('tabIndex', '0');
      expect(el).toHaveClass('custom-child');
      expect(el).toHaveAttribute('aria-describedby');
      expect(outerRef.current).toBe(el);

      fireEvent.click(el);
      expect(handleCopy).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(el, { key: 'Enter' });
      expect(handleCopy).toHaveBeenCalledTimes(2);
    });

    it('должен возвращать null при asChild без валидного дочернего элемента', () => {
      const { container } = render(<CodeInlineUi asChild>{'plain text'}</CodeInlineUi>);
      expect(container).toBeEmptyDOMElement();
    });

    it('не пишет console.warn для валидного asChild-child', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        render(
          <CodeInlineUi asChild>
            <span>const x = 10;</span>
          </CodeInlineUi>
        );
        expect(screen.getByTestId('code-inline')).toHaveTextContent('const x = 10;');
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('возвращает null и предупреждает в development при asChild с React.Fragment', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { container } = render(
          <CodeInlineUi asChild>
            <Fragment>
              <span>const x = 10;</span>
            </Fragment>
          </CodeInlineUi>
        );
        expect(container).toBeEmptyDOMElement();
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('a Fragment child'));
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('в development пишет console.warn о невалидном asChild-child', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const empty = render(<CodeInlineUi asChild>{[]}</CodeInlineUi>);
        expect(empty.container).toBeEmptyDOMElement();

        const multiple = render(
          <CodeInlineUi asChild>
            <span>a</span>
            <span>b</span>
          </CodeInlineUi>
        );
        expect(multiple.container).toBeEmptyDOMElement();

        const text = render(<CodeInlineUi asChild>{'plain text'}</CodeInlineUi>);
        expect(text.container).toBeEmptyDOMElement();

        expect(warnSpy).toHaveBeenCalledTimes(3);
        expect(warnSpy).toHaveBeenNthCalledWith(1, expect.stringContaining('no children'));
        expect(warnSpy).toHaveBeenNthCalledWith(2, expect.stringContaining('multiple children'));
        expect(warnSpy).toHaveBeenNthCalledWith(3, expect.stringContaining('a non-element child'));
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('в production не пишет console.warn о невалидном asChild-child', () => {
      vi.stubEnv('NODE_ENV', 'production');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { container } = render(<CodeInlineUi asChild>{'plain text'}</CodeInlineUi>);
        expect(container).toBeEmptyDOMElement();
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('пробрасывает нативные rest-props в asChild, сохраняя props дочернего элемента', () => {
      render(
        <CodeInlineUi asChild id="parent-id" data-parent="yes">
          <span id="child-id" data-child="yes">
            code
          </span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('id', 'child-id');
      expect(el).toHaveAttribute('data-parent', 'yes');
      expect(el).toHaveAttribute('data-child', 'yes');
    });

    it('мержит ref дочернего элемента и внешний ref без предупреждений React 19 о element.ref', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const childRef = createRef<HTMLSpanElement>();
      const outerRef = createRef<HTMLElement>();

      render(
        <CodeInlineUi asChild ref={outerRef}>
          <span ref={childRef}>const x = 10;</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(childRef.current).toBe(el);
      expect(outerRef.current).toBe(el);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    });
  });
});
