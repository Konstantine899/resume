import { fireEvent, render, screen } from '@testing-library/react';
import { cloneElement, createRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
        expect(codeEl).toHaveClass(styles[size] ?? '');
      });
    });

    it('должен использовать size="md" по умолчанию', () => {
      const { container } = render(<CodeInlineUi>const x = 10;</CodeInlineUi>);

      const codeEl = container.querySelector('code');
      expect(codeEl).toHaveClass(styles.md ?? '');
    });
  });

  describe('Copyable UI', () => {
    it('должен иметь класс .copyable при copyable=true', () => {
      const { container } = render(<CodeInlineUi copyable>const x = 10;</CodeInlineUi>);

      const codeEl = container.querySelector('code');
      expect(codeEl).toHaveClass(styles.copyable ?? '');
    });

    it('должен иметь класс .copied при isCopied=true', () => {
      const { container } = render(
        <CodeInlineUi copyable isCopied>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      expect(codeEl).toHaveClass(styles.copied ?? '');
    });

    it('НЕ должен иметь класс .copyable при disabled=true', () => {
      const { container } = render(
        <CodeInlineUi copyable disabled>
          const x = 10;
        </CodeInlineUi>
      );

      const codeEl = container.querySelector('code');
      expect(codeEl).not.toHaveClass(styles.copyable ?? '');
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

    it('должен иметь aria-label при copyable=true', () => {
      render(<CodeInlineUi copyable>const x = 10;</CodeInlineUi>);

      const codeEl = screen.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('aria-label', 'Click to copy code');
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
      expect(el).toHaveClass(styles.code ?? '');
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

    it('добавляет fallback aria-label копирования копируемому неинтерактивному дочернему элементу', () => {
      render(
        <CodeInlineUi asChild copyable>
          <span>code</span>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('aria-label', 'Click to copy code');
    });

    it('не навязывает fallback aria-label копирования интерактивному дочернему <a>', () => {
      render(
        <CodeInlineUi asChild copyable>
          <a href="#docs">docs</a>
        </CodeInlineUi>
      );

      const el = screen.getByTestId('code-inline');
      expect(el).toHaveAttribute('href', '#docs');
      expect(el).not.toHaveAttribute('aria-label');
    });

    it('не навязывает role, tabIndex и keyboard-активацию дочернему <a>, но пробрасывает onKeyDown', () => {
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
      expect(handleCopy).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(el, { key: 'Enter' });
      fireEvent.keyDown(el, { key: ' ' });
      expect(handleKeyDown).toHaveBeenCalledTimes(2);
      // Keyboard activation must not copy on an interactive child
      expect(handleCopy).toHaveBeenCalledTimes(1);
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
      ['textarea', <textarea defaultValue="code" />],
    ];

    it.each(interactiveChildren)(
      'не навязывает role/tabIndex интерактивному <%s> и сохраняет обработчики',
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

        fireEvent.click(el);
        expect(childClick).toHaveBeenCalledTimes(1);
        expect(handleCopy).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(el, { key: 'Enter' });
        fireEvent.keyDown(el, { key: ' ' });
        expect(childKeyDown).toHaveBeenCalledTimes(2);
        expect(handleKeyDown).toHaveBeenCalledTimes(2);
        // Keyboard activation must not copy on an interactive child
        expect(handleCopy).toHaveBeenCalledTimes(1);
      }
    );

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
    });

    it('должен возвращать null при asChild без валидного дочернего элемента', () => {
      const { container } = render(<CodeInlineUi asChild>{'plain text'}</CodeInlineUi>);
      expect(container).toBeEmptyDOMElement();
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
