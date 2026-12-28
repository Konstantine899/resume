// ============================================
// Container Component — polymorphic, uses useContainer hook
// ============================================

import { forwardRef, memo } from 'react';
import type { CSSProperties, ComponentRef, ElementType, ForwardedRef, ReactElement } from 'react';
import type { ContainerOwnProps, PolymorphicProps } from '../model/types';
import { CONTAINER_CONSTANTS } from '../model/constants';
import { useContainer } from '../lib/hooks/useContainer';

/** Public polymorphic signature of Container (generic component + ref). */
type ContainerComponent = <C extends ElementType = 'div'>(
  props: PolymorphicProps<C, ContainerOwnProps> & {
    ref?: ForwardedRef<ComponentRef<C>>;
  }
) => ReactElement;

const ContainerForwardRef = forwardRef(function ContainerImpl<C extends ElementType = 'div'>(
  {
    component,
    size = CONTAINER_CONSTANTS.DEFAULT_SIZE,
    centered = CONTAINER_CONSTANTS.DEFAULT_CENTERED,
    className = '',
    fullWidth = false,
    padding = CONTAINER_CONSTANTS.DEFAULT_PADDING,
    style: userStyle,
    ...restProps
  }: PolymorphicProps<C, ContainerOwnProps>,
  ref: ForwardedRef<HTMLElement>
): ReactElement {
  const {
    containerClassName,
    dataAttrs,
    style: hookStyle,
  } = useContainer({
    size,
    centered,
    fullWidth,
    padding,
    className,
  });

  // User style wins over the (currently empty) hook style.
  const mergedStyle = { ...hookStyle, ...userStyle } as CSSProperties;
  const Tag = (component || 'div') as ElementType;

  return (
    <Tag
      ref={ref}
      className={containerClassName}
      {...dataAttrs}
      style={mergedStyle}
      {...restProps}
    />
  );
});

/**
 * React.memo не умеет generic-функции, поэтому оборачиваем через
 * промежуточный НЕ-generic каст, а generic typing применяется после memo.
 */
// React.memo is not generic, so the generic forwardRef component is cast to a
// concrete non-generic props type here; the public generic signature is restored
// on the exported `Container` via `ContainerComponent`.
const ContainerMemo = memo(
  ContainerForwardRef as unknown as (
    props: PolymorphicProps<'div', ContainerOwnProps> & { ref?: ForwardedRef<HTMLElement> }
  ) => ReactElement
);

ContainerMemo.displayName = 'Container';

/**
 * Container Component — ограничение ширины и центрирование контента
 *
 * @remarks
 * **Important notes:**
 * - Runtime validation runs ONLY in development mode (`process.env.NODE_ENV === 'development'`)
 * - Invalid runtime `size`/`padding` values fall back to defaults (`lg` / `md`)
 * - When `fullWidth={true}`, the `size` prop is ignored (max-width: 100%);
 *   horizontal padding still follows the `padding` prop
 * - `centered={false}` removes horizontal auto margins
 * - Layout uses CSS-module classes backed by `--container-*` tokens from
 *   `src/app/styles/globals/_theme.scss` (no inline CSS custom properties)
 * - Default element: `<div>`. Use `component` prop for semantic HTML (`<section>`, `<article>`, `<main>`, etc.)
 *
 * @example
 * // Basic usage (default: size="lg", centered=true, padding="md")
 * ```tsx
 * <Container>Content</Container>
 * ```
 *
 * @example
 * // Custom size
 * ```tsx
 * <Container size="xl">Large content</Container>
 * ```
 *
 * @example
 * // As a semantic section element
 * ```tsx
 * <Container component="section" aria-label="Main content">
 *   <h1>Page Title</h1>
 * </Container>
 * ```
 *
 * @example
 * // Full width with padding (the size prop is ignored)
 * ```tsx
 * <Container fullWidth padding="lg">Full width content</Container>
 * ```
 *
 * @example
 * // Without centering
 * ```tsx
 * <Container centered={false}>Left-aligned content</Container>
 * ```
 *
 * @example
 * // With accessibility attributes
 * ```tsx
 * <Container role="region" aria-label="Main content">
 *   Content
 * </Container>
 * ```
 */
export const Container = ContainerMemo as unknown as ContainerComponent & { displayName: string };
