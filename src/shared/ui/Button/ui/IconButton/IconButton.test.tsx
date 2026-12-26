// Disable no-script-url: dangerous javascript: values are intentional
// test fixtures for sanitizeHref — asserting they are REJECTED.
/* eslint-disable no-script-url */

import { fireEvent, render, screen } from '@testing-library/react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { Mail } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { IconButton } from './IconButton';
import iconButtonStyles from './IconButton.module.scss';

describe('IconButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('должен рендериться с иконкой', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" />);

      expect(screen.getByRole('button')).toBeInTheDocument();
      expect(screen.getByLabelText('Icon')).toBeInTheDocument();
    });

    it('должен применять кастомный className', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" className="custom-class" />);

      expect(screen.getByRole('button')).toHaveClass('custom-class');
    });
  });

  describe('Variants', () => {
    const variants = ['primary', 'secondary', 'outline', 'ghost', 'sidebar'] as const;

    variants.forEach((variant) => {
      it(`должен рендериться с variant="${variant}"`, () => {
        render(<IconButton icon={<Mail />} ariaLabel="Icon" variant={variant} />);

        expect(screen.getByRole('button')).toHaveClass(iconButtonStyles[variant] ?? '');
      });
    });

    it('variant="danger" маппится в primary + colorSchemeDanger', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Delete" variant="danger" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass(iconButtonStyles.primary ?? '');
      expect(button).toHaveClass(resolveCssModuleKey(iconButtonStyles, 'color-scheme-danger'));
    });
  });

  describe('Sizes', () => {
    const sizes = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

    sizes.forEach((size) => {
      it(`должен рендериться с size="${size}"`, () => {
        render(<IconButton icon={<Mail />} ariaLabel="Icon" size={size} />);

        expect(screen.getByRole('button')).toHaveClass(iconButtonStyles[size] ?? '');
      });
    });
  });

  describe('Accessibility', () => {
    it('должен иметь aria-label', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Send email" />);

      expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Send email');
    });

    it('должен иметь aria-disabled при disabled', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" disabled />);

      expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true');
    });

    it('не должен позволять rest props переопределять обязательный ariaLabel', () => {
      const restOverrides = { 'aria-label': 'Override' } as const;
      render(<IconButton icon={<Mail />} ariaLabel="Required" {...restOverrides} />);

      expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Required');
    });

    it('должен иметь aria-busy при loading', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" loading />);

      expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
    });

    it('должен предупреждать в development при пустом или пробельном ariaLabel', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const emptyRender = render(<IconButton icon={<Mail />} ariaLabel="" />);
      const whitespaceRender = render(<IconButton icon={<Mail />} ariaLabel="   " />);

      expect(emptyRender.container).toBeInTheDocument();
      expect(whitespaceRender.container).toBeInTheDocument();
      expect(warnSpy).toHaveBeenCalledWith('[Button] ariaLabel must be a non-empty string.');
      expect(warnSpy).toHaveBeenCalledTimes(2);

      warnSpy.mockRestore();
      vi.unstubAllEnvs();
    });

    it('не должен предупреждать о пустом ariaLabel в production', () => {
      vi.stubEnv('NODE_ENV', 'production');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      render(<IconButton icon={<Mail />} ariaLabel="   " />);

      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
      vi.unstubAllEnvs();
    });
  });

  describe('States', () => {
    it('должен быть disabled при disabled=true', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" disabled />);

      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('не должен ставить native disabled при loading=true', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" loading />);

      // Loading must NOT set the native disabled attribute: the button stays focusable so
      // aria-busy/aria-disabled are announced; activation is blocked by handleClick instead.
      expect(screen.getByRole('button')).not.toBeDisabled();
      expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
    });
  });

  describe('Loading variants', () => {
    it('должен показывать spinner при loadingVariant="spinner"', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" loading loadingVariant="spinner" />);

      const status = screen.getByRole('status');
      expect(status).toBeInTheDocument();
      expect(status).toHaveAttribute('aria-label', expect.stringMatching(/Loading|Загрузка/i));
    });

    it('должен показывать skeleton при loadingVariant="skeleton"', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Icon" loading loadingVariant="skeleton" />);

      expect(screen.getByRole('button')).toHaveClass(iconButtonStyles.loading ?? '');
    });
  });

  describe('Click handling', () => {
    it('должен вызывать onClick при клике', () => {
      const handleClick = vi.fn();
      render(<IconButton icon={<Mail />} ariaLabel="Icon" onClick={handleClick} />);

      fireEvent.click(screen.getByRole('button'));

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('не должен вызывать onClick при disabled', () => {
      const handleClick = vi.fn();
      render(<IconButton icon={<Mail />} ariaLabel="Icon" disabled onClick={handleClick} />);

      fireEvent.click(screen.getByRole('button'));

      expect(handleClick).not.toHaveBeenCalled();
    });

    it('не должен вызывать onClick при loading', () => {
      const handleClick = vi.fn();
      render(<IconButton icon={<Mail />} ariaLabel="Icon" loading onClick={handleClick} />);

      fireEvent.click(screen.getByRole('button'));

      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('Forward Ref', () => {
    it('должен передавать ref на button элемент', () => {
      const ref = vi.fn();
      render(<IconButton icon={<Mail />} ariaLabel="Icon" ref={ref} />);

      expect(ref).toHaveBeenCalledWith(expect.any(HTMLButtonElement));
    });
  });

  describe('Polymorphic (component prop)', () => {
    it('должен рендериться как <a> при component="a"', () => {
      render(<IconButton component="a" href="/about" icon={<Mail />} ariaLabel="Mail" />);

      const link = screen.getByTestId('icon-button');
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute('href', '/about');
    });

    it('должен иметь aria-label при component="a"', () => {
      render(<IconButton component="a" href="/about" icon={<Mail />} ariaLabel="Send email" />);

      const link = screen.getByTestId('icon-button');
      expect(link).toHaveAttribute('aria-label', 'Send email');
    });

    it('должен сохранять стили при component="a"', () => {
      render(
        <IconButton component="a" href="/test" icon={<Mail />} ariaLabel="Mail" variant="ghost" />
      );

      const link = screen.getByTestId('icon-button');
      expect(link).toHaveClass(iconButtonStyles.button ?? '');
      expect(link).toHaveClass(iconButtonStyles.ghost ?? '');
    });

    it('должен иметь aria-disabled при disabled=true и component="a"', () => {
      render(<IconButton component="a" href="/test" icon={<Mail />} ariaLabel="Mail" disabled />);

      const link = screen.getByTestId('icon-button');
      expect(link).toHaveAttribute('aria-disabled', 'true');
    });

    it('должен рендериться как <div> при component="div"', () => {
      render(<IconButton component="div" icon={<Mail />} ariaLabel="Mail" />);

      const div = screen.getByRole('button');
      expect(div.tagName).toBe('DIV');
      expect(div).toHaveAttribute('role', 'button');
    });

    it('должен иметь aria-disabled при disabled=true и component="div"', () => {
      render(<IconButton component="div" icon={<Mail />} ariaLabel="Mail" disabled />);

      const div = screen.getByRole('button');
      expect(div).toHaveAttribute('aria-disabled', 'true');
    });

    it('не должен вызывать onClick при loading=true и component="a"', () => {
      const handleClick = vi.fn();
      render(
        <IconButton
          component="a"
          href="/test"
          icon={<Mail />}
          ariaLabel="Mail"
          loading
          onClick={handleClick}
        />
      );

      const link = screen.getByTestId('icon-button');
      fireEvent.click(link);

      expect(handleClick).not.toHaveBeenCalled();
      expect(link).toHaveAttribute('aria-disabled', 'true');
    });

    it('должен передавать ref на anchor элемент при component="a"', () => {
      const ref = vi.fn();
      render(<IconButton component="a" href="/about" icon={<Mail />} ariaLabel="Mail" ref={ref} />);

      expect(ref).toHaveBeenCalledWith(expect.any(HTMLAnchorElement));
    });

    it('должен сохранять нативную семантику ссылки без синтетических role/tabIndex/активации', () => {
      const handleClick = vi.fn();
      render(
        <IconButton
          component="a"
          href="/about"
          icon={<Mail />}
          ariaLabel="Mail"
          onClick={handleClick}
        />
      );

      const link = screen.getByTestId('icon-button');
      expect(link).not.toHaveAttribute('role');
      expect(link).not.toHaveAttribute('tabindex');

      fireEvent.keyDown(link, { key: 'Enter' });

      expect(handleClick).not.toHaveBeenCalled();
    });

    it('не должен позволять rest props переопределять состояния, но data-testid остаётся переопределяемым', () => {
      const restOverrides = {
        role: 'presentation',
        tabIndex: 5,
        'aria-disabled': false,
        'data-state': 'fake',
        'data-testid': 'custom-icon-button',
      } as const;
      render(<IconButton icon={<Mail />} ariaLabel="Mail" component="div" {...restOverrides} />);

      const button = screen.getByTestId('custom-icon-button');
      expect(button).toHaveAttribute('role', 'button');
      expect(button).toHaveAttribute('tabindex', '0');
      expect(button).not.toHaveAttribute('aria-disabled');
      expect(button).toHaveAttribute('data-state', 'idle');
    });
  });

  describe('Icon size inference', () => {
    it('должен устанавливать размер иконки 12 для size="xs"', () => {
      const { container } = render(<IconButton icon={<Mail />} ariaLabel="Mail" size="xs" />);

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '12');
    });

    it('должен устанавливать размер иконки 16 для size="sm"', () => {
      const { container } = render(<IconButton icon={<Mail />} ariaLabel="Mail" size="sm" />);

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '16');
    });

    it('должен устанавливать размер иконки 20 для size="md" (по умолчанию)', () => {
      const { container } = render(<IconButton icon={<Mail />} ariaLabel="Mail" />);

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '20');
    });

    it('должен устанавливать размер иконки 24 для size="lg"', () => {
      const { container } = render(<IconButton icon={<Mail />} ariaLabel="Mail" size="lg" />);

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '24');
    });

    it('должен устанавливать размер иконки 28 для size="xl"', () => {
      const { container } = render(<IconButton icon={<Mail />} ariaLabel="Mail" size="xl" />);

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '28');
    });

    it('должен сохранять ручной размер иконки при override', () => {
      const { container } = render(
        <IconButton icon={<Mail size={32} />} ariaLabel="Mail" size="sm" />
      );

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '32');
    });
  });

  describe('colorScheme', () => {
    it('должен рендериться с colorScheme="danger"', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Delete" colorScheme="danger" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass(resolveCssModuleKey(iconButtonStyles, 'color-scheme-danger'));
    });

    it('variant="danger" должен давать colorSchemeDanger класс', () => {
      render(<IconButton icon={<Mail />} ariaLabel="Delete" variant="danger" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass(resolveCssModuleKey(iconButtonStyles, 'color-scheme-danger'));
    });
  });

  describe('asChild', () => {
    it('должен рендерить дочерний элемент вместо кнопки', () => {
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail">
          <a href="/mail">Mail</a>
        </IconButton>
      );

      const link = screen.getByTestId('icon-button');
      expect(link.tagName).toBe('A');
      expect(link).toHaveAttribute('href', '/mail');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('должен сохранять стили и aria-label на дочернем элементе', () => {
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Открыть почту" variant="ghost">
          <a href="/mail">Mail</a>
        </IconButton>
      );

      const link = screen.getByRole('link', { name: 'Открыть почту' });
      expect(link).toHaveClass(iconButtonStyles.button ?? '');
      expect(link).toHaveClass(iconButtonStyles.ghost ?? '');
    });

    it('должен блокировать onClick при disabled=true и asChild', () => {
      const handleClick = vi.fn();
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail" disabled onClick={handleClick}>
          <a href="/mail">Mail</a>
        </IconButton>
      );

      fireEvent.click(screen.getByTestId('icon-button'));

      expect(handleClick).not.toHaveBeenCalled();
    });

    it('должен иметь aria-busy при loading=true и asChild', () => {
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail" loading>
          <a href="/mail">Mail</a>
        </IconButton>
      );

      const link = screen.getByTestId('icon-button');
      expect(link).toHaveAttribute('aria-busy', 'true');
      expect(link).toHaveAttribute('aria-disabled', 'true');
      expect(link).toHaveAttribute('data-state', 'loading');
    });

    it('должен активировать неинтерактивный дочерний элемент по Enter', () => {
      const handleClick = vi.fn();
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail" onClick={handleClick}>
          <span>Custom</span>
        </IconButton>
      );

      const custom = screen.getByTestId('icon-button');
      expect(custom).toHaveAttribute('role', 'button');
      expect(custom).toHaveAttribute('tabindex', '0');

      fireEvent.keyDown(custom, { key: 'Enter' });

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('должен санитизировать опасный href при asChild', () => {
      // `href` is a polymorphic prop: the type system only accepts it on the Button
      // itself with `component="a"`. asChild still renders the cloned child.
      render(
        <IconButton
          asChild
          component="a"
          icon={<Mail />}
          ariaLabel="Mail"
          href="javascript:alert(1)"
        >
          <a href="/safe">Mail</a>
        </IconButton>
      );

      expect(screen.getByTestId('icon-button')).not.toHaveAttribute('href');
    });

    it('должен блокировать onClick ребёнка при disabled и asChild', () => {
      const childClick = vi.fn();
      const handleClick = vi.fn();
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail" disabled onClick={handleClick}>
          <a href="/mail" onClick={childClick}>
            Mail
          </a>
        </IconButton>
      );

      fireEvent.click(screen.getByTestId('icon-button'));

      expect(childClick).not.toHaveBeenCalled();
      expect(handleClick).not.toHaveBeenCalled();
    });

    it('не должен позволять rest props переопределять ariaLabel при asChild', () => {
      const restOverrides = { 'aria-label': 'Override' } as const;
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Required" {...restOverrides}>
          <a href="/mail">Mail</a>
        </IconButton>
      );

      expect(screen.getByTestId('icon-button')).toHaveAttribute('aria-label', 'Required');
    });

    it('должен композировать onClick ребёнка и Button при asChild', () => {
      const order: string[] = [];
      const childClick = vi.fn(() => {
        order.push('child');
      });
      const buttonClick = vi.fn(() => {
        order.push('button');
      });
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail" onClick={buttonClick}>
          <a href="/mail" onClick={childClick}>
            Mail
          </a>
        </IconButton>
      );

      fireEvent.click(screen.getByTestId('icon-button'));

      expect(childClick).toHaveBeenCalledTimes(1);
      expect(buttonClick).toHaveBeenCalledTimes(1);
      expect(order).toEqual(['child', 'button']);
    });

    it('должен уважать preventDefault ребёнка и не вызывать onClick Button при asChild', () => {
      const childClick = vi.fn((event: ReactMouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
      });
      const buttonClick = vi.fn();
      render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail" onClick={buttonClick}>
          <a href="/mail" onClick={childClick}>
            Mail
          </a>
        </IconButton>
      );

      fireEvent.click(screen.getByTestId('icon-button'));

      expect(childClick).toHaveBeenCalledTimes(1);
      expect(buttonClick).not.toHaveBeenCalled();
    });

    it('должен сохранять onKeyDown ребёнка и Button для нативной ссылки при asChild', () => {
      const childKeyDown = vi.fn();
      const buttonKeyDown = vi.fn();
      const buttonClick = vi.fn();
      render(
        <IconButton
          asChild
          icon={<Mail />}
          ariaLabel="Mail"
          onClick={buttonClick}
          onKeyDown={buttonKeyDown}
        >
          <a href="/mail" onKeyDown={childKeyDown}>
            Mail
          </a>
        </IconButton>
      );

      const link = screen.getByTestId('icon-button');
      expect(link).not.toHaveAttribute('role');
      expect(link).not.toHaveAttribute('tabindex');

      fireEvent.keyDown(link, { key: 'Enter' });

      expect(childKeyDown).toHaveBeenCalledTimes(1);
      expect(buttonKeyDown).toHaveBeenCalledTimes(1);
      expect(buttonClick).not.toHaveBeenCalled();
    });

    it('должен рендерить null при невалидном asChild и предупреждать в development', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const textRender = render(
        <IconButton asChild icon={<Mail />} ariaLabel="Mail">
          text
        </IconButton>
      );
      expect(textRender.container).toBeEmptyDOMElement();

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('[IconButton] asChild requires exactly one React element child')
      );
      warnSpy.mockRestore();
      vi.unstubAllEnvs();
    });
  });
});
