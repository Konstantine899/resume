import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import { useIsomorphicLayoutEffect } from '@/shared/lib/hooks/useIsomorphicLayoutEffect';
import { Fragment, isValidElement, memo, useMemo, useRef, useState } from 'react';
import type { CodeBlockProps } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import { useCodeCopyState } from '../../lib/hooks/useCodeCopyState';
import { countLines, countTextLines } from '../../lib/utils/countLines';
import { forwardCodeBlockProps } from '../../lib/utils/forwardCodeBlockProps';
import { omitProps } from '../../lib/utils/omitProps';
import { CodeBlockHeader } from '../CodeBlockHeader/CodeBlockHeader';
import { CodeSkeleton } from '../CodeSkeleton/CodeSkeleton';
import styles from './CodeBlock.module.scss';
import { useLanguage } from '@/shared/lib/i18n/hooks';

/**
 * Есть ли в дереве children компонентные элементы (function/class/forwardRef/
 * memo/context и т.п.). Для таких children `countLines(children)` не видит их
 * текст, поэтому начальное значение строк обнуляется до DOM-измерения.
 */
const containsComponentElement = (node: React.ReactNode): boolean => {
  if (Array.isArray(node)) {
    return node.some(containsComponentElement);
  }
  if (!isValidElement(node)) {
    return false;
  }
  const childNode = (node.props as { children?: React.ReactNode }).children;
  if (node.type === Fragment || typeof node.type === 'string') {
    return containsComponentElement(childNode);
  }
  return true;
};

/**
 * Мемоизированная колонка номеров строк: не перерисовывается при изменении
 * copy-состояния родителя (DOM-узлы сохраняют идентичность), пока не изменится count.
 */
const CodeLineNumbers = memo(function CodeLineNumbers({ count }: { count: number }) {
  return (
    <div className={styles.lineNumbers} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.lineNumber}>
          {index + 1}
        </div>
      ))}
    </div>
  );
});

CodeLineNumbers.displayName = 'CodeLineNumbers';

const CODE_BLOCK_UI_OMIT_KEYS = ['onCopyResult', 'copyTimeout'] as const;

export interface CodeBlockUiProps extends CodeBlockProps {
  isCopied?: boolean;
  isError?: boolean;
  isCopying?: boolean;
  /** Внутренний ref на `<code>` для чтения DOM-текста при копировании */
  contentRef?: React.Ref<HTMLElement>;
}

/**
 * CodeBlock UI Component
 * Block variant для отображения кода с header и опциональной нумерацией строк.
 *
 * - `tabIndex=0` выставляется на фактический скроллер `.blockContent` только
 *   когда контент реально скроллится
 *   (`scrollHeight > clientHeight || scrollWidth > clientWidth`); обновляется
 *   через guarded `ResizeObserver` и guarded `MutationObserver` (один эффект
 *   следит за размерами и внутренними DOM-мутациями контента);
 * - корневой контейнер получает landmark `role="region"` + `aria-label`
 *   только при явном непустом имени (`ariaLabel` или `title`, после `trim`);
 *   пустой/пробельный `ariaLabel` не создаёт generic-landmark. Сфокусированный
 *   скроллер получает доступное имя через `role="group"` + `aria-label`
 *   (только когда он focusable), чтобы не дублировать landmark;
 * - нумерация строк пересчитывается из DOM и через guarded `MutationObserver`
 *   отслеживает внутренние мутации компонентных children;
 * - нативные props `<div>` пробрасываются на корневой контейнер (управляемые
 *   `role`/`tabIndex`/`aria-*`/`title` задаются компонентом);
 * - `data-testid` имеет приоритет child > consumer > component default
 *   (`code-block`): для блока это consumer `data-testid` на корне;
 * - `size` отражается на корне как `data-size` стилевой хук (собственных
 *   размерных стилей block-вариант не добавляет).
 */
