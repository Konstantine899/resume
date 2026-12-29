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
  /** Внутренний ref на корневой элемент для чтения DOM-текста при копировании */
  contentRef?: React.Ref<HTMLElement>;
}

/**
 * CodeInline UI Component
 * Inline variant for displaying code.
 * Поддерживает размеры sm/md/lg, copyable-режим с визуальным индикатором,
 * skeleton-режим для состояния загрузки и доступностью (tabIndex, role, aria-label, Enter/Space).
 *
 * Контракт `onKeyDown`: внешний обработчик получает каждый keydown на корне
 * (включая не-активационные клавиши и состояния `copyable=false`/`disabled`,
 * а в asChild-режиме — после обработчика дочернего элемента), если событие не было
 * отменено ранее через `preventDefault()`. Enter/Space активируют копирование
 * только при активном копировании и неотменённом событии.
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
        contentRef,
      },
      ref
    ) => {
      const { t } = useLanguage();
      const copyEnabled = copyable && !disabled;

      const handleClick = () => onCopy?.();

      /**
       * Единый обработчик keydown для корня и asChild-ветки.
       *
       * Порядок (один явный handler):
       * 1. childOnKeyDown (только asChild) → внешний `onKeyDown` prop → активация копирования.
       * 2. Внешний `onKeyDown` вызывается для КАЖДОГО keydown на корне — включая
       *    не-активационные клавиши, `copyable=false`/`disabled` и интерактивный
       *    asChild-ребёнок.
       * 3. Если более ранний обработчик вызвал `event.preventDefault()`, цепочка
       *    останавливается (стандартный приоритет отмены).
       * 4. Активация Enter/Space возможна только при активном копировании
       *    (`canActivateCopy`; для интерактивного asChild-ребёнка отключена) и
       *    неотменённом событии: тогда вызываются `preventDefault()` и `onCopy()`.
       */
      const handleKeyDown = (
        event: React.KeyboardEvent,
        options?: {
          childOnKeyDown?: (event: React.KeyboardEvent) => void;
          canActivateCopy?: boolean;
        }
      ) => {
        options?.childOnKeyDown?.(event);
        if (event.defaultPrevented) return;
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        const canActivateCopy = options?.canActivateCopy ?? copyEnabled;
        if (!canActivateCopy) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onCopy?.();
      };

      const child = asChild && isValidElement(children) ? (children as React.ReactElement) : null;
      const childProps = child?.props as Record<string, unknown> | undefined;
      // React 19: ref is a regular prop; reading child.ref triggers the element.ref deprecation warning.
      const childRef = childProps?.ref as React.Ref<HTMLElement>;
      const rootRef = useMemo(
        () => mergeRefs<HTMLElement>(ref as React.Ref<HTMLElement>, contentRef ?? null),
        [ref, contentRef]
      );
      const mergedRef = useMemo(
        () => mergeRefs<HTMLElement>(childRef, ref as React.Ref<HTMLElement>, contentRef ?? null),
        [childRef, ref, contentRef]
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
          onKeyDown: (e: React.KeyboardEvent) =>
            handleKeyDown(e, {
              childOnKeyDown,
              canActivateCopy: copyableChild,
            }),
          ...dataProps,
          ref: mergedRef,
        };

        if (copyableChild) {
          if (childProps.role === undefined) {
            mergedProps.role = 'button';
          }
          if (childProps.tabIndex === undefined) {
            mergedProps.tabIndex = 0;
          }
        }

        // Fallback copy label only when copy is actually active on the child;
        // interactive children keep their own accessible name.
        const ariaLabelText =
          ariaLabel ??
          (typeof childProps['aria-label'] === 'string' ? childProps['aria-label'] : undefined) ??
          (copyableChild ? copyAriaLabel : undefined);

        if (ariaLabelText !== undefined) {
          mergedProps['aria-label'] = ariaLabelText;
        }

        return cloneElement(child, mergedProps) as React.ReactElement;
      }

      const interactiveProps: React.HTMLAttributes<HTMLElement> = {
        ...(copyEnabled ? { onClick: handleClick, tabIndex: 0, role: 'button' } : {}),
        onKeyDown: handleKeyDown,
      };

      return (
        <code
          ref={rootRef}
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
