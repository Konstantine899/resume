import type { BadgeVariant, BadgeSize } from './types';

export const BADGE_VARIANTS: readonly BadgeVariant[] = [
  'default',
  'success',
  'warning',
  'error',
  'accent',
  'outline',
];

export const BADGE_SIZES: readonly BadgeSize[] = ['sm', 'md', 'lg'];

export const BADGE_DEFAULTS = {
  variant: 'default' as BadgeVariant,
  size: 'md' as BadgeSize,
  disabled: false,
};

/** role="status" применяется для этих вариантов */
export const STATUS_VARIANTS: readonly BadgeVariant[] = ['success', 'warning', 'error'];
