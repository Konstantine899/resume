// src/shared/ui/Container/ui/Container.test.tsx

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CONTAINER_CONSTANTS, Container, useContainer, validateContainerProps } from '../index';
import containerStyles from './Container.module.scss';
import type { ContainerOwnProps, ContainerProps } from '../model/types';

/**
 * CSS-module keys are typed `string | undefined`; the repo helper returns `''`
 * for missing keys. Fail loudly so class assertions can never be vacuous.
 */
const cls = (key: string): string => {
  const resolved = resolveCssModuleKey(containerStyles, key);
  if (!resolved) {
    throw new Error(`Missing CSS-module class for key "${key}"`);
  }
  return resolved;
};

const invalidProps = (props: Record<string, unknown>): ContainerOwnProps =>
  props as unknown as ContainerOwnProps;

type CustomComponentProps = ComponentPropsWithoutRef<'div'> & {
  customProp?: string;
};

const CustomRefComponent = forwardRef<HTMLDivElement, CustomComponentProps>(
  function CustomRefComponent({ customProp, ...rest }, ref) {
    return <div ref={ref} data-custom={customProp} {...rest} />;
  }
);

CustomRefComponent.displayName = 'CustomRefComponent';

describe('Container', () => {
  // ============================================
  // Barrel Export Smoke Coverage
  // ============================================

  describe('Barrel exports', () => {
    it('должен экспортировать публичные значения из ../index', () => {
      expect(CONTAINER_CONSTANTS.VALID_SIZES).toEqual(['sm', 'md', 'lg', 'xl', 'full']);
      expect(CONTAINER_CONSTANTS.VALID_PADDING).toEqual(['none', 'sm', 'md', 'lg', 'xl']);
      expect(CONTAINER_CONSTANTS.DEFAULT_SIZE).toBe('lg');
      expect(CONTAINER_CONSTANTS.DEFAULT_CENTERED).toBe(true);
      expect(CONTAINER_CONSTANTS.DEFAULT_PADDING).toBe('md');
      expect(typeof useContainer).toBe('function');
      expect(typeof validateContainerProps).toBe('function');
      render(<Container data-testid="barrel-container">Barrel content</Container>);
      expect(screen.getByTestId('barrel-container')).toHaveTextContent('Barrel content');
    });
  });

  // ============================================
  // Basic Rendering
  // ============================================

  describe('Basic Rendering', () => {
    it('должен рендериться с минимальными props', () => {
      render(<Container data-testid="container">Content</Container>);
      expect(screen.getByTestId('container')).toBeInTheDocument();
    });

    it('должен рендерить детей', () => {
      render(<Container data-testid="container">Test Content</Container>);
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    it('должен применять кастомный className', () => {
      render(
        <Container className="custom-class" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveClass('custom-class');
    });

    it('должен передавать HTML атрибуты', () => {
      render(
        <Container data-testid="container-test" id="container-id">
          Content
        </Container>
      );
      const container = screen.getByTestId('container-test');
      expect(container).toHaveAttribute('id', 'container-id');
    });
  });

  // ============================================
  // Size
  // ============================================

  describe('Size', () => {
    it('должен иметь size="lg" по умолчанию', () => {
      render(<Container data-testid="container">Content</Container>);
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', 'lg');
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('lg'));
      expect(container).not.toHaveClass(cls('sm'));
    });

    it.each(['sm', 'md', 'lg', 'xl', 'full'] as const)('должен применять size="%s"', (size) => {
      render(
        <Container size={size} data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', size);
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls(size));
    });
  });

  // ============================================
  // Centered
  // ============================================

  describe('Centered', () => {
    it('должен быть centered по умолчанию', () => {
      render(<Container data-testid="container">Content</Container>);
      const container = screen.getByTestId('container');
      expect(container).toHaveClass(cls('centered'));
    });

    it('должен применять centered={true}', () => {
      render(
        <Container centered data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveClass(cls('centered'));
    });

    it('не должен применять centered при centered={false}', () => {
      render(
        <Container centered={false} data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).not.toHaveClass(cls('centered'));
    });
  });

  // ============================================
  // Full Width
  // ============================================

  describe('Full Width', () => {
    it('не должен применять fullWidth по умолчанию', () => {
      render(<Container data-testid="container">Content</Container>);
      const container = screen.getByTestId('container');
      expect(container).not.toHaveClass(cls('full-width'));
    });

    it('должен применять fullWidth={true} и игнорировать класс size', () => {
      render(
        <Container fullWidth data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveClass(cls('full-width'));
      expect(container).not.toHaveClass(cls('lg'));
    });

    it('должен игнорировать size при fullWidth={true}, сохраняя padding и className', () => {
      render(
        <Container size="sm" fullWidth padding="lg" className="custom" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('full-width'));
      expect(container).not.toHaveClass(cls('sm'));
      expect(container).toHaveClass(cls('padding-lg'));
      expect(container).toHaveClass('custom');
      // data-size still reports the resolved size prop.
      expect(container).toHaveAttribute('data-size', 'sm');
      expect(container).toHaveAttribute('data-padding', 'lg');
    });
  });

  // ============================================
  // Padding
  // ============================================

  describe('Padding', () => {
    it('должен иметь padding="md" по умолчанию', () => {
      render(<Container data-testid="container">Content</Container>);
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-padding', 'md');
      expect(container).toHaveClass(cls('padding-md'));
    });

    it.each(['none', 'sm', 'md', 'lg', 'xl'] as const)(
      'должен применять padding="%s"',
      (padding) => {
        render(
          <Container padding={padding} data-testid="container">
            Content
          </Container>
        );
        const container = screen.getByTestId('container');
        expect(container).toHaveAttribute('data-padding', padding);
        expect(container).toHaveClass(cls(`padding-${padding}`));
      }
    );
  });

  // ============================================
  // Accessibility
  // ============================================

  describe('Accessibility', () => {
    it('должен передавать aria-label', () => {
      render(
        <Container aria-label="Test container" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('aria-label', 'Test container');
    });

    it('должен передавать role', () => {
      render(
        <Container role="region" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('role', 'region');
    });

    it('должен передавать aria-labelledby', () => {
      render(
        <Container aria-labelledby="section-title" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('aria-labelledby', 'section-title');
    });
  });

  // ============================================
  // Ref Forwarding
  // ============================================

  describe('Ref Forwarding', () => {
    it('должен передавать ref на DOM элемент', () => {
      const mockRef = vi.fn();
      render(
        <Container ref={mockRef} data-testid="container">
          Content
        </Container>
      );
      expect(mockRef).toHaveBeenCalledWith(expect.any(HTMLDivElement));
    });

    it('должен работать с useRef', () => {
      const testRef = { current: null as HTMLDivElement | null };
      render(
        <Container ref={testRef} data-testid="container">
          Content
        </Container>
      );
      expect(testRef.current).toBeInstanceOf(HTMLDivElement);
    });

    it('должен передавать HTMLAnchorElement при component="a"', () => {
      const refCallback = vi.fn();
      render(
        <Container component="a" href="/test" ref={refCallback} data-testid="container">
          Content
        </Container>
      );
      expect(refCallback).toHaveBeenCalledWith(expect.any(HTMLAnchorElement));
    });

    it('должен передавать HTMLElement при component="section"', () => {
      const refCallback = vi.fn();
      render(
        <Container component="section" ref={refCallback} data-testid="container">
          Content
        </Container>
      );
      expect(refCallback).toHaveBeenCalled();
      expect(refCallback.mock.calls[0]?.[0]?.tagName).toBe('SECTION');
    });
  });

  // ============================================
  // Runtime Validation (Development)
  // ============================================

  describe('Runtime Validation (Development)', () => {
    let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      vi.stubEnv('NODE_ENV', 'development');
      consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      consoleWarnSpy.mockRestore();
    });

    it('должен предупреждать о невалидном size и откатываться к дефолту', () => {
      render(
        <Container {...invalidProps({ size: 'invalid' })} data-testid="container">
          Content
        </Container>
      );
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Container: invalid size "invalid"')
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', 'lg');
      expect(container).toHaveClass(cls('lg'));
      expect(container.className).not.toContain('undefined');
      expect(container.className).not.toContain('invalid');
    });

    it('должен предупреждать о невалидном padding и откатываться к дефолту', () => {
      render(
        <Container {...invalidProps({ padding: 'invalid' })} data-testid="container">
          Content
        </Container>
      );
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Container: invalid padding "invalid"')
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-padding', 'md');
      expect(container).toHaveClass(cls('padding-md'));
      expect(container.className).not.toContain('undefined');
      expect(container.className).not.toContain('invalid');
    });

    it('должен безопасно откатываться к дефолтам при обоих невалидных props', () => {
      render(
        <Container {...invalidProps({ size: 'huge', padding: 'huge' })} data-testid="container">
          Content
        </Container>
      );
      expect(consoleWarnSpy).toHaveBeenCalledTimes(2);
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', 'lg');
      expect(container).toHaveAttribute('data-padding', 'md');
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('lg'));
      expect(container).toHaveClass(cls('padding-md'));
    });

    it('не должен предупреждать при валидных props', () => {
      render(
        <Container size="lg" padding="md" data-testid="container">
          Content
        </Container>
      );
      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });

    it('не должен предупреждать в production режиме, но fallback сохраняется', () => {
      vi.stubEnv('NODE_ENV', 'production');
      render(
        <Container {...invalidProps({ size: 'invalid' })} data-testid="container">
          Content
        </Container>
      );
      expect(consoleWarnSpy).not.toHaveBeenCalled();
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', 'lg');
      expect(container).toHaveClass(cls('lg'));
    });
  });

  // ============================================
  // Edge Cases
  // ============================================

  describe('Edge Cases', () => {
    it('должен комбинировать className с базовыми классами', () => {
      render(
        <Container size="md" className="custom" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('md'));
      expect(container).toHaveClass(cls('padding-md'));
      expect(container).toHaveClass('custom');
    });

    it('должен работать с пустыми детьми', () => {
      render(<Container data-testid="container" />);
      const container = screen.getByTestId('container');
      expect(container).toBeInTheDocument();
      expect(container).toBeEmptyDOMElement();
    });

    it('должен работать с multiple детьми', () => {
      render(
        <Container data-testid="container">
          <span>Child 1</span>
          <span>Child 2</span>
        </Container>
      );
      expect(screen.getByText('Child 1')).toBeInTheDocument();
      expect(screen.getByText('Child 2')).toBeInTheDocument();
    });

    it('не должен позволять внешним data-size и data-padding переопределять вычисленные значения', () => {
      type DataAttrOverride = { 'data-size': string; 'data-padding': string };
      const overrideAttrs: DataAttrOverride = {
        'data-size': 'xl',
        'data-padding': 'none',
      };
      render(
        <Container size="sm" padding="lg" data-testid="container" {...overrideAttrs}>
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', 'sm');
      expect(container).toHaveAttribute('data-padding', 'lg');
    });
  });

  // ============================================
  // Style Prop / Hook Compatibility
  // ============================================

  describe('Style Prop and Hook Compatibility', () => {
    it('не должен добавлять inline CSS custom properties для size и padding', () => {
      render(
        <Container size="xl" padding="lg" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.style.getPropertyValue('--container-max-width')).toBe('');
      expect(container.style.getPropertyValue('--container-padding')).toBe('');
      expect(container.getAttribute('style')).toBeNull();
    });

    it('должен сохранять пользовательский style prop', () => {
      render(
        <Container size="sm" style={{ color: 'red' }} data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.style.color).toBe('red');
      expect(container.style.getPropertyValue('--container-max-width')).toBe('');
    });
  });

  // ============================================
  // React.memo Verification
  // ============================================

  describe('React.memo Verification', () => {
    it('должен быть обёрнут в React.memo и иметь displayName "Container"', () => {
      // Structural check of the documented React.memo export contract.
      const memoType = (Container as unknown as { $$typeof?: symbol }).$$typeof;
      expect(memoType).toBe(Symbol.for('react.memo'));
      expect(Container.displayName).toBe('Container');
    });
  });

  // ============================================
  // Type-Level Public API Guards
  // ============================================

  describe('Type Safety', () => {
    it('должен типизировать anchor, default div и кастомный forwardRef-компонент', () => {
      const anchorProps: ContainerProps<'a'> = {
        component: 'a',
        href: '#typed-anchor',
        children: 'Typed anchor',
      };
      const divRef = { current: null as HTMLDivElement | null };
      const divProps: ContainerProps = {
        children: 'Typed div',
        className: 'typed-div',
        ref: divRef,
      };
      const customElement = (
        <Container
          component={CustomRefComponent}
          customProp="typed-custom"
          data-testid="typed-custom"
        >
          Typed custom
        </Container>
      );

      render(<Container {...anchorProps} data-testid="typed-anchor" />);
      render(<Container {...divProps} data-testid="typed-div" />);
      render(customElement);

      expect(screen.getByTestId('typed-anchor')).toHaveAttribute('href', '#typed-anchor');
      expect(screen.getByTestId('typed-div')).toHaveClass('typed-div');
      expect(divRef.current).toBeInstanceOf(HTMLDivElement);
      expect(screen.getByTestId('typed-custom')).toHaveAttribute('data-custom', 'typed-custom');
    });

    it('должен отклонять невалидные props и ref на уровне типов', () => {
      const divRef = { current: null as HTMLDivElement | null };

      // @ts-expect-error — href is not valid on the default div root
      const invalidDivHref = <Container href="#not-a-div-prop" />;
      // @ts-expect-error — component="a" expects an anchor ref, not a div ref
      const invalidAnchor: ContainerProps<'a'> = { component: 'a', ref: divRef };
      // @ts-expect-error — size only accepts ContainerSize literals
      const invalidSize = <Container size="huge" />;
      // @ts-expect-error — padding only accepts ContainerPadding literals
      const invalidPadding = <Container padding="huge" />;

      expect(invalidDivHref).toBeDefined();
      expect(invalidAnchor).toBeDefined();
      expect(invalidSize).toBeDefined();
      expect(invalidPadding).toBeDefined();
    });
  });

  // ============================================
  // Polymorphic Rendering (component prop)
  // ============================================

  describe('Polymorphic Rendering', () => {
    it('должен рендериться как <section> при component="section"', () => {
      render(
        <Container component="section" aria-label="Main content" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.tagName).toBe('SECTION');
    });

    it('должен передавать aria-label при component="section"', () => {
      render(
        <Container component="section" aria-label="Content section" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('aria-label', 'Content section');
    });

    it('должен рендериться как <main> при component="main"', () => {
      render(
        <Container component="main" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.tagName).toBe('MAIN');
    });

    it('должен рендериться как <article> при component="article"', () => {
      render(
        <Container component="article" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.tagName).toBe('ARTICLE');
    });

    it('должен рендериться как <div> по умолчанию (без component)', () => {
      render(<Container data-testid="container">Content</Container>);
      const container = screen.getByTestId('container');
      expect(container.tagName).toBe('DIV');
    });

    it('должен сохранять CSS классы при component="section"', () => {
      render(
        <Container component="section" size="lg" padding="md" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('lg'));
      expect(container).toHaveClass(cls('padding-md'));
      expect(container).toHaveClass(cls('centered'));
    });

    it('должен передавать data-size и data-padding при component="article"', () => {
      render(
        <Container component="article" size="xl" padding="sm" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('data-size', 'xl');
      expect(container).toHaveAttribute('data-padding', 'sm');
    });

    it('должен рендериться как <a> с href при component="a"', () => {
      render(
        <Container component="a" href="/test" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.tagName).toBe('A');
      expect(container).toHaveAttribute('href', '/test');
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('lg'));
      expect(container).toHaveClass(cls('padding-md'));
      expect(container).toHaveClass(cls('centered'));
    });

    it('должен передавать href и target при component="a"', () => {
      render(
        <Container component="a" href="/test" target="_blank" data-testid="container">
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container).toHaveAttribute('href', '/test');
      expect(container).toHaveAttribute('target', '_blank');
    });

    it('должен рендериться через кастомный forwardRef-компонент с пробросом props, ref, классов и data-атрибутов', () => {
      const refCallback = vi.fn();
      render(
        <Container
          component={CustomRefComponent}
          customProp="custom-value"
          size="xl"
          padding="sm"
          ref={refCallback}
          data-testid="container"
        >
          Content
        </Container>
      );
      const container = screen.getByTestId('container');
      expect(container.tagName).toBe('DIV');
      expect(container).toHaveAttribute('data-custom', 'custom-value');
      expect(refCallback).toHaveBeenCalledWith(expect.any(HTMLDivElement));
      expect(container).toHaveClass(cls('container'));
      expect(container).toHaveClass(cls('xl'));
      expect(container).toHaveClass(cls('padding-sm'));
      expect(container).toHaveClass(cls('centered'));
      expect(container).toHaveAttribute('data-size', 'xl');
      expect(container).toHaveAttribute('data-padding', 'sm');
    });
  });
});
