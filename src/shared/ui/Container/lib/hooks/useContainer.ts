// ============================================
// useContainer Hook — FSD compliant (lib/hooks layer)
// ============================================

import { useMemo } from 'react';
import { classNames } from '@/shared/lib/utils/classNames';
import { resolveCssModuleKey } from '@/shared/lib/utils/resolveCssModuleKey';
import styles from '../../ui/Container.module.scss';
import {
  isContainerPadding,
  isContainerSize,
  validateContainerProps,
} from '../utils/validateContainerProps';
import { CONTAINER_CONSTANTS } from '../../model/constants';
import type { ContainerHookProps, UseContainerReturn } from '../../model/types';

/**
 * Shared hook that consolidates Container logic: CSS-module className
 * computation, data attribute generation and development-only validation.
 *
 * @remarks
 * - Called during render (no useEffect wrapper)
 * - Validation is delegated to `validateContainerProps`, which owns the single
 *   development guard (`process.env.NODE_ENV === 'development'`)
 * - Returns CSS-module scoped class names resolved through
 *   `resolveCssModuleKey` (build uses `localsConvention: 'camelCaseOnly'`)
 * - Invalid runtime `size`/`padding` values fall back to `DEFAULT_SIZE` /
 *   `DEFAULT_PADDING`, so no `undefined` classes or attributes reach the DOM
 * - `fullWidth` skips the size class (max-width comes from `.fullWidth`);
 *   `padding` still applies
 * - `style` is returned as `{}` for backward compatibility; layout is driven by
 *   CSS-module classes and `--container-*` theme tokens
 *
 * @param props - Container configuration matching ContainerOwnProps
 * @returns Object with containerClassName (string), dataAttrs (Record), and style (CSSProperties)
 */
export const useContainer = ({
  size = CONTAINER_CONSTANTS.DEFAULT_SIZE,
  centered = CONTAINER_CONSTANTS.DEFAULT_CENTERED,
  className = '',
  fullWidth = false,
  padding = CONTAINER_CONSTANTS.DEFAULT_PADDING,
}: ContainerHookProps): UseContainerReturn => {
  // Synchronous validation; the single dev-mode guard lives inside the validator.
  validateContainerProps(size, padding);

  const resolvedSize: ContainerHookProps['size'] = isContainerSize(size)
    ? size
    : CONTAINER_CONSTANTS.DEFAULT_SIZE;
  const resolvedPadding: ContainerHookProps['padding'] = isContainerPadding(padding)
    ? padding
    : CONTAINER_CONSTANTS.DEFAULT_PADDING;

  const containerClassName = useMemo(
    () =>
      classNames(
        resolveCssModuleKey(styles, 'container'),
        fullWidth
          ? resolveCssModuleKey(styles, 'fullWidth')
          : resolveCssModuleKey(styles, resolvedSize),
        resolveCssModuleKey(styles, `padding-${resolvedPadding}`),
        centered && resolveCssModuleKey(styles, 'centered'),
        className
      ),
    [resolvedSize, centered, fullWidth, resolvedPadding, className]
  );

  // Data attributes for styling and testing
  const dataAttrs: Record<string, string> = {
    'data-size': resolvedSize,
    'data-padding': resolvedPadding,
  };

  // Layout is class/token driven; empty object kept for return-shape compatibility.
  const style: UseContainerReturn['style'] = {};

  return {
    containerClassName,
    dataAttrs,
    style,
  };
};
