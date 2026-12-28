import { CONTAINER_VALID_PADDING, CONTAINER_VALID_SIZES } from '../../model/constants';
import type { ContainerPadding, ContainerSize } from '../../model/types';

/**
 * Runtime type guard for a valid Container `size` value.
 *
 * @param value - Runtime value to check
 * @returns `true` when `value` is one of `CONTAINER_VALID_SIZES`
 */
export const isContainerSize = (value: unknown): value is ContainerSize =>
  (CONTAINER_VALID_SIZES as readonly unknown[]).includes(value);

/**
 * Runtime type guard for a valid Container `padding` value.
 *
 * @param value - Runtime value to check
 * @returns `true` when `value` is one of `CONTAINER_VALID_PADDING`
 */
export const isContainerPadding = (value: unknown): value is ContainerPadding =>
  (CONTAINER_VALID_PADDING as readonly unknown[]).includes(value);

/**
 * Validates Container size and padding props in development mode.
 *
 * @remarks
 * - Runs ONLY when `process.env.NODE_ENV === 'development'` (single dev guard)
 * - Uses `console.warn` (does NOT throw errors)
 * - Zero production overhead: returns immediately outside development
 * - Accepts `unknown` so invalid runtime values can be reported and safely
 *   replaced with defaults by callers
 * - Warning messages include valid values for quick debugging
 *
 * @param size - The size prop to validate (expected: 'sm' | 'md' | 'lg' | 'xl' | 'full')
 * @param padding - The padding prop to validate (expected: 'none' | 'sm' | 'md' | 'lg' | 'xl')
 *
 * @example
 * ```typescript
 * // Development mode: logs warning
 * validateContainerProps('invalid', 'md')
 * // → console.warn: "Container: invalid size \"invalid\". Valid sizes: sm, md, lg, xl, full"
 *
 * // Production mode: no-op
 * validateContainerProps('invalid', 'md')
 * // → nothing happens
 * ```
 */
export const validateContainerProps = (size: unknown, padding: unknown): void => {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  if (!isContainerSize(size)) {
    // eslint-disable-next-line no-console
    console.warn(
      `Container: invalid size "${String(size)}". Valid sizes: ${CONTAINER_VALID_SIZES.join(', ')}`
    );
  }

  if (!isContainerPadding(padding)) {
    // eslint-disable-next-line no-console
    console.warn(
      `Container: invalid padding "${String(padding)}". Valid values: ${CONTAINER_VALID_PADDING.join(', ')}`
    );
  }
};
