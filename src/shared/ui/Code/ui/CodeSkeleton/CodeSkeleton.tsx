import type { ComponentPropsWithoutRef, CSSProperties, Ref } from 'react';
import { classNames } from '@/shared/lib/utils/classNames';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { CodeLanguage, CodeSize } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import styles from './CodeSkeleton.module.scss';

/**
 * Нейтрализует default live-region атрибуты `Skeleton` для декоративных
 * плейсхолдеров внутри единственного `role="status"` корня CodeSkeleton.
 * `aria-busy={undefined}` снимает `aria-busy="true"` из Skeleton: rest-props
 * пробрасываются последними и переопределяют его default-атрибуты.
 * `aria-label: ''` очищает default `t('loading')`: Skeleton не рендерит
 * атрибут при пустой строке.
 */
const DECORATIVE_SKELETON_PROPS = {
  role: 'presentation',
  'aria-hidden': true,
  'aria-busy': undefined,
  'aria-label': '',
} as const;

const TERMINAL_DOT_KEYS = ['red', 'yellow', 'green'] as const;

type CodeSkeletonNativeProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'className' | 'role' | 'aria-busy' | 'aria-label' | 'data-skeleton'
>;

interface CodeSkeletonBaseProps extends CodeSkeletonNativeProps {
  className?: string;
}

/** Props inline-скелетона: текстовый плейсхолдер, только inline-поля. */
export interface CodeSkeletonInlineProps extends CodeSkeletonBaseProps {
  /** Вариант скелетона: inline — текстовый (по умолчанию) */
  variant?: 'inline';
  /** Размер (влияет на размеры inline-скелетона) */
  size?: CodeSize;
  language?: never;
  title?: never;
  copyable?: never;
  maxHeight?: never;
  /** Ref на корневой DOM-элемент inline-скелетона */
  ref?: Ref<HTMLElement>;
}

/** Props block-скелетона: header + контент, требует `variant="block"`. */
export interface CodeSkeletonBlockProps extends CodeSkeletonBaseProps {
  /** Вариант скелетона: block — блок с header + контентом */
  variant: 'block';
  size?: never;
  /** Язык для skeleton-бейджа */
  language?: CodeLanguage;
  /** Заголовок для skeleton */
  title?: string;
  /** Показывать skeleton кнопки копирования */
  copyable?: boolean;
  /** Максимальная высота контента */
  maxHeight?: string;
  /** Ref на корневой DOM-элемент block-скелетона */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Discriminated union по `variant`: inline (по умолчанию) принимает только
 * inline-поля (`size`, `ref: Ref<HTMLElement>`), block требует
 * `variant: 'block'` и принимает только block-поля (`language`, `title`,
 * `copyable`, `maxHeight`, `ref: Ref<HTMLDivElement>`).
 */
export type CodeSkeletonProps = CodeSkeletonInlineProps | CodeSkeletonBlockProps;

/**
 * CodeSkeleton — единая точка рендера skeleton-состояний компонента Code.
 * Заменяет дублирование Skeleton в CodeInlineUi, CodeBlock и CodeBlockHeader (DRY, SR6).
 * Размеры задаются CSS-классами через Code-токены, а не inline width/height.
 * Нативные props/ref/data-* пробрасываются на корневой DOM-элемент в обоих вариантах.
 *
 * Доступность: единственный live region — корень (role="status"/aria-busy для
 * block, сам Skeleton для inline); у обоих корней есть accessible name из
 * t('loading'), а вложенные декоративные плейсхолдеры скрыты от assistive
 * technology через aria-hidden, не несут собственных aria-busy/data-skeleton
 * и очищают default aria-label. Управляемые атрибуты корня
 * (`role`/`aria-busy`/`aria-label`/`data-skeleton`) задаются после
 * `{...restProps}` и не переопределяются consumer props.
 */
export const CodeSkeleton = (props: CodeSkeletonProps) => {
  const { t } = useLanguage();

  if (props.variant === 'block') {
    const {
      variant,
      language,
      title,
      copyable = CODE_DEFAULTS.copyable,
      maxHeight,
      className,
      ref,
      style,
      ...restProps
    } = props;
    void variant;
    const blockStyle = maxHeight
      ? ({ '--code-skeleton-content-height': maxHeight } as CSSProperties)
      : undefined;
    const mergedBlockStyle =
      blockStyle || style ? ({ ...blockStyle, ...style } as CSSProperties) : undefined;

    return (
      <div
        {...restProps}
        ref={ref}
        className={classNames(styles.blockSkeleton, className)}
        style={mergedBlockStyle}
        role="status"
        aria-busy={true}
        aria-label={t('loading')}
        data-skeleton={true}
      >
        <div className={styles.header}>
          <div className={styles.terminalDots} aria-hidden="true">
            {TERMINAL_DOT_KEYS.map((color) => (
              <div key={color} className={classNames(styles.dot, styles[color])} />
            ))}
          </div>
          <div className={styles.title} aria-hidden="true">
            {language && (
              <Skeleton variant="text" className={styles.language} {...DECORATIVE_SKELETON_PROPS} />
            )}
            {title && (
              <Skeleton
                variant="text"
                className={styles.titleSkeleton}
                {...DECORATIVE_SKELETON_PROPS}
              />
            )}
          </div>
          {copyable && (
            <Skeleton
              variant="rectangular"
              className={styles.copyButton}
              {...DECORATIVE_SKELETON_PROPS}
            />
          )}
        </div>
        <Skeleton
          variant="rectangular"
          className={styles.contentSkeleton}
          {...DECORATIVE_SKELETON_PROPS}
        />
      </div>
    );
  }

  const { variant, size = CODE_DEFAULTS.size, className, ref, style, ...restProps } = props;
  void variant;

  return (
    <Skeleton
      ref={ref}
      variant="text"
      {...restProps}
      className={classNames(styles.inlineSkeleton, styles[size], className)}
      role="status"
      aria-busy={true}
      aria-label={t('loading')}
      data-skeleton={true}
      {...(style !== undefined ? { style } : {})}
    />
  );
};

CodeSkeleton.displayName = 'CodeSkeleton';
