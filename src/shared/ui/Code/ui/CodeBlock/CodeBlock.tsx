import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import {
  Fragment,
  forwardRef,
  isValidElement,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CodeBlockProps } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import { countLines } from '../../lib/utils/countLines';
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

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface CodeBlockUiProps extends CodeBlockProps {
  isCopied?: boolean;
  isError?: boolean;
  onCopy?: () => void;
  /** Показывать скелетон загрузки */
  skeleton?: boolean;
  /** Внутренний ref на `<code>` для чтения DOM-текста при копировании */
  contentRef?: React.Ref<HTMLElement>;
}

/**
 * CodeBlock UI Component
 * Block variant для отображения кода с header и опциональной нумерацией строк
 */
export const CodeBlockUi = memo(
  forwardRef<HTMLDivElement, CodeBlockUiProps>(
    (
      {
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
        size = CODE_DEFAULTS.size,
        contentRef,
        onKeyDown,
      },
      ref
    ) => {
      const { t } = useLanguage();
      const codeRef = useRef<HTMLElement | null>(null);
      const mergedCodeRef = useMergeRefs<HTMLElement>(contentRef ?? null, codeRef);
      const hasComponentChildren = useMemo(() => containsComponentElement(children), [children]);
      const [linesCount, setLinesCount] = useState(() =>
        showLineNumbers && !skeleton && !hasComponentChildren ? countLines(children) : 0
      );
      const copyEnabled = copyable && !disabled;
      const copyError = isError && !isCopied;

      // Меряем строки по отрендеренному DOM в isomorphic layout effect:
      // компонентные children не извлекаются вызовом функций, поэтому их текст
      // доступен только после рендера. На клиенте эффект выполняется синхронно
      // после commit (до paint); при SSR используется fallback useEffect, серверная
      // отрисовка остаётся с начальным значением, а гидрация/измерение досчитывает
      // строки. Пересчёт идёт при изменении children/showLineNumbers/skeleton;
      // динамические перерисовки внутри компонентных children не отслеживаются
      // (принятое ограничение).
      useIsomorphicLayoutEffect(() => {
        if (!showLineNumbers || skeleton) {
          setLinesCount((prev) => (prev === 0 ? prev : 0));
          return;
        }
        const text = codeRef.current?.textContent ?? '';
        const measured = text ? text.split('\n').length : 0;
        setLinesCount((prev) => (prev === measured ? prev : measured));
      }, [children, showLineNumbers, skeleton]);

      const showLines = showLineNumbers && linesCount > 1;

      return (
        <div
          ref={ref}
          className={classNames(styles.blockContainer, className)}
          data-testid="code-block"
          tabIndex={skeleton ? undefined : 0}
          role="region"
          aria-label={ariaLabel ?? (title ? t('codeBlockWithTitle', { title }) : t('codeBlock'))}
          data-variant="block"
          data-size={size}
          data-skeleton={skeleton || undefined}
          aria-busy={skeleton || undefined}
          onKeyDown={onKeyDown}
        >
          {skeleton ? (
            <CodeSkeleton variant="block" language={language} title={title} copyable={copyable} />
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
                className={classNames(styles.blockContent, showLines && styles.withLineNumbers)}
                style={{ maxHeight }}
              >
                {showLines && (
                  <div className={styles.lineNumbers} aria-hidden="true">
                    {[...Array(linesCount)].map((_, i) => (
                      <div key={i} className={styles.lineNumber}>
                        {i + 1}
                      </div>
                    ))}
                  </div>
                )}
                <pre>
                  <code ref={mergedCodeRef}>{children}</code>
                </pre>
              </div>
            </>
          )}
          {!skeleton && copyEnabled && (
            <span role="status" aria-live="polite" className={styles.srOnly}>
              {isCopied ? t('codeCopied') : copyError ? t('codeCopyFailed') : ''}
            </span>
          )}
        </div>
      );
    }
  )
);

CodeBlockUi.displayName = 'CodeBlockUi';
