// src/shared/ui/Code/ui/CodeInlineUi.tsx

import { classNames } from '@/shared/lib/utils/classNames';
import { mergeRefs } from '@/shared/lib/utils/mergeRefs';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { cloneElement, forwardRef, isValidElement, memo, useMemo } from 'react';
import type { CodeInlineProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { CodeSkeleton } from './CodeSkeleton/CodeSkeleton';
import styles from './CodeInlineUi.module.scss';

const INTERACTIVE_ELEMENTS: readonly string[] = ['a', 'button', 'input', 'select', 'textarea'];

const isInteractiveElement = (type: unknown, props?: Record<string, unknown>): boolean =>
  typeof type === 'string' &&
  INTERACTIVE_ELEMENTS.includes(type) &&
  (type !== 'a' || props === undefined || typeof props.href === 'string');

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

      const handleClick = () => onCopy?.();

      const child = asChild && isValidElement(children) ? (children as React.ReactElement) : null;
      const childProps = child?.props as Record<string, unknown> | undefined;
      // React 19: ref is a regular prop; reading child.ref triggers the element.ref deprecation warning.
      const childRef = childProps?.ref as React.Ref<HTMLElement>;
      const mergedRef = useMemo(
        () => mergeRefs(childRef, ref as React.Ref<HTMLElement>),
        [childRef, ref]
      );

      if (skeleton) {
        return <CodeSkeleton variant="inline" size={size} className={className} />;
      }

      const copyAriaLabel = copyEnabled ? t('clickToCopy') : undefined;
      const codeClassName = classNames(
        styles.code,
        styles[size],
        copyEnabled && styles.copyable,
        isCopied && styles.copied,
        className
      );
      const dataProps = {
        'data-testid': 'code-inline',
        'data-size': size,
        'data-variant': 'inline',
      };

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
        const copyableChild = copyEnabled && !isInteractiveElement(child.type, childProps);

        const mergedProps: Record<string, unknown> = {
          className: classNames(codeClassName, childProps.className as string | undefined),
          onClick: (e: React.MouseEvent) => {
            childOnClick?.(e);
            if (copyEnabled && !e.defaultPrevented) {
              handleClick();
            }
          },
          ...dataProps,
          ref: mergedRef,
        };

        if (childOnKeyDown || (copyableChild && onKeyDown)) {
          mergedProps.onKeyDown = (e: React.KeyboardEvent) => {
            childOnKeyDown?.(e);
            if (copyableChild && !e.defaultPrevented) {
              onKeyDown?.(e);
            }
          };
        }

        if (copyableChild) {
          if (childProps.role === undefined) {
            mergedProps.role = 'button';
          }
          if (childProps.tabIndex === undefined) {
            mergedProps.tabIndex = 0;
          }
        }

        const ariaLabelText =
          ariaLabel ??
          (typeof childProps['aria-label'] === 'string' ? childProps['aria-label'] : undefined) ??
          copyAriaLabel;

        if (ariaLabelText !== undefined) {
          mergedProps['aria-label'] = ariaLabelText;
        }

        return cloneElement(child, mergedProps) as React.ReactElement;
      }

      const interactiveProps: React.HTMLAttributes<HTMLElement> = copyEnabled
        ? { onClick: handleClick, onKeyDown, tabIndex: 0, role: 'button' }
        : {};

      return (
        <code
          ref={ref}
          className={codeClassName}
          {...interactiveProps}
          aria-label={ariaLabel ?? copyAriaLabel}
          {...dataProps}
        >
          {children}
        </code>
      );
    }
  )
);

CodeInlineUi.displayName = 'CodeInlineUi';
