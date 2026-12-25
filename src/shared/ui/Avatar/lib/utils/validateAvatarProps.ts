/**
 * Avatar runtime validation (dev-only)
 */

import type { AvatarProps, AvatarSize, AvatarVariant } from '../../model/types';

const VALID_SIZES: AvatarSize[] = ['sm', 'md', 'lg', 'xl'];
const VALID_VARIANTS: AvatarVariant[] = ['circle', 'square', 'portrait'];

/**
 * Validate Avatar props in development mode
 */
export function validateAvatarProps(props: AvatarProps): void {
  if (process.env.NODE_ENV !== 'development') return;

  const {
    size,
    variant,
    alt,
    fallback,
    showSkeleton,
    forceLoading,
    heroStyle,
    showGlow,
    showRing,
  } = props;

  // Validate size
  if (size && !VALID_SIZES.includes(size)) {
    // eslint-disable-next-line no-console
    console.warn(`Avatar: invalid size "${size}". Valid sizes: ${VALID_SIZES.join(', ')}`);
  }

  // Validate variant
  if (variant && !VALID_VARIANTS.includes(variant)) {
    // eslint-disable-next-line no-console
    console.warn(
      `Avatar: invalid variant "${variant}". Valid variants: ${VALID_VARIANTS.join(', ')}`
    );
  }

  // Validate alt (required for accessibility unless explicitly decorative).
  // An explicit empty alt (`alt=""`) is the decorative contract across
  // variants; missing or whitespace-only alt is still ambiguous and warned.
  if (typeof alt !== 'string' || (alt.trim() === '' && alt !== '')) {
    // eslint-disable-next-line no-console
    console.warn('Avatar: missing or empty "alt" prop. Alt text is required for accessibility.');
  }

  // Validate fallback type
  if (fallback !== undefined && typeof fallback !== 'function' && !isValidReactNode(fallback)) {
    // eslint-disable-next-line no-console
    console.warn('Avatar: "fallback" should be a ReactNode or a render function.');
  }

  // Validate showSkeleton + forceLoading combination
  if (showSkeleton === false && forceLoading === true) {
    // eslint-disable-next-line no-console
    console.warn(
      'Avatar: "showSkeleton=false" with "forceLoading=true" has no effect. ' +
        'Force loading requires skeleton to be visible.'
    );
  }

  // Validate showGlow/showRing requires heroStyle
  if ((showGlow || showRing) && !heroStyle) {
    // eslint-disable-next-line no-console
    console.warn(
      'Avatar: "showGlow" and "showRing" effects require "heroStyle" prop to be enabled. ' +
        'Set heroStyle={true} to use these effects.'
    );
  }
}

/**
 * Basic runtime check for valid ReactNode
 */
function isValidReactNode(node: unknown): boolean {
  if (node === null || node === undefined) return true;
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
    return true;
  }
  if (typeof node === 'object') return true; // React element, array, etc.
  return false;
}
