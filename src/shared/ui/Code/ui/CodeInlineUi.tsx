// src/shared/ui/Code/ui/CodeInlineUi.tsx

import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { cloneElement, forwardRef, isValidElement, memo, useId } from 'react';
import type { CodeInlineProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { CodeSkeleton } from './CodeSkeleton/CodeSkeleton';
import styles from './CodeInlineUi.module.scss';

const INTERACTIVE_ELEMENTS: readonly string[] = [
  'a',
  'button',
  'input',
  'select',
  'summary',
  'textarea',
];

const isContentEditableValue = (value: unknown): boolean =>
  value === true || value === '' || value === 'true' || value === 'plaintext-only';

const isInteractiveElement = (type: unknown, props?: Record<string, unknown>): boolean => {
  const contentEditable = props?.contentEditable ?? props?.['contenteditable'];
  if (isContentEditableValue(contentEditable)) return true;
  if (typeof type !== 'string') return false;
  if (type === 'audio' || type === 'video') return Boolean(props?.controls);
  if (!INTERACTIVE_ELEMENTS.includes(type)) return false;
  if (type === 'a') return props === undefined || typeof props.href === 'string';
  return true;
};

export interface CodeInlineUiProps extends CodeInlineProps {
  isCopied?: boolean;
  isError?: boolean;
  onCopy?: () => void;
  /** Показывать скелетон загрузки */
  skeleton?: boolean;
  /** Внутренний ref на корневой элемент для чтения DOM-текста при копировании */
  contentRef?: React.Ref<HTMLElement>;
}

/**
 * CodeInline UI Component
 * Inline variant for displaying code.
 * Поддерживает размеры sm/md/lg, copyable-режим с визуальным индикатором,
 * skeleton-режим для состояния загрузки и доступность:
 * - accessible name = текст кода; `aria-label` применяется только если передан явно;
 * - copyable элемент получает визуально скрытое описание `clickToCopy` через
 *   `aria-describedby` (существующий `aria-describedby` дочернего элемента
 *   сохраняется и объединяется); в asChild это распространяется и на интерактивные
 *   дочерние элементы, которым при этом не навязываются role/tabIndex и
 *   keyboard-активация копирования; disabled/non-copyable элементы подсказку не получают;
 * - состояние копирования объявляется единственным `role="status"` регионом
 *   вне `contentRef`-элемента, чтобы текст статуса не попадал в копируемый текст;
 *   при ошибке статус видимый (текст + error-стили), при успехе — sr-only.
 *
 * Контракт `onKeyDown`: внешний обработчик получает каждый keydown на корне
 * (включая не-активационные клавиши и состояния `copyable=false`/`disabled`,
 * а в asChild-режиме — после обработчика дочернего элемента), если событие не было
 * отменено ранее через `preventDefault()`. Enter/Space активируют копирование
 * только при активном копировании и неотменённом событии.
 *
 * asChild с кастомным компонентом: компонент обязан пробрасывать props и ref
 * (className, onClick, onKeyDown, aria-*, data-*, ref) на корневой DOM-элемент.
 * Кастомные компоненты не инспектируются на интерактивность; чтобы отказаться
 * от автоматических role/tabIndex, задайте их явно в props дочернего элемента.
 */
export const CodeInlineUi = memo(
  forwardRef<HTMLElement, CodeInlineUiProps>(
    (
      {
        children,
        size = CODE_DEFAULTS.size,
        copyable = CODE_DEFAULTS.copyable,
        isCopied = false,
        isError = false,
        onCopy,
        onKeyDown,
        ariaLabel,
        className,
        disabled = CODE_DEFAULTS.disabled,
        skeleton = CODE_DEFAULTS.skeleton,
        asChild = false,
        contentRef,
      },
      ref
    ) => {
      const { t } = useLanguage();
      const descriptionId = useId();
      const copyEnabled = copyable && !disabled;
      const copyError = isError && !isCopied;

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
        event: React.KeyboardEvent<HTMLElement>,
        options?: {
          childOnKeyDown?: (event: React.KeyboardEvent<HTMLElement>) => void;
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
      const rootRef = useMergeRefs<HTMLElement>(ref as React.Ref<HTMLElement>, contentRef ?? null);
      const mergedRef = useMergeRefs<HTMLElement>(
        childRef,
        ref as React.Ref<HTMLElement>,
        contentRef ?? null
      );

      if (skeleton) {
        return <CodeSkeleton variant="inline" size={size} className={className} />;
      }

      const baseClassName = classNames(
        styles.code,
        styles[size],
        copyEnabled && styles.copyable,
        isCopied && styles.copied,
        copyError && styles.error
      );
      const codeClassName = classNames(baseClassName, className);
      const dataProps = {
        'data-testid': 'code-inline',
        'data-size': size,
        'data-variant': 'inline',
      };
      const statusNode = copyEnabled ? (
        <span
          role="status"
          aria-live="polite"
          className={copyError ? styles.statusError : styles.srOnly}
        >
          {isCopied ? t('codeCopied') : copyError ? t('codeCopyFailed') : ''}
        </span>
      ) : null;

      // asChild: клонируем единственного дочернего ReactElement (Radix Slot pattern),
      // КОМПОНУЕМ (не перезаписываем) обработчики и ref ребёнка с логикой копирования —
      // иначе интерактивный дочерний элемент теряет свои onClick/onKeyDown/ref.
      if (asChild) {
        if (!child || !childProps) {
          return null;
        }
        const childOnClick = childProps.onClick as ((e: React.MouseEvent) => void) | undefined;
        const childOnKeyDown = childProps.onKeyDown as
          ((e: React.KeyboardEvent<HTMLElement>) => void) | undefined;
        const copyableChild = copyEnabled && !isInteractiveElement(child.type, childProps);
        const childDataProps = Object.fromEntries(
          Object.entries(childProps).filter(
            ([key, value]) => key.startsWith('data-') && value !== undefined
          )
        ) as Record<string, unknown>;

        const mergedProps: Record<string, unknown> = {
          className: classNames(codeClassName, childProps.className as string | undefined),
          onClick: (e: React.MouseEvent) => {
            childOnClick?.(e);
            if (copyEnabled && !e.defaultPrevented) {
              handleClick();
            }
          },
          onKeyDown: (e: React.KeyboardEvent<HTMLElement>) =>
            handleKeyDown(e, {
              childOnKeyDown,
              canActivateCopy: copyableChild,
            }),
          ...dataProps,
          ...childDataProps,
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

        if (copyEnabled) {
          const childDescribedBy =
            typeof childProps['aria-describedby'] === 'string'
              ? childProps['aria-describedby'].trim()
              : '';
          mergedProps['aria-describedby'] = childDescribedBy
            ? `${childDescribedBy} ${descriptionId}`
            : descriptionId;
        }

        // Explicit aria-label overrides the child's label; otherwise the child keeps its own
        // accessible name (code text) and gets the hidden description instead.
        if (ariaLabel !== undefined) {
          mergedProps['aria-label'] = ariaLabel;
        }

        return (
          <>
            {cloneElement(child, mergedProps) as React.ReactElement}
            {copyEnabled && (
              <span id={descriptionId} className={styles.srOnly}>
                {t('clickToCopy')}
              </span>
            )}
            {statusNode}
          </>
        );
      }

      const interactiveProps: React.HTMLAttributes<HTMLElement> = {
        ...(copyEnabled ? { onClick: handleClick, tabIndex: 0, role: 'button' } : {}),
        onKeyDown: handleKeyDown,
      };

      return (
        <>
          <code
            ref={rootRef}
            className={codeClassName}
            {...interactiveProps}
            aria-label={ariaLabel}
            aria-describedby={copyEnabled ? descriptionId : undefined}
            {...dataProps}
          >
            {children}
          </code>
          {copyEnabled && (
            <span id={descriptionId} className={styles.srOnly}>
              {t('clickToCopy')}
            </span>
          )}
          {statusNode}
        </>
      );
    }
  )
);

CodeInlineUi.displayName = 'CodeInlineUi';
