// ============================================
// Button Component — polymorphic, uses useButton + ButtonLoader
// ============================================

import React from 'react';
import type { ButtonOwnProps, PolymorphicProps } from '../../model/types';
import { useButtonElement } from '../../lib/hooks/useButtonElement';

/**
 * Button Component — базовая текстовая кнопка
 *
 * @example
 * // Basic usage
 * ```tsx
 * <Button variant="primary" size="lg" onClick={handleSubmit}>
 *   Отправить
 * </Button>
 * ```
 *
 * @example
 * // Loading state
 * ```tsx
 * <Button loading>Loading...</Button>
 * ```
 *
 * @example
 * // As a link
 * ```tsx
 * <Button component="a" href="/about">Link</Button>
 * ```
 */
function ButtonImpl<C extends React.ElementType = 'button'>(
  props: PolymorphicProps<C, ButtonOwnProps>,
  ref: React.ForwardedRef<React.ComponentRef<C>>
) {
  return useButtonElement<C>(props as Record<string, unknown>, {
    ref,
    componentName: 'Button',
    defaultDataTestId: 'button',
  });
}

ButtonImpl.displayName = 'Button';

/**
 * Button — text-only button with polymorphic `component` prop support.
 *
 * Defaults to rendering a `<button>` element. Use `component="a"` to render as a link,
 * or any other HTML element / React component.
 */
export const Button = React.memo(
  ButtonImpl as React.FC<PolymorphicProps<React.ElementType, ButtonOwnProps>>
) as <C extends React.ElementType = 'button'>(
  props: PolymorphicProps<C, ButtonOwnProps> & {
    ref?: React.ForwardedRef<React.ComponentRef<C>>;
  }
) => React.ReactElement;
