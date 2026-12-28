// ============================================
// useContainer Hook — FSD compliant (lib/hooks layer)
// ============================================

import {
  isContainerPadding,
  isContainerSize,
  validateContainerProps,
} from '../utils/validateContainerProps';
import {
  CONTAINER_DEFAULT_CENTERED,
  CONTAINER_DEFAULT_PADDING,
  CONTAINER_DEFAULT_SIZE,
} from '../../model/constants';
import type {
  ContainerDataAttributes,
  ContainerHookProps,
  UseContainerReturn,
} from '../../model/types';

/**
 * Shared hook that consolidates Container logic: default resolution,
 * data attribute generation and development-only validation.
 *
 * @remarks
 * - Called during render (no useEffect wrapper)
 * - FSD: this hook lives in `lib` and does not import `ui`; CSS-module class
 *   resolution lives in `ui/Container.tsx`
 * - Validation is delegated to `validateContainerProps`, which owns the single
 *   development guard (`process.env.NODE_ENV === 'development'`)
 * - Invalid runtime `size`/`padding` values fall back to `DEFAULT_SIZE` /
 *   `DEFAULT_PADDING`, so no `undefined` classes or attributes reach the DOM
 * - `fullWidth` skips the size class in the UI layer; `padding` still applies
 *
 * @param props - Container configuration matching ContainerOwnProps
 * @returns Resolved logical size/padding, flags, user className and typed data attributes
 */
export const useContainer = ({
  size = CONTAINER_DEFAULT_SIZE,
  centered = CONTAINER_DEFAULT_CENTERED,
  className = '',
  fullWidth = false,
  padding = CONTAINER_DEFAULT_PADDING,
}: ContainerHookProps = {}): UseContainerReturn => {
  // Synchronous validation; the single dev-mode guard lives inside the validator.
  validateContainerProps(size, padding);

  const resolvedSize = isContainerSize(size) ? size : CONTAINER_DEFAULT_SIZE;
  const resolvedPadding = isContainerPadding(padding) ? padding : CONTAINER_DEFAULT_PADDING;

  // Data attributes for styling and testing
  const dataAttrs: ContainerDataAttributes = {
    'data-size': resolvedSize,
    'data-padding': resolvedPadding,
  };

  return {
    resolvedSize,
    resolvedPadding,
    centered,
    fullWidth,
    className,
    dataAttrs,
  };
};
