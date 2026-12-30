import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import { Fragment, isValidElement, memo, useMemo, useRef, useState } from 'react';
import type { CodeBlockProps } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import { useIsomorphicLayoutEffect } from '../../lib/hooks/useIsomorphicLayoutEffect';
import { countLines, countTextLines } from '../../lib/utils/countLines';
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

export interface CodeBlockUiProps extends CodeBlockProps {
  isCopied?: boolean;
  isError?: boolean;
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
 *   через guarded `ResizeObserver` и при изменениях контента;
 * - корневой контейнер получает landmark `role="region"` + `aria-label`
 *   только при явном имени (`ariaLabel` или `title`); безымянный блок не
 *   создаёт generic-landmark. Сфокусированный скроллер получает доступное
 *   имя через `role="group"` + `aria-label` (только когда он focusable),
 *   чтобы не дублировать landmark;
 * - нумерация строк пересчитывается из DOM и через guarded `MutationObserver`
 *   отслеживает внутренние мутации компонентных children;
 * - нативные props `<div>` пробрасываются на корневой контейнер (управляемые
 *   `role`/`tabIndex`/`aria-*`/`title` задаются компонентом);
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
  const restProps = omitProps(rest, ['onCopyResult', 'copyTimeout']);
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

  // Меряем строки по отрендеренному DOM в isomorphic layout effect:
  // компонентные children не извлекаются вызовом функций, поэтому их текст
  // доступен только после рендера. На клиенте эффект выполняется синхронно
  // после commit (до paint); при SSR используется fallback useEffect, серверная
  // отрисовка остаётся с начальным значением, а гидрация/измерение досчитывает
  // строки. Пересчёт идёт при изменении children/showLineNumbers/skeleton;
  // внутренние DOM-мутации компонентных children отслеживает MutationObserver ниже.
  useIsomorphicLayoutEffect(() => {
    if (!showLineNumbers || skeleton) {
      setLinesCount((prev) => (prev === 0 ? prev : 0));
      return;
    }
    const text = codeRef.current?.textContent ?? '';
    const measured = countTextLines(text);
    setLinesCount((prev) => (prev === measured ? prev : measured));
  }, [children, showLineNumbers, skeleton]);

  // Отслеживаем внутренние мутации компонентных children (state внутри ребёнка),
  // не меняющие props: обновляем количество строк только при реальном изменении.
  useIsomorphicLayoutEffect(() => {
    if (!showLineNumbers || skeleton) return undefined;
    const codeEl = codeRef.current;
    if (!codeEl || typeof MutationObserver === 'undefined') return undefined;
    const observer = new MutationObserver(() => {
      const text = codeEl.textContent ?? '';
      const measured = countTextLines(text);
      setLinesCount((prev) => (prev === measured ? prev : measured));
    });
    observer.observe(codeEl, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [showLineNumbers, skeleton]);

  // tabIndex=0 на фактическом скроллере только для реально скроллящегося
  // контента; ResizeObserver обновляет состояние при изменении размеров
  // контейнера/контента.
  useIsomorphicLayoutEffect(() => {
    if (skeleton) return undefined;
    const contentEl = contentContainerRef.current;
    if (!contentEl) return undefined;
    const updateScrollable = (): void => {
      const next =
        contentEl.scrollHeight > contentEl.clientHeight ||
        contentEl.scrollWidth > contentEl.clientWidth;
      setIsScrollable((prev) => (prev === next ? prev : next));
    };
    updateScrollable();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateScrollable);
    observer.observe(contentEl);
    const preEl = contentEl.querySelector('pre');
    if (preEl instanceof HTMLElement) {
      observer.observe(preEl);
    }
    return () => observer.disconnect();
  }, [children, showLineNumbers, skeleton, linesCount, maxHeight]);

  const showLines = showLineNumbers && linesCount > 1;
  const resolvedAriaLabel =
    ariaLabel ?? (title ? t('codeBlockWithTitle', { title }) : t('codeBlock'));
  const hasExplicitName = ariaLabel !== undefined || Boolean(title);
  const regionAriaLabel = hasExplicitName ? resolvedAriaLabel : undefined;

  return (
    <div
      {...restProps}
      ref={ref}
      className={classNames(styles.blockContainer, className)}
      data-testid="code-block"
      role={hasExplicitName ? 'region' : undefined}
      aria-label={hasExplicitName ? regionAriaLabel : undefined}
      data-variant="block"
      data-size={size}
      data-skeleton={skeleton || undefined}
      aria-busy={skeleton || undefined}
      onKeyDown={onKeyDown}
    >
      {skeleton ? (
        <CodeSkeleton
          variant="block"
          language={language}
          title={title}
          copyable={copyEnabled}
          maxHeight={maxHeight}
        />
      ) : (
        <>
          <CodeBlockHeader
            language={language}
            title={title}
            copyable={copyable}
            isCopied={isCopied}
            isError={copyError}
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
