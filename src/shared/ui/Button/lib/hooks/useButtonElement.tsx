// ============================================
// useButtonElement Hook — shared root/asChild rendering for Button components
// ============================================

import React, { cloneElement } from 'react';
import type { ForwardedRef, KeyboardEventHandler, MouseEventHandler, ReactNode } from 'react';
import { sanitizeHref } from '@/shared/lib/utils';
import { classNames } from '@/shared/lib/utils/classNames';
import type {
  ButtonColorScheme,
  ButtonSize,
  ButtonVariant,
  LoadingVariant,
} from '../../model/types';
import { getAsChildElement } from '../utils/getAsChildElement';
import { isInteractiveElement, mergeAsChildProps } from '../utils/mergeAsChildProps';
import { useButton } from './useButton';
import buttonStyles from '../../ui/Button/Button.module.scss';

interface ButtonElementProps {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  colorScheme?: ButtonColorScheme;
  onClick?: MouseEventHandler;
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  fullWidth?: boolean;
  loading?: boolean;
  loadingVariant?: LoadingVariant;
  component?: React.ElementType;
  asChild?: boolean;
  href?: string;
}

/**
 * Options for {@link useButtonElement}.
 */
export interface UseButtonElementOptions<C extends React.ElementType = React.ElementType> {
  ref?: ForwardedRef<React.ComponentRef<C>>;
  /** Component name used in asChild development warnings */
  componentName: string;
  /** Default `data-testid` when the caller does not provide a string override */
  defaultDataTestId: string;
  /** Component CSS module; defaults to Button.module.scss */
  cssModule?: Record<string, string>;
  /** Required accessible label for IconButton; authoritative over rest props */
  ariaLabel?: string;
  /** Overrides the default content wrapper children (ButtonWithIcon/IconButton) */
  content?: ReactNode;
}

/**
 * Shared implementation for Button, ButtonWithIcon and IconButton.
 *
 * @remarks
 * Consolidates prop defaults, `useButton`, `asChild` merging and the polymorphic
 * root element/a11y attribute block. Must be called unconditionally at the top
 * level of a component (icon `useMemo`s stay in the components, also unconditional).
 *
 * @returns Root element, cloned asChild element, or null for invalid asChild children
 */
export const useButtonElement = <C extends React.ElementType = 'button'>(
  rawProps: Record<string, unknown>,
  options: UseButtonElementOptions<C>
): React.ReactElement | null => {
  const { ref, componentName, defaultDataTestId, cssModule } = options;
  const hasAriaLabel = 'ariaLabel' in options;
  const ariaLabel = options.ariaLabel;
  const hasContent = 'content' in options;
  const {
    children,
    variant = 'primary',
    size = 'md',
    colorScheme,
    onClick,
    onKeyDown,
    disabled = false,
    className = '',
    type,
    fullWidth = false,
    loading = false,
    loadingVariant = 'spinner',
    component,
    asChild = false,
    href,
    ...restProps
  } = rawProps as ButtonElementProps;
  const rest = restProps as Record<string, unknown>;
  const styles = cssModule ?? buttonStyles;

  const { buttonClassName, contentClassName, handleClick, handleKeyDown, loader } = useButton({
    variant,
    size,
    colorScheme,
    loading,
    loadingVariant,
    fullWidth,
    disabled,
    className,
    onClick,
    onKeyDown,
    ariaLabel,
    cssModule: styles,
  });

  const isDisabled = disabled || loading;

  // asChild mode: merge props into the single child element instead of rendering own DOM node.
  // React 19 delivers `ref` inside `restProps`, so it is preserved by the spread below.
  if (asChild) {
    const child = getAsChildElement(children, componentName);
    if (!child) {
      return null;
    }

    return cloneElement(child, {
      ...mergeAsChildProps({
        child,
        buttonClassName,
        disabledClassName: styles.disabled,
        dataTestId: defaultDataTestId,
        handleClick,
        handleKeyDown,
        buttonKeyDown: onKeyDown,
        isDisabled,
        loading,
        href,
        extraProps: hasAriaLabel ? { 'aria-label': ariaLabel } : undefined,
        restProps: rest,
      }),
    } as Record<string, unknown>) as React.ReactElement;
  }

  const Tag = component || ('button' as React.ElementType);
  const isButtonElement = Tag === 'button';
  const sanitizedHref = href !== undefined ? sanitizeHref(href) : undefined;
  const interactive = isInteractiveElement(Tag, { href: sanitizedHref });
  const dataTestId =
    typeof rest['data-testid'] === 'string' ? rest['data-testid'] : defaultDataTestId;

  // A11y contract: native interactive elements keep their semantics; non-interactive
  // elements get role/tabIndex/keyboard activation; native disabled only for explicit
  // `disabled` (loading stays focusable); component-owned attrs win over rest props,
  // while data-testid remains caller-overridable.
  return (
    <Tag
      ref={ref as React.Ref<React.ComponentRef<C>>}
      {...rest}
      {...(hasAriaLabel ? { 'aria-label': ariaLabel } : {})}
      role={interactive ? undefined : 'button'}
      tabIndex={interactive ? undefined : 0}
      onClick={handleClick}
      onKeyDown={interactive ? onKeyDown : handleKeyDown}
      className={classNames(buttonClassName, isDisabled && !isButtonElement && styles.disabled)}
      aria-disabled={isDisabled || undefined}
      aria-busy={loading || undefined}
      data-state={loading ? 'loading' : 'idle'}
      data-testid={dataTestId}
      {...(isButtonElement ? { disabled, type: type || 'button' } : {})}
      {...(sanitizedHref !== undefined ? { href: sanitizedHref } : {})}
    >
      {loader}
      <span className={contentClassName}>{hasContent ? options.content : children}</span>
    </Tag>
  ) as React.ReactElement;
};
