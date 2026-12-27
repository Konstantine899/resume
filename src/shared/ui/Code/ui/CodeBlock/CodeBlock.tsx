import { classNames } from '@/shared/lib/utils/classNames';
import { forwardRef, memo } from 'react';
import type { CodeBlockProps } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import { countLines } from '../../lib/utils/countLines';
import { CodeBlockHeader } from '../CodeBlockHeader/CodeBlockHeader';
import { CodeSkeleton } from '../CodeSkeleton/CodeSkeleton';
import styles from './CodeBlock.module.scss';
import { useLanguage } from '@/shared/lib/i18n/hooks';

export interface CodeBlockUiProps extends CodeBlockProps {
  isCopied?: boolean;
  onCopy?: () => void;
  onKeyDown?: (event: React.KeyboardEvent) => void;
  ariaLabel?: string;
  className?: string;
  /** Показывать скелетон загрузки */
  skeleton?: boolean;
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
        onKeyDown,
        ariaLabel,
        className,
        disabled = CODE_DEFAULTS.disabled,
        icons,
        copyButtonSize = 'sm',
        skeleton = false,
        size = CODE_DEFAULTS.size,
      },
      ref
    ) => {
      const { t } = useLanguage();
      const linesCount = showLineNumbers ? countLines(children) : 0;
      const showLines = linesCount > 1;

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
                onKeyDown={onKeyDown}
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
                  <code>{children}</code>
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
