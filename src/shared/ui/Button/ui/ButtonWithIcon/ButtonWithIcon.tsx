// ============================================
// ButtonWithIcon Component — polymorphic, useButton, icon size inference
// ============================================

import React, { useMemo } from 'react';
import type { ButtonOwnProps, ButtonSize, PolymorphicProps } from '../../model/types';
import { useButtonElement } from '../../lib/hooks/useButtonElement';
import { inferIconSize } from '../../lib/utils/inferIconSize';
import styles from './ButtonWithIcon.module.scss';

/**
 * ButtonWithIcon Component — кнопка с иконкой (слева или справа)
 *
 * @example
 * // Left icon
 * ```tsx
 * <ButtonWithIcon leftIcon={<Download size={18} />} onClick={handleDownload}>
 *   Скачать
 * </ButtonWithIcon>
 * ```
 *
 * @example
 * // Right icon
 * ```tsx
 * <ButtonWithIcon rightIcon={<ArrowRight size={18} />} onClick={handleNext}>
 *   Далее
 * </ButtonWithIcon>
 * ```
 *
 * @example
 * // As a link
 * ```tsx
 * <ButtonWithIcon component="a" href="/about" leftIcon={<Mail />}>Link</ButtonWithIcon>
 * ```
 */
function ButtonWithIconImpl<C extends React.ElementType = 'button'>(
  props: PolymorphicProps<
    C,
    ButtonOwnProps & { leftIcon?: React.ReactNode; rightIcon?: React.ReactNode }
  >,
  ref: React.ForwardedRef<React.ComponentRef<C>>
) {
  const { children, leftIcon, rightIcon, size = 'md', ...restProps } = props;
  const sizedLeftIcon = useMemo(
    () => (leftIcon ? inferIconSize(leftIcon, size as ButtonSize) : undefined),
    [leftIcon, size]
  );
  const sizedRightIcon = useMemo(
    () => (rightIcon ? inferIconSize(rightIcon, size as ButtonSize) : undefined),
    [rightIcon, size]
  );

  const iconContent = (
    <>
      {sizedLeftIcon && <span className={styles.icon}>{sizedLeftIcon}</span>}
      <span className={styles.text}>{children}</span>
      {sizedRightIcon && <span className={styles.icon}>{sizedRightIcon}</span>}
    </>
  );

  return useButtonElement<C>({ ...restProps, children, size } as Record<string, unknown>, {
    ref,
    componentName: 'ButtonWithIcon',
    defaultDataTestId: 'button-with-icon',
    cssModule: styles,
    content: iconContent,
  });
}

ButtonWithIconImpl.displayName = 'ButtonWithIcon';

/**
 * ButtonWithIcon — button with left/right icons, polymorphic `component` prop, and auto icon sizing.
 *
 * Defaults to rendering a `<button>` element. Use `component="a"` to render as a link,
 * or `asChild` to merge the button behaviour into a single custom child element.
 * Icon size is auto-inferred from button size unless the icon has an explicit `size` prop.
 */
export const ButtonWithIcon = React.memo(
  ButtonWithIconImpl as React.FC<
    PolymorphicProps<
      React.ElementType,
      ButtonOwnProps & { leftIcon?: React.ReactNode; rightIcon?: React.ReactNode }
    >
  >
) as <C extends React.ElementType = 'button'>(
  props: PolymorphicProps<
    C,
    ButtonOwnProps & { leftIcon?: React.ReactNode; rightIcon?: React.ReactNode }
  > & {
    ref?: React.ForwardedRef<React.ComponentRef<C>>;
  }
) => React.ReactElement;
