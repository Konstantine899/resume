import { classNames } from '@/shared/lib/utils/classNames';
import { mergeRefs } from '@/shared/lib/utils/mergeRefs';
import {
  Fragment,
  forwardRef,
  isValidElement,
  memo,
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

export interface CodeBlockUiProps extends CodeBlockProps {
  isCopied?: boolean;
  onCopy?: () => void;
  ariaLabel?: string;
  className?: string;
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
        onCopy,
        ariaLabel,
        className,
        disabled = CODE_DEFAULTS.disabled,
        icons,
        copyButtonSize = 'sm',
        skeleton = false,
        size = CODE_DEFAULTS.size,
        contentRef,
      },
      ref
    ) => {
      const { t } = useLanguage();
      const codeRef = useRef<HTMLElement | null>(null);
      const mergedCodeRef = useMemo(() => mergeRefs(contentRef ?? null, codeRef), [contentRef]);
      const hasComponentChildren = useMemo(() => containsComponentElement(children), [children]);
      const [linesCount, setLinesCount] = useState(() =>
        showLineNumbers && !skeleton && !hasComponentChildren ? countLines(children) : 0
      );

      // Меряем строки по отрендеренному DOM в useLayoutEffect: компонентные children
      // не извлекаются вызовом функций, поэтому их текст доступен только после рендера.
      // Это клиентское измерение: при SSR отдаётся начальное значение (0 для
      // компонентных children) до гидрации/измерения. Пересчёт идёт при изменении
      // children/showLineNumbers/skeleton; динамические перерисовки внутри компонентных
      // children не отслеживаются (принятое ограничение).
      useLayoutEffect(() => {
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
        </div>
      );
    }
  )
);

CodeBlockUi.displayName = 'CodeBlockUi';
