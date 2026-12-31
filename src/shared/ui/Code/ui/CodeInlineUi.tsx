// src/shared/ui/Code/ui/CodeInlineUi.tsx

import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { Check } from 'lucide-react';
import { Children, cloneElement, Fragment, isValidElement, memo, useId, useMemo } from 'react';
import type { CodeInlineProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { omitProps } from '../lib/utils/omitProps';
import { CodeSkeleton } from './CodeSkeleton/CodeSkeleton';
import styles from './CodeInlineUi.module.scss';

const INTERACTIVE_ELEMENTS: readonly string[] = [
  'a',
  'area',
  'audio',
  'button',
  'details',
  'embed',
  'iframe',
  'input',
  'object',
  'select',
  'summary',
  'textarea',
  'video',
];

const INTERACTIVE_ROLES: ReadonlySet<string> = new Set([
  'button',
  'checkbox',
  'combobox',
  'link',
  'listbox',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'scrollbar',
  'searchbox',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'textbox',
  'treeitem',
]);

const isContentEditableValue = (value: unknown): boolean =>
  value === true || value === '' || value === 'true' || value === 'plaintext-only';

const hasInteractiveRole = (role: unknown): boolean => {
  if (typeof role !== 'string') return false;
  const firstRole = role.trim().toLowerCase().split(/\s+/)[0];
  return firstRole !== undefined && INTERACTIVE_ROLES.has(firstRole);
};

/**
 * Явный целочисленный `tabIndex` (число или целочисленная строка) делает элемент
 * интерактивным независимо от знака: отрицательный `tabIndex` (например `-1`)
 * означает программно управляемый, но всё же интерактивный/focus-target узел,
 * поэтому copy-контракт на него не навязывается. Нецелочисленные и нечисловые
 * строки (`"1.5"`, `"1e2"`, `"0x10"`, `"abc"`) отклоняются.
 */
const hasExplicitTabIndex = (value: unknown): boolean => {
  if (typeof value === 'number') return Number.isInteger(value);
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return false;
  return Number.isInteger(Number(trimmed));
};

/**
 * Явные интерактивные props кастомного компонента: ссылка (`href`) или
 * обработчик клика (`onClick`). Рендер-DOM кастомного компонента недоступен,
 * поэтому интерактивность выводится из этих явных props.
 */
const hasInteractiveCustomProps = (props?: Record<string, unknown>): boolean =>
  (props?.href !== undefined && props?.href !== null) || typeof props?.onClick === 'function';

const isInteractiveElement = (type: unknown, props?: Record<string, unknown>): boolean => {
  const contentEditable = props?.contentEditable ?? props?.['contenteditable'];
  if (isContentEditableValue(contentEditable)) return true;
  if (hasInteractiveRole(props?.role)) return true;
  if (hasExplicitTabIndex(props?.tabIndex)) return true;
  if (typeof type !== 'string') return hasInteractiveCustomProps(props);
  if (!INTERACTIVE_ELEMENTS.includes(type)) return false;
  if (type === 'audio' || type === 'video') {
    return props?.controls !== undefined && props.controls !== false;
  }
  if (type === 'a' || type === 'area') {
    return props?.href !== undefined && props.href !== null;
  }
  return true;
};

const containsInteractiveElement = (node: React.ReactNode): boolean => {
  if (Array.isArray(node)) return node.some(containsInteractiveElement);
  if (!isValidElement(node)) return false;
  const props = node.props as Record<string, unknown>;
  if (isInteractiveElement(node.type, props)) return true;
  return containsInteractiveElement(props.children as React.ReactNode);
};

const isReactElementWithProps = (
  node: React.ReactNode
): node is React.ReactElement<Record<string, unknown>> => isValidElement(node);

const isMouseEventHandler = (
  value: unknown
): value is (event: React.MouseEvent<HTMLElement>) => void => typeof value === 'function';

const isKeyboardEventHandler = (
  value: unknown
): value is (event: React.KeyboardEvent<HTMLElement>) => void => typeof value === 'function';

const isElementRef = (value: unknown): value is React.Ref<HTMLElement> =>
  typeof value === 'function' ||
  (typeof value === 'object' && value !== null && 'current' in value);

/** Склеивает пробел-разделённые ID, отбрасывая пустые и дубликаты. */
const joinIds = (...values: Array<string | undefined>): string | undefined => {
  const ids = values
    .flatMap((value) => (typeof value === 'string' ? value.split(/\s+/) : []))
    .filter((id) => id.length > 0);
  if (ids.length === 0) return undefined;
  return Array.from(new Set(ids)).join(' ');
};

/** Общие data-* стилевые хуки для обычного inline-рендера и неинтерактивного asChild. */
const dataPropsFor = (size: CodeInlineUiProps['size']): Record<string, string> => ({
  'data-size': size ?? CODE_DEFAULTS.size,
  'data-variant': 'inline',
});

const CODE_INLINE_UI_OMIT_KEYS = ['onCopyResult', 'copyTimeout'] as const;

export interface CodeInlineUiProps extends CodeInlineProps {
  isCopied?: boolean;
  isError?: boolean;
  isCopying?: boolean;
  /** Внутренний ref на корневой элемент для чтения DOM-текста при копировании */
  contentRef?: React.Ref<HTMLElement>;
}

/**
 * CodeInline UI Component
 * Inline variant for displaying code.
 * Поддерживает размеры sm/md/lg, copyable-режим с визуальным индикатором,
 * skeleton-режим для состояния загрузки и доступность:
 * - accessible name = текст кода; `aria-label` применяется только если передан явный `ariaLabel`;
 * - copyable элемент получает визуально скрытое описание `clickToCopy` через
 *   `aria-describedby` (существующий `aria-describedby` нативного rest-prop или
 *   дочернего элемента сохраняется и объединяется); disabled/non-copyable
 *   элементы подсказку не получают;
 * - интерактивность определяется у корня и рекурсивно у всех потомков:
 *   нативные контролы (`a[href]`, `area[href]`, `button`, `input`, `select`,
 *   `textarea`, `summary`, `details`, `audio/video[controls]`, `iframe`,
 *   `object`, `embed`), contentEditable, интерактивные ARIA-роли (`button`,
 *   `link` и т.п.) и явный целочисленный `tabIndex` любого знака (включая
 *   отрицательный, например `-1`). Если интерактивный элемент найден
 *   внутри обычного inline-рендера, компонент рендерит безопасный `<code>`
 *   без copy-`role`/`tabIndex`/click/keydown-активации/описания/status;
 * - в asChild интерактивный корневой или вложенный элемент не участвует в
 *   копировании: клик не копирует, не добавляются `role="button"`, `tabIndex`,
 *   copy-подсказка/`role="status"`, Code-injected `data-size`/`data-variant`, а
 *   также Code-owned визуальные классы (`styles.code`, размер,
 *   copyable/copied/error) — мержатся только consumer `className` и
 *   собственный `className` дочернего элемента; сохраняются
 *   нативные/дочерние поведение, `data-testid`, child-owned и consumer rest
 *   `data-*`, проброс keydown; неинтерактивные asChild-дети сохраняют обычный
 *   copyable-контракт (включая Code-injected `data-size`/`data-variant`).
 *   Если неинтерактивный по эвристике asChild-ребёнок авторит неинтерактивную
 *   ARIA-роль (например `role="group"`, `role="presentation"`), его роль
 *   сохраняется, а copy-контракт всё равно применяется (`tabIndex=0` при
 *   отсутствии, клик и Enter/Space копируют, `aria-describedby=clickToCopy`,
 *   status-регион); авторитетная интерактивная роль (например `role="link"`)
 *   по-прежнему полностью исключает ребёнка из копирования;
 * - состояние копирования объявляется единственным `role="status"` регионом
 *   вне `contentRef`-элемента, чтобы текст статуса не попадал в копируемый текст;
 *   при ошибке статус видимый (текст + error-стили), при успехе — видимая
 *   нецветовая иконка Check + sr-only текст `codeCopied`.
 *
 * Нативные props (`ComponentPropsWithoutRef<'code'>`) пробрасываются на `<code>`
 * (в asChild — на клонируемый дочерний элемент, не перезаписывая его обработчики,
 * ref и aria-атрибуты). Управляемые атрибуты (`role`, `tabIndex`, `aria-label`,
 * `aria-describedby`) задаются компонентом; явный `ariaLabel` имеет приоритет
 * (обрезается по краям; пустая/пробельная строка игнорируется, поэтому в
 * asChild сохраняется `aria-label` дочернего элемента).
 * В asChild дочерний prop считается конфликтующим только когда он определён
 * (`!== undefined`): неопределённые дочерние props не блокируют проброс
 * родительских rest-props, а определённые — побеждают. `data-testid` имеет
 * приоритет child > consumer > component default (`code-inline`): в asChild
 * побеждает `data-testid` дочернего элемента, затем consumer, затем дефолт;
 * вне asChild consumer переопределяет дефолт. Code-injected `data-size`/
 * `data-variant` получают обычный inline-рендер и неинтерактивный asChild;
 * интерактивный asChild их не получает, но сохраняет child/consumer `data-*`.
 *
 * Контракт `onKeyDown`: внешний обработчик получает каждый keydown на корне
 * (включая не-активационные клавиши и состояния `copyable=false`/`disabled`,
 * а в asChild-режиме — после обработчика дочернего элемента), если событие не было
 * отменено ранее через `preventDefault()`. Enter/Space активируют копирование
 * только при активном копировании, неотменённом событии и не-автоповторе:
 * при `event.repeat === true` событие всё равно отменяется через
 * `preventDefault()`, но `onCopy` не вызывается.
 *
 * asChild с кастомным компонентом: компонент обязан пробрасывать props и ref
 * (className, onClick, onKeyDown, aria-*, data-*, ref) на корневой DOM-элемент.
 * Интерактивность кастомного компонента выводится из явных props, а не из
 * отрендеренного DOM: `role` (интерактивная ARIA-роль), целочисленный `tabIndex`
 * любого знака (включая `-1`), `contentEditable`, определённый `href`
 * (`!== undefined` и `!== null`, включая пустую строку) или
 * `onClick`-функция. В development при явных `role`/`tabIndex` пишется
 * предупреждение. Кастомные компоненты без явных интерактивных признаков
 * считаются неинтерактивными и получают copy-контракт. Некорректный
 * asChild-child (не единственный ReactElement, а также `React.Fragment`, который
 * не умеет пробрасывать ref/обработчики/ARIA) возвращает null и в
 * development-режиме пишет `console.warn`.
 */
const CodeInlineUiImpl = (props: CodeInlineUiProps) => {
  const {
    children,
    size = CODE_DEFAULTS.size,
    copyable = CODE_DEFAULTS.copyable,
    isCopied = false,
    isError = false,
    isCopying = false,
    onCopy,
    onKeyDown,
    ariaLabel,
    className,
    disabled = CODE_DEFAULTS.disabled,
    skeleton = CODE_DEFAULTS.skeleton,
    asChild = false,
    contentRef,
    ref,
    ...rest
  } = props;
  const { onClick: restOnClick, 'aria-describedby': restDescribedBy, ...rawRestProps } = rest;
  // Public `Code`-only props already consumed by the hook; strip them from native passthrough.
  const restProps = omitProps(rawRestProps, CODE_INLINE_UI_OMIT_KEYS);
  const { t } = useLanguage();
  const descriptionId = useId();
  const copyEnabled = copyable && !disabled;
  const copyError = isError && !isCopied;
  const isDev = import.meta.env.DEV;
  const resolvedAriaLabel = ariaLabel?.trim() || undefined;
  const hasInteractiveDescendant = useMemo(() => containsInteractiveElement(children), [children]);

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
   *    (`canActivateCopy`; для интерактивного asChild-ребёнка и inline с
   *    интерактивными потомками отключена) и неотменённом событии: тогда
   *    вызываются `preventDefault()` и `onCopy()`.
   * 5. При `event.repeat === true` событие всё равно отменяется через
   *    `preventDefault()`, но `onCopy()` не вызывается.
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
    if (event.repeat) return;
    onCopy?.();
  };

  const childCount = asChild ? Children.count(children) : 0;
  const singleChild =
    asChild && childCount === 1 && isReactElementWithProps(children) ? children : null;
  const isFragmentChild = singleChild?.type === Fragment;
  const child = singleChild && !isFragmentChild ? singleChild : null;
  const childProps = child?.props;
  // React 19: ref is a regular prop; reading child.ref triggers the element.ref deprecation warning.
  const rawChildRef = childProps?.ref;
  const childRef = isElementRef(rawChildRef) ? rawChildRef : undefined;
  const rootRef = useMergeRefs<HTMLElement>(ref ?? null, contentRef ?? null);
  const mergedRef = useMergeRefs<HTMLElement>(childRef ?? null, ref ?? null, contentRef ?? null);

  if (skeleton) {
    return (
      <CodeSkeleton
        variant="inline"
        size={size}
        className={className}
        ref={rootRef}
        {...restProps}
      />
    );
  }

  const consumerTestId = (restProps as Record<string, unknown>)['data-testid'];
  const testId = typeof consumerTestId === 'string' ? consumerTestId : 'code-inline';
  const dataProps = {
    'data-testid': testId,
    ...dataPropsFor(size),
  };
  const buildClassName = (copyActive: boolean, extraClassName?: string) =>
    classNames(
      styles.code,
      styles[size],
      copyActive && styles.copyable,
      copyActive && isCopied && styles.copied,
      copyActive && copyError && styles.error,
      className,
      extraClassName
    );
  const renderStatus = () => {
    const statusClassName = copyError
      ? styles.statusError
      : isCopied
        ? styles.statusSuccess
        : styles.srOnly;
    return (
      <span role="status" aria-live="polite" className={statusClassName}>
        {isCopied ? (
          <>
            <Check aria-hidden="true" focusable="false" className={styles.statusIcon} />
            <span className={styles.srOnly}>{t('codeCopied')}</span>
          </>
        ) : copyError ? (
          t('codeCopyFailed')
        ) : (
          ''
        )}
      </span>
    );
  };

  // asChild: клонируем единственного дочернего ReactElement (Radix Slot pattern),
  // КОМПОНУЕМ (не перезаписываем) обработчики и ref ребёнка с логикой копирования —
  // иначе интерактивный дочерний элемент теряет свои onClick/onKeyDown/ref.
  if (asChild) {
    if (!child || !childProps) {
      if (isDev) {
        const reason =
          childCount === 0
            ? 'no children'
            : childCount > 1
              ? 'multiple children'
              : isFragmentChild
                ? 'a Fragment child'
                : 'a non-element child';
        // eslint-disable-next-line no-console
        console.warn(
          `[CodeInlineUi] asChild requires exactly one React element child (received ${reason}).`
        );
      }
      return null;
    }
    const isCustomComponentChild = typeof child.type !== 'string';
    if (
      isCustomComponentChild &&
      (childProps.role !== undefined || childProps.tabIndex !== undefined) &&
      isDev
    ) {
      // eslint-disable-next-line no-console
      console.warn(
        '[CodeInlineUi] asChild custom component supplies role/tabIndex; interactivity is inferred from explicit props (role/tabIndex/href/onClick), not from its rendered DOM.'
      );
    }
    const childOnClick = isMouseEventHandler(childProps.onClick) ? childProps.onClick : undefined;
    const childOnKeyDown = isKeyboardEventHandler(childProps.onKeyDown)
      ? childProps.onKeyDown
      : undefined;
    const interactiveChild = hasInteractiveDescendant;
    const copyableChild = copyEnabled && !interactiveChild;
    const childClassName =
      typeof childProps.className === 'string' ? childProps.className : undefined;
    const childDataProps = Object.fromEntries(
      Object.entries(childProps).filter(
        ([key, value]) => key.startsWith('data-') && value !== undefined
      )
    ) as Record<string, unknown>;
    // Component-level native rest must not overwrite defined child props; an
    // explicitly undefined child prop is not a conflict and keeps parent rest.
    const childDefinedKeys = new Set(
      Object.keys(childProps).filter((key) => childProps[key] !== undefined)
    );
    const forwardedRestProps = Object.fromEntries(
      Object.entries(restProps).filter(([key]) => !childDefinedKeys.has(key))
    ) as Record<string, unknown>;
    // Interactive asChild children keep native control styling: only consumer and
    // child classNames are merged, without Code-owned visual base/size/state classes.
    const childMergedClassName = interactiveChild
      ? classNames(className, childClassName)
      : buildClassName(copyableChild, childClassName);

    const asChildDataProps = interactiveChild ? { 'data-testid': testId } : dataProps;
    const mergedProps: Record<string, unknown> = {
      ...forwardedRestProps,
      className: childMergedClassName,
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        childOnClick?.(e);
        restOnClick?.(e);
        if (copyableChild && !e.defaultPrevented) {
          onCopy?.();
        }
      },
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) =>
        handleKeyDown(e, {
          childOnKeyDown,
          canActivateCopy: copyableChild,
        }),
      ...asChildDataProps,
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
      if (isCopying && childProps['aria-busy'] === undefined) {
        mergedProps['aria-busy'] = true;
      }
    }

    const childDescribedBy =
      typeof childProps['aria-describedby'] === 'string' ? childProps['aria-describedby'] : '';
    const describedBy = joinIds(
      childDescribedBy,
      restDescribedBy,
      copyableChild ? descriptionId : undefined
    );
    if (describedBy !== undefined) {
      mergedProps['aria-describedby'] = describedBy;
    }

    // Explicit (trimmed, non-empty) aria-label overrides the child's label; otherwise the
    // child keeps its own accessible name (code text) and gets the hidden description instead.
    if (resolvedAriaLabel !== undefined) {
      mergedProps['aria-label'] = resolvedAriaLabel;
    }

    return (
      <>
        {cloneElement(child, mergedProps)}
        {copyableChild && (
          <span id={descriptionId} className={styles.srOnly}>
            {t('clickToCopy')}
          </span>
        )}
        {copyableChild && renderStatus()}
      </>
    );
  }

  const canCopy = copyEnabled && !hasInteractiveDescendant;
  const codeClassName = buildClassName(canCopy);
  const handleRootClick = (event: React.MouseEvent<HTMLElement>) => {
    restOnClick?.(event);
    if (canCopy && !event.defaultPrevented) {
      onCopy?.();
    }
  };
  const describedBy = joinIds(restDescribedBy, canCopy ? descriptionId : undefined);

  const interactiveProps: React.HTMLAttributes<HTMLElement> = {
    ...(canCopy ? { tabIndex: 0, role: 'button' } : {}),
    ...((canCopy || restOnClick) && { onClick: handleRootClick }),
    onKeyDown: (event) => handleKeyDown(event, { canActivateCopy: canCopy }),
  };

  return (
    <>
      <code
        {...restProps}
        ref={rootRef}
        className={codeClassName}
        {...interactiveProps}
        aria-label={resolvedAriaLabel}
        aria-describedby={describedBy}
        aria-busy={canCopy && isCopying ? true : undefined}
        {...dataProps}
      >
        {children}
      </code>
      {canCopy && (
        <span id={descriptionId} className={styles.srOnly}>
          {t('clickToCopy')}
        </span>
      )}
      {canCopy && renderStatus()}
    </>
  );
};

export const CodeInlineUi = memo(CodeInlineUiImpl);

CodeInlineUi.displayName = 'CodeInlineUi';