const CodeBlockUiImpl = (props: CodeBlockUiProps) => {
  const {
    children,
    language,
    showLineNumbers = CODE_DEFAULTS.showLineNumbers,
    copyable = CODE_DEFAULTS.copyable,
    maxHeight,
    title,
    isCopied = false,
    isError = false,
    isCopying = false,
    onCopy,
    ariaLabel,
    className,
    disabled = CODE_DEFAULTS.disabled,
    icons,
    copyButtonSize = CODE_DEFAULTS.copyButtonSize,
    skeleton = CODE_DEFAULTS.skeleton,
    /** Exposed on the block root only as a `data-size` style hook. */
    size = CODE_DEFAULTS.size,
    contentRef,
    onKeyDown,
    ref,
    ...rest
  } = props;
  // Public `Code`-only props already consumed by the hook; strip them from native passthrough.
  const restProps = omitProps(rest, CODE_BLOCK_UI_OMIT_KEYS);
  const { t } = useLanguage();
  const codeRef = useRef<HTMLElement | null>(null);
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
  const mergedCodeRef = useMergeRefs<HTMLElement>(contentRef ?? null, codeRef);
  const hasComponentChildren = useMemo(() => containsComponentElement(children), [children]);
  const [linesCount, setLinesCount] = useState(() =>
    showLineNumbers && !skeleton && !hasComponentChildren ? countLines(children) : 0
  );
  const [isScrollable, setIsScrollable] = useState(false);
  const copyEnabled = copyable && !disabled;
  const copyError = isError && !isCopied;
  const consumerTestId = (restProps as Record<string, unknown>)['data-testid'];
  const testId = typeof consumerTestId === 'string' ? consumerTestId : 'code-block';

  // Меряем строки и scrollable-состояние по отрендеренному DOM в isomorphic
  // layout effect: компонентные children не извлекаются вызовом функций,
  // поэтому их текст доступен только после рендера. На клиенте эффект
  // выполняется синхронно после commit (до paint); при SSR используется
  // fallback useEffect. ResizeObserver следит за размерами контейнера/pre,
  // MutationObserver — за внутренними DOM-мутациями компонентных children
  // (state внутри ребёнка), не меняющими props; мутация обновляет и
  // scrollable-состояние, и количество строк.
  useIsomorphicLayoutEffect(() => {
    if (skeleton) return undefined;
    const contentEl = contentContainerRef.current;
    if (!contentEl) return undefined;
    const codeEl = codeRef.current;
    const updateScrollable = (): void => {
      const next =
        contentEl.scrollHeight > contentEl.clientHeight ||
        contentEl.scrollWidth > contentEl.clientWidth;
      setIsScrollable((prev) => (prev === next ? prev : next));
    };
    const syncLines = (): void => {
      if (!showLineNumbers) return;
      const text = codeEl?.textContent ?? '';
      const measured = countTextLines(text);
      setLinesCount((prev) => (prev === measured ? prev : measured));
    };
    updateScrollable();
    syncLines();

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateScrollable);
      resizeObserver.observe(contentEl);
      const preEl = contentEl.querySelector('pre');
      if (preEl instanceof HTMLElement) {
        resizeObserver.observe(preEl);
      }
    }

    let mutationObserver: MutationObserver | undefined;
    if (codeEl && typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => {
        updateScrollable();
        syncLines();
      });
      mutationObserver.observe(codeEl, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
    // `children` остаётся в зависимостях: смена идентичности children означает,
    // что React может заменить code-поддерево, а этот layout effect синхронен
    // в отличие от асинхронного MutationObserver; пересоздание observer'ов дёшево.
  }, [children, showLineNumbers, skeleton, maxHeight]);

  const showLines = showLineNumbers && linesCount > 1;
  const trimmedAriaLabel = ariaLabel?.trim();
  const trimmedTitle = title?.trim();
  const displayTitle = trimmedTitle || undefined;
  const hasExplicitName = Boolean(trimmedAriaLabel) || Boolean(trimmedTitle);
  const resolvedAriaLabel =
    trimmedAriaLabel ||
    (trimmedTitle ? t('codeBlockWithTitle', { title: trimmedTitle }) : t('codeBlock'));
  const regionAriaLabel = hasExplicitName ? resolvedAriaLabel : undefined;

  return (
    <div
      {...restProps}
      ref={ref}
      className={classNames(styles.blockContainer, className)}
      data-testid={testId}
      role={hasExplicitName ? 'region' : undefined}
      aria-label={regionAriaLabel}
      data-variant="block"
      data-size={size}
      data-skeleton={skeleton || undefined}
      onKeyDown={onKeyDown}
    >
      {skeleton ? (
        <CodeSkeleton
          variant="block"
          language={language}
          title={displayTitle}
          copyable={copyEnabled}
          maxHeight={maxHeight}
        />
      ) : (
        <>
          <CodeBlockHeader
            language={language}
            title={displayTitle}
            copyable={copyable}
            isCopied={isCopied}
            isError={copyError}
            isCopying={isCopying}
            onCopy={onCopy}
            disabled={disabled}
            icons={icons}
            copyButtonSize={copyButtonSize}
          />

          <div
            ref={contentContainerRef}
            className={classNames(styles.blockContent, showLines && styles.withLineNumbers)}
            style={{ maxHeight }}
            tabIndex={isScrollable ? 0 : undefined}
            role={isScrollable ? 'group' : undefined}
            aria-label={isScrollable ? resolvedAriaLabel : undefined}
          >
            {showLines && <CodeLineNumbers count={linesCount} />}
            <pre>
              <code ref={mergedCodeRef}>{children}</code>
            </pre>
          </div>
        </>
      )}
      {!skeleton && copyEnabled && (
        <span
          role="status"
          aria-live="polite"
          className={copyError ? styles.statusError : styles.srOnly}
        >
          {isCopied ? t('codeCopied') : copyError ? t('codeCopyFailed') : ''}
        </span>
      )}
    </div>
  );
};

export const CodeBlockUi = memo(CodeBlockUiImpl);

CodeBlockUi.displayName = 'CodeBlockUi';

/**
 * CodeBlock Component
 * Block-only публичная обёртка: тот же рендер, что у `<Code variant="block">`,
 * но без статического импорта inline-варианта (`CodeInlineUi`), чтобы
 * block-потребители не тянули его в основной чанк.
 */
export const CodeBlock = (props: CodeBlockProps) => {
  const {
    children,
    copyable,
    disabled,
    skeleton = CODE_DEFAULTS.skeleton,
    onCopyResult,
    onCopy,
    copyTimeout,
  } = props;
  const { contentRef, isCopied, isError, isCopying, handleCopy } = useCodeCopyState(children, {
    copyable,
    disabled,
    skeleton,
    onCopyResult,
    onCopy,
    copyTimeout,
  });

  return (
    <CodeBlockUi
      {...forwardCodeBlockProps(props, { contentRef, isCopied, isError, isCopying, handleCopy })}
    >
      {children}
    </CodeBlockUi>
  );
};

CodeBlock.displayName = 'CodeBlock';
