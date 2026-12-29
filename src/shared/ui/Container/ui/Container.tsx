// ============================================
// Container Component — polymorphic, uses useContainer hook
// ============================================

import { forwardRef, memo } from 'react';
import type { ElementType, ForwardedRef, ReactElement } from 'react';
import { classNames } from '@/shared/lib/utils/classNames';
import { resolveCssModuleKey } from '@/shared/lib/utils/resolveCssModuleKey';
import type { ContainerProps } from '../model/types';
import { useContainer } from '../lib/hooks/useContainer';
import styles from './Container.module.scss';

/** Public polymorphic signature of Container (generic component + ref). */
type ContainerComponent = <C extends ElementType = 'div'>(props: ContainerProps<C>) => ReactElement;

// Internal looseness: forwardRef cannot be generic, so `ref` is typed
// `ForwardedRef<HTMLElement>`; the public `ContainerProps<C>` ref type is
// restored by the single cast on the exported value.
const ContainerForwardRef = forwardRef(function ContainerImpl<C extends ElementType = 'div'>(
  {
    component,
    size,
    centered,
    className,
    fullWidth,
    padding,
    style: userStyle,
    ...restProps
  }: Omit<ContainerProps<C>, 'ref'>,
  ref: ForwardedRef<HTMLElement>
): ReactElement {
  const {
    resolvedSize,
    resolvedPadding,
    centered: isCentered,
    fullWidth: isFullWidth,
    className: userClassName,
    dataAttrs,
  } = useContainer({
    size,
    centered,
    fullWidth,
    padding,
    className,
  });

  const containerClassName = classNames(
    resolveCssModuleKey(styles, 'container'),
    isFullWidth
      ? resolveCssModuleKey(styles, 'full-width')
      : resolveCssModuleKey(styles, resolvedSize),
    resolveCssModuleKey(styles, `padding-${resolvedPadding}`),
    isCentered && resolveCssModuleKey(styles, 'centered'),
    userClassName
  );

  const Tag = (component || 'div') as ElementType;

  return (
    <Tag {...restProps} ref={ref} className={containerClassName} {...dataAttrs} style={userStyle} />
  );
});

const ContainerMemo = memo(ContainerForwardRef);

ContainerMemo.displayName = 'Container';

/**
 * Container Component — ограничение ширины и центрирование контента
 *
 * @remarks
 * **Important notes:**
 * - Runtime validation runs ONLY in development mode (`process.env.NODE_ENV === 'development'`)
 * - Invalid runtime `size`/`padding` values fall back to defaults (`lg` / `md`)
 * - When `fullWidth={true}`, the size max-width class is skipped (max-width: 100%);
 *   `data-size` still reports the resolved size, and horizontal padding still
 *   follows the `padding` prop
 * - `centered={false}` removes horizontal auto margins
 * - Layout uses CSS-module classes backed by `--container-*` tokens from
 *   `src/app/styles/globals/_theme.scss` (no inline CSS custom properties)
 * - The root `.container` class is `display: block; width: 100%`, so block-level
 *   width/max-width constraints also apply to non-div roots such as `<a>`
 * - Computed attributes (`className`, `data-size`, `data-padding`) are spread
 *   after consumer rest props so duplicate props cannot override them; `style`
 *   is destructured and passed through unchanged (not computed or owned)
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
 * // Full width with padding (the size max-width class is skipped; data-size still reports the size)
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
// React.memo is not generic; this single cast restores the public generic
// `ContainerComponent` signature and its documented `displayName`.
export const Container = ContainerMemo as unknown as ContainerComponent & { displayName: string };
