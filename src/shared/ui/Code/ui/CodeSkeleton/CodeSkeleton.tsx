import { classNames } from '@/shared/lib/utils/classNames';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { CodeLanguage, CodeSize } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import styles from './CodeSkeleton.module.scss';

export interface CodeSkeletonProps {
  /** Вариант скелетона: inline — текстовый, block — блок с header + контентом */
  variant?: 'inline' | 'block';
  /** Размер (влияет на размеры inline-скелетона) */
  size?: CodeSize;
  /** Язык для skeleton-бейджа (только block) */
  language?: CodeLanguage;
  /** Заголовок для skeleton (только block) */
  title?: string;
  /** Показывать skeleton кнопки копирования (только block) */
  copyable?: boolean;
  className?: string;
}

/**
 * CodeSkeleton — единая точка рендера skeleton-состояний компонента Code.
 * Заменяет дублирование Skeleton в CodeInlineUi, CodeBlock и CodeBlockHeader (DRY, SR6).
 * Размеры задаются CSS-классами через Code-токены, а не inline width/height.
 */
export const CodeSkeleton = ({
  variant = 'inline',
  size = CODE_DEFAULTS.size,
  language,
  title,
  copyable = false,
  className,
}: CodeSkeletonProps) => {
  if (variant === 'inline') {
    return (
      <Skeleton
        variant="text"
        className={classNames(styles.inlineSkeleton, styles[size], className)}
        aria-busy={true}
        data-skeleton={true}
      />
    );
  }

  return (
    <div
      className={classNames(styles.blockSkeleton, className)}
      aria-busy={true}
      data-skeleton={true}
    >
      <div className={styles.header}>
        <div className={styles.terminalDots}>
          {[styles.red, styles.yellow, styles.green].map((color) => (
            <div key={color} className={classNames(styles.dot, color)} />
          ))}
        </div>
        <div className={styles.title}>
          {language && <Skeleton variant="text" className={styles.language} />}
          {title && <Skeleton variant="text" className={styles.titleSkeleton} />}
        </div>
        {copyable && <Skeleton variant="rectangular" className={styles.copyButton} />}
      </div>
      <Skeleton
        variant="rectangular"
        className={styles.contentSkeleton}
        aria-busy={true}
        data-skeleton={true}
      />
    </div>
  );
};

CodeSkeleton.displayName = 'CodeSkeleton';
