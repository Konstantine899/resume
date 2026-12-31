import { fireEvent, render, screen } from '@testing-library/react';
import { cloneElement, createRef, forwardRef, Fragment } from 'react';
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react';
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
        clickToCopy: 'Copy code',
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

    it('должен применять кастомный className', () => {
      const { container } = render(
        <CodeInlineUi className="custom-class">const x = 10;</CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      expect(codeEl).toHaveClass('custom-class');
    });

    it('consumer data-testid переопределяет дефолтный code-inline', () => {
      render(<CodeInlineUi data-testid="custom-inline">const x = 10;</CodeInlineUi>);

      expect(screen.getByTestId('custom-inline')).toBeInTheDocument();
      expect(screen.queryByTestId('code-inline')).not.toBeInTheDocument();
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
      expect(description).toHaveTextContent('Copy code');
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
      expect(status).toBeDefined();
      if (!status) throw new Error('Expected status element');
      expect(status).toHaveTextContent('Code copied to clipboard');
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'statusSuccess'));
      expect(status).not.toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      const icon = status.querySelector('svg');
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute('aria-hidden', 'true');
      const srOnlyText = Array.from(status.querySelectorAll('span')).find((element) =>
        element.classList.contains(resolveCssModuleKey(styles, 'srOnly'))
      );
      expect(srOnlyText).toHaveTextContent('Code copied to clipboard');
      expect(srOnlyText).not.toBe(status);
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

    it('при isCopied и isError сохраняет success-статус с иконкой и sr-only текстом codeCopied', () => {
      render(
        <CodeInlineUi copyable isCopied isError>
          const x = 10;
        </CodeInlineUi>
      );

      const status = screen.getByRole('status');
      expect(status).toHaveTextContent('Code copied to clipboard');
      expect(status).toHaveClass(resolveCssModuleKey(styles, 'statusSuccess'));
      expect(status).not.toHaveClass(resolveCssModuleKey(styles, 'statusError'));
      expect(status).not.toHaveClass(resolveCssModuleKey(styles, 'srOnly'));
      expect(status.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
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

    it('обрезает пробелы ariaLabel у нативного code', () => {
      render(<CodeInlineUi ariaLabel="  Explicit  ">const x = 10;</CodeInlineUi>);

      expect(screen.getByTestId('code-inline')).toHaveAttribute('aria-label', 'Explicit');
    });

    it('игнорирует пробельный ariaLabel у нативного code', () => {
      render(<CodeInlineUi ariaLabel="   ">const x = 10;</CodeInlineUi>);

      expect(screen.getByTestId('code-inline')).not.toHaveAttribute('aria-label');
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

    it('не вызывает onCopy при repeat=true для Enter и Space, но пробрасывает onKeyDown и отменяет default', () => {
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn();
      render(
        <CodeInlineUi copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      const enterResult = fireEvent.keyDown(codeEl, { key: 'Enter', repeat: true });
      const spaceResult = fireEvent.keyDown(codeEl, { key: ' ', repeat: true });

      expect(handleKeyDown).toHaveBeenCalledTimes(2);
      expect(handleCopy).not.toHaveBeenCalled();
      expect(enterResult).toBe(false);
      expect(spaceResult).toBe(false);

      fireEvent.keyDown(codeEl, { key: 'Enter' });
      expect(handleCopy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Interactive descendants (non-asChild)', () => {
    it.each([
      ['a[href]', <a href="#docs">docs</a>],
      ['button', <button type="button">code</button>],
      ['role=button div', <span role="button">code</span>],
      ['tabIndex=-1 span', <span tabIndex={-1}>code</span>],
      [
        'nested link',
        <span>
          prefix <a href="#docs">docs</a>
        </span>,
      ],
    ] as Array<[string, ReactElement]>)(
      'рендерит безопасный <code> без copy-контракта при вложенном интерактиве (%s)',
      (_name, child) => {
        const handleCopy = vi.fn();
        const handleClick = vi.fn();
        const handleKeyDown = vi.fn();
        const { container } = render(
          <CodeInlineUi
            copyable
            onCopy={handleCopy}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
          >
            {child}
          </CodeInlineUi>
        );

        const codeEl = screen.getByTestId('code-inline');
        expect(codeEl.tagName).toBe('CODE');
        expect(codeEl).not.toHaveAttribute('role');
        expect(codeEl).not.toHaveAttribute('tabIndex');
        expect(codeEl).not.toHaveAttribute('aria-describedby');
        expect(codeEl).not.toHaveAttribute('aria-busy');
        expect(codeEl).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(container.querySelectorAll('[role="status"]')).toHaveLength(0);

        fireEvent.click(codeEl);
        expect(handleClick).toHaveBeenCalledTimes(1);
        expect(handleCopy).not.toHaveBeenCalled();

        fireEvent.keyDown(codeEl, { key: 'Enter' });
        fireEvent.keyDown(codeEl, { key: ' ' });
        expect(handleKeyDown).toHaveBeenCalledTimes(2);
        expect(handleCopy).not.toHaveBeenCalled();
      }
    );

    it.each([
      ['-1', '-1'],
      ['2', '2'],
    ] as Array<[string, string]>)(
      'считает строковый tabIndex="%s" интерактивным и не навязывает copy-контракт',
      (_name, tabIndex) => {
        const child = cloneElement(<span>code</span>, {
          tabIndex,
        } as unknown as HTMLAttributes<HTMLSpanElement>);
        render(<CodeInlineUi copyable>{child}</CodeInlineUi>);

        const codeEl = screen.getByTestId('code-inline');
        expect(codeEl).not.toHaveAttribute('role');
        expect(codeEl).not.toHaveAttribute('tabIndex');
        expect(codeEl).not.toHaveAttribute('aria-describedby');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
      }
    );

    it('не считает невалидный строковый tabIndex="abc" интерактивным и сохраняет copy-контракт', () => {
      const handleCopy = vi.fn();
      const child = cloneElement(<span>code</span>, {
        tabIndex: 'abc',
      } as unknown as HTMLAttributes<HTMLSpanElement>);
      render(
        <CodeInlineUi copyable onCopy={handleCopy}>
          {child}
        </CodeInlineUi>
      );

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('role', 'button');
      expect(codeEl).toHaveAttribute('tabIndex', '0');
      expect(codeEl).toHaveAttribute('aria-describedby');
      fireEvent.click(codeEl);
      expect(handleCopy).toHaveBeenCalledTimes(1);
    });

    it('не выставляет aria-busy на inline-корне, если копирование недоступно из-за интерактивного потомка', () => {
      render(
        <CodeInlineUi copyable isCopying>
          <button type="button">code</button>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).not.toHaveAttribute('aria-busy');
    });

    it('выставляет aria-busy на copyable inline-корне во время копирования', () => {
      render(
        <CodeInlineUi copyable isCopying>
          const x = 10;
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).toHaveAttribute('aria-busy', 'true');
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

    it('пробрасывает props, data-testid и ref на inline-скелетон', () => {
      const skeletonRef = createRef<HTMLElement>();
      render(
        <CodeInlineUi skeleton ref={skeletonRef} id="skeleton-id" data-testid="custom-skeleton">
          const x = 10;
        </CodeInlineUi>
      );

      const skeleton = screen.getByTestId('custom-skeleton');
      expect(skeleton).toHaveAttribute('id', 'skeleton-id');
      expect(skeletonRef.current).toBe(skeleton);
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

    it('неинтерактивный asChild сохраняет Code data-size/data-variant и data-testid', () => {
      render(
        <CodeInlineUi asChild size="lg">
          <span>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('data-size', 'lg');
      expect(el).toHaveAttribute('data-variant', 'inline');
    });

    it('интерактивный asChild не получает Code data-size/data-variant, сохраняя data-testid и child/consumer data-*', () => {
      render(
        <CodeInlineUi asChild copyable size="lg" data-consumer="yes">
          <a href="#docs" data-child="1">
            docs
          </a>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('data-size');
      expect(el).not.toHaveAttribute('data-variant');
      expect(el).toHaveAttribute('data-consumer', 'yes');
      expect(el).toHaveAttribute('data-child', '1');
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
      expect(document.getElementById(describedBy ?? '')).toHaveTextContent('Copy code');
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
      expect(document.getElementById(generatedId ?? '')).toHaveTextContent('Copy code');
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
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
    });

    it('не добавляет clickToCopy-подсказку и aria-describedby при disabled или copyable=false', () => {
      const { rerender } = render(
        <CodeInlineUi asChild copyable disabled>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );
      let el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();

      rerender(
        <CodeInlineUi asChild copyable={false}>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );
      el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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
      expect(container).not.toHaveTextContent('Copy code');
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
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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

    it('не вызывает onCopy при repeat=true в asChild, сохраняя child/external onKeyDown и preventDefault', () => {
      const handleCopy = vi.fn();
      const handleKeyDown = vi.fn();
      const childKeyDown = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy} onKeyDown={handleKeyDown}>
          <span onKeyDown={childKeyDown}>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      const enterResult = fireEvent.keyDown(el, { key: 'Enter', repeat: true });
      const spaceResult = fireEvent.keyDown(el, { key: ' ', repeat: true });

      expect(childKeyDown).toHaveBeenCalledTimes(2);
      expect(handleKeyDown).toHaveBeenCalledTimes(2);
      expect(handleCopy).not.toHaveBeenCalled();
      expect(enterResult).toBe(false);
      expect(spaceResult).toBe(false);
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

    it('считает role=link/tabIndex дочерний элемент интерактивным: сохраняет его role, tabIndex, aria-label и обработчики без копирования', () => {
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
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      fireEvent.click(el);
      expect(childClick).toHaveBeenCalledTimes(1);
      expect(handleCopy).not.toHaveBeenCalled();
      fireEvent.keyDown(el, { key: 'Enter' });
      expect(childKeyDown).toHaveBeenCalledTimes(1);
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleCopy).not.toHaveBeenCalled();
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

    it('не считает copyable asChild span с tabIndex=-1 копируемым и не добавляет role', () => {
      const handleCopy = vi.fn();
      render(
        <CodeInlineUi asChild copyable onCopy={handleCopy}>
          <span tabIndex={-1}>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('tabIndex', '-1');
      expect(el).not.toHaveAttribute('role');
      expect(el).not.toHaveAttribute('aria-describedby');
      expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      fireEvent.click(el);
      expect(handleCopy).not.toHaveBeenCalled();
    });

    it.each(['group', 'presentation'])(
      'сохраняет авторскую неинтерактивную роль role="%s" и применяет copy-контракт',
      (role) => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const handleCopy = vi.fn();
        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy}>
            <span role={role}>code</span>
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el).toHaveAttribute('role', role);
        expect(el).toHaveAttribute('tabIndex', '0');
        expect(el).toHaveAttribute('aria-describedby');
        expect(screen.queryByText('Copied!')).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('');
        expect(warnSpy).not.toHaveBeenCalled();

        fireEvent.click(el);
        expect(handleCopy).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(el, { key: 'Enter' });
        expect(handleCopy).toHaveBeenCalledTimes(2);
      }
    );

    it('выставляет aria-busy на copyable asChild-span во время копирования и снимает при false', () => {
      const { rerender } = render(
        <CodeInlineUi asChild copyable isCopying>
          <span>code</span>
        </CodeInlineUi>
      );

      let el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('aria-busy', 'true');

      rerender(
        <CodeInlineUi asChild copyable isCopying={false}>
          <span>code</span>
        </CodeInlineUi>
      );
      el = screen.getByTestId('code-inline');
      expect(el).not.toHaveAttribute('aria-busy');
    });

    it('выставляет aria-busy на copyable asChild кастомном компоненте во время копирования', () => {
      const CustomSpan = forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
        (props, forwardedRef) => <span {...props} ref={forwardedRef} />
      );
      render(
        <CodeInlineUi asChild copyable isCopying>
          <CustomSpan>code</CustomSpan>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).toHaveAttribute('aria-busy', 'true');
    });

    it('не выставляет aria-busy интерактивному asChild во время копирования', () => {
      render(
        <CodeInlineUi asChild copyable isCopying>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).not.toHaveAttribute('aria-busy');
    });

    it('не перезаписывает child aria-busy=false в copyable asChild', () => {
      render(
        <CodeInlineUi asChild copyable isCopying>
          <span aria-busy={false}>code</span>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).toHaveAttribute('aria-busy', 'false');
    });

    it('сохраняет child aria-label при пробельном ariaLabel', () => {
      render(
        <CodeInlineUi asChild copyable ariaLabel="   ">
          <span aria-label="Child label">code</span>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).toHaveAttribute('aria-label', 'Child label');
    });

    it('не выставляет aria-label при пробельном ariaLabel без child label', () => {
      render(
        <CodeInlineUi asChild copyable ariaLabel="   ">
          <span>code</span>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).not.toHaveAttribute('aria-label');
    });

    it('обрезает пробелы явного ariaLabel в asChild', () => {
      render(
        <CodeInlineUi asChild copyable ariaLabel="  Explicit  ">
          <span>code</span>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('code-inline')).toHaveAttribute('aria-label', 'Explicit');
    });

    it('считает кастомный компонент с href интерактивным в asChild без предупреждения', () => {
      vi.stubEnv('DEV', true);
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const CustomLink = forwardRef<
          HTMLAnchorElement,
          React.AnchorHTMLAttributes<HTMLAnchorElement>
        >((props, forwardedRef) => <a {...props} ref={forwardedRef} />);
        const handleCopy = vi.fn();
        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy}>
            <CustomLink href="#docs">docs</CustomLink>
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el).toHaveAttribute('href', '#docs');
        expect(el).not.toHaveAttribute('role');
        expect(el).not.toHaveAttribute('tabIndex');
        expect(el).not.toHaveAttribute('aria-describedby');
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(el);
        expect(handleCopy).not.toHaveBeenCalled();
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('считает кастомный компонент с onClick интерактивным в asChild без предупреждения', () => {
      vi.stubEnv('DEV', true);
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const CustomSpan = forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
          (props, forwardedRef) => <span {...props} ref={forwardedRef} />
        );
        const handleCopy = vi.fn();
        const childClick = vi.fn();
        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy}>
            <CustomSpan onClick={childClick}>code</CustomSpan>
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el).not.toHaveAttribute('role');
        expect(el).not.toHaveAttribute('tabIndex');
        expect(el).not.toHaveAttribute('aria-describedby');
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(el);
        expect(childClick).toHaveBeenCalledTimes(1);
        expect(handleCopy).not.toHaveBeenCalled();
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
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
      expect(document.getElementById(generatedId ?? '')).toHaveTextContent('Copy code');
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
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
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
      expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
    });

    it('использует consumer data-testid в asChild, когда у child нет data-testid', () => {
      render(
        <CodeInlineUi asChild data-testid="consumer-inline">
          <span>code</span>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('consumer-inline')).toBeInTheDocument();
      expect(screen.queryByTestId('code-inline')).not.toBeInTheDocument();
    });

    it('child data-testid имеет приоритет над consumer data-testid в asChild', () => {
      render(
        <CodeInlineUi asChild data-testid="consumer-inline">
          <span data-testid="child-inline">code</span>
        </CodeInlineUi>
      );

      expect(screen.getByTestId('child-inline')).toBeInTheDocument();
      expect(screen.queryByTestId('consumer-inline')).not.toBeInTheDocument();
      expect(screen.queryByTestId('code-inline')).not.toBeInTheDocument();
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

    it('считает кастомный компонент с явным role/tabIndex интерактивным и предупреждает в development', () => {
      vi.stubEnv('DEV', true);
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const CustomSpan = forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
          (props, forwardedRef) => <span {...props} ref={forwardedRef} />
        );
        const handleCopy = vi.fn();
        render(
          <CodeInlineUi asChild copyable onCopy={handleCopy}>
            <CustomSpan role="button" tabIndex={0} className="custom-child">
              custom code
            </CustomSpan>
          </CodeInlineUi>
        );

        const el = screen.getByTestId('code-inline');
        expect(el).toHaveAttribute('role', 'button');
        expect(el).toHaveAttribute('tabIndex', '0');
        expect(el).toHaveClass('custom-child');
        expect(el).not.toHaveClass(resolveCssModuleKey(styles, 'copyable'));
        expect(el).not.toHaveAttribute('aria-describedby');
        expect(screen.queryByText('Copy code')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(el);
        expect(handleCopy).not.toHaveBeenCalled();
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('custom component'));
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('пробрасывает consumer rest-prop, если одноимённый child prop явно undefined', () => {
      render(
        <CodeInlineUi asChild id="parent-id" lang="ts">
          <span id={undefined} lang={undefined}>
            code
          </span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('id', 'parent-id');
      expect(el).toHaveAttribute('lang', 'ts');
    });

    it('должен возвращать null при asChild без валидного дочернего элемента', () => {
      const { container } = render(<CodeInlineUi asChild>{'plain text'}</CodeInlineUi>);
      expect(container).toBeEmptyDOMElement();
    });

    it('не пишет console.warn для валидного asChild-child', () => {
      vi.stubEnv('DEV', true);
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
      vi.stubEnv('DEV', true);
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
      vi.stubEnv('DEV', true);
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
      vi.stubEnv('DEV', false);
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
