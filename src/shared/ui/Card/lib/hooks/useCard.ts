import { useEffect } from 'react';
import { CARD_CONSTANTS } from '../../model/constants';
import { validateCardProps } from '../utils/validateCardProps';
import type { CardOwnProps } from '../../model/types';

export type UseCardConfig = Pick<CardOwnProps, 'variant' | 'size' | 'radius'>;

export type ResolvedCardVariant = NonNullable<CardOwnProps['variant']>;
export type ResolvedCardSize = NonNullable<CardOwnProps['size']>;
export type ResolvedCardRadius = NonNullable<CardOwnProps['radius']>;

export interface UseCardReturn {
  safeVariant: ResolvedCardVariant;
  safeSize: ResolvedCardSize;
  safeRadius: ResolvedCardRadius;
}

export function useCard({ variant, size, radius }: UseCardConfig): UseCardReturn {
  const safeVariant = variant ?? CARD_CONSTANTS.DEFAULT_VARIANT;
  const safeSize = size ?? CARD_CONSTANTS.DEFAULT_SIZE;
  const safeRadius = radius ?? CARD_CONSTANTS.DEFAULT_RADIUS;

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      validateCardProps(safeVariant, safeSize, safeRadius).forEach(({ message }) => {
        // eslint-disable-next-line no-console
        console.warn(message);
      });
    }
  }, [safeVariant, safeSize, safeRadius]);

  return { safeVariant, safeSize, safeRadius };
}
