// src/shared/ui/Code/ui/CodeInlineUi.tsx

import { classNames } from '@/shared/lib/utils/classNames';
import { mergeRefs } from '@/shared/lib/utils/mergeRefs';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { cloneElement, forwardRef, isValidElement, memo, useCallback, useMemo } from 'react';
import type { CodeInlineProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { CodeSkeleton } from './CodeSkeleton/CodeSkeleton';
import styles from './CodeInlineUi.module.scss';

const INTERACTIVE_ELEMENTS = ['a', 'button', 'input', 'select', 'textarea'] as const;

const isInteractiveElement = (type: unknown, props?: Record<string, unknown>): boolean => {
  if (typeof type !== 'string' || !(INTERACTIVE_ELEMENTS as readonly string[]).includes(type)) {
    return false;
  }

  if (type === 'a' && props !== undefined) {
    return typeof props.href === 'string';
  }

  return true;
};

export interface CodeInlineUiProps extends CodeInlineProps {
  isCopied?: boolean;
  onCopy?: () => void;
  onKeyDown?: (event: React.KeyboardEvent) => void;
  ariaLabel?: string;
  className?: string;
  /** Показывать скелетон загрузки */
  skeleton?: boolean;
}

/**
 * CodeInline UI Component
 * Inline variant for displaying code.
 * Поддерживает размеры sm/md/lg, copyable-режим с визуальным индикатором,
 * skeleton-режим для состояния загрузки и доступностью (tabIndex, role, aria-label, Enter/Space).
 */
export const CodeInlineUi = memo(
  forwardRef<HTMLElement, CodeInlineUiProps>(
    (
      {
        children,
        size = CODE_DEFAULTS.size,
        copyable = CODE_DEFAULTS.copyable,
        isCopied = false,
        onCopy,
        onKeyDown,
        ariaLabel,
        className,
        disabled = CODE_DEFAULTS.disabled,
        skeleton = false,
        asChild = false,
      },
      ref
    ) => {
      const { t } = useLanguage();
      const copyEnabled = copyable && !disabled;

      const handleClick = useCallback(() => {
        if (copyEnabled) {
          onCopy?.();
        }
      }, [copyEnabled, onCopy]);

      const child = asChild && isValidElement(children) ? (children as React.ReactElement) : null;
      const childProps = child ? (child.props as Record<string, unknown>) : undefined;
      // React 19: ref is a regular prop; reading child.ref triggers the element.ref deprecation warning.
      const childRef = childProps?.ref as React.Ref<HTMLElement> | undefined;
      const mergedRef = useMemo(
        () => mergeRefs(childRef ?? null, ref as React.Ref<HTMLElement>),
        [childRef, ref]
      );

      if (skeleton) {
        return <CodeSkeleton variant="inline" size={size} className={className} />;
      }

      const codeClassName = classNames(
        styles.code,
        styles[size],
        copyEnabled && styles.copyable,
        isCopied && styles.copied,
        className
      );

      // asChild: клонируем единственного дочернего ReactElement (Radix Slot pattern),
      // КОМПОНУЕМ (не перезаписываем) обработчики и ref ребёнка с логикой копирования —
      // иначе интерактивный дочерний элемент теряет свои onClick/onKeyDown/ref.
      if (asChild) {
        if (!child || !childProps) {
          return null;
        }
        const childOnClick = childProps.onClick as ((e: React.MouseEvent) => void) | undefined;
        const childOnKeyDown = childProps.onKeyDown as
          ((e: React.KeyboardEvent) => void) | undefined;
        const interactive = isInteractiveElement(child.type, childProps);
        const childAriaLabel =
          typeof childProps['aria-label'] === 'string' ? childProps['aria-label'] : undefined;

        const mergedProps: Record<string, unknown> = {
          className: classNames(codeClassName, childProps.className as string | undefined),
          onClick: (e: React.MouseEvent) => {
            childOnClick?.(e);
            if (copyEnabled && !e.defaultPrevented) {
              handleClick();
            }
          },
          'data-testid': 'code-inline',
          'data-size': size,
          'data-variant': 'inline',
          ref: mergedRef,
        };

        if (childOnKeyDown || (copyEnabled && !interactive && onKeyDown)) {
          mergedProps.onKeyDown = (e: React.KeyboardEvent) => {
            childOnKeyDown?.(e);
            if (copyEnabled && !interactive && !e.defaultPrevented) {
              onKeyDown?.(e);
            }
          };
        }

        if (copyEnabled && !interactive) {
          if (childProps.role === undefined) {
            mergedProps.role = 'button';
          }
          if (childProps.tabIndex === undefined) {
            mergedProps.tabIndex = 0;
          }
        }

        const effectiveAriaLabel =
          ariaLabel ?? childAriaLabel ?? (copyEnabled ? t('clickToCopy') : undefined);

        if (effectiveAriaLabel !== undefined) {
          mergedProps['aria-label'] = effectiveAriaLabel;
        }

        return cloneElement(child, mergedProps) as React.ReactElement;
      }

      return (
        <code
          ref={ref}
          className={codeClassName}
          onClick={copyEnabled ? handleClick : undefined}
          onKeyDown={copyEnabled ? onKeyDown : undefined}
          tabIndex={copyEnabled ? 0 : undefined}
          role={copyEnabled ? 'button' : undefined}
          aria-label={ariaLabel ?? (copyEnabled ? t('clickToCopy') : undefined)}
          data-testid="code-inline"
          data-size={size}
          data-variant="inline"
        >
          {children}
        </code>
      );
    }
  )
);

CodeInlineUi.displayName = 'CodeInlineUi';
