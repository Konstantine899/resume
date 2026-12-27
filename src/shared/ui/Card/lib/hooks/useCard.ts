import { useEffect } from 'react';
import { classNames } from '@/shared/lib/utils/classNames';
import { validateCardProps } from '../utils/validateCardProps';
import type { CardOwnProps } from '../../model/types';
import styles from '../../ui/Card.module.scss';

export type UseCardConfig = CardOwnProps;

export interface UseCardReturn {
  cardClasses: string;
  safeVariant: CardOwnProps['variant'];
  safeSize: CardOwnProps['size'];
  safeRadius: CardOwnProps['radius'];
}

export function useCard({
  variant,
  size,
  radius,
  fullWidth,
  hoverable,
  className,
}: UseCardConfig): UseCardReturn {
  const safeVariant = variant ?? 'default';
  const safeSize = size ?? 'default';
  const safeRadius = radius ?? 'rounded';

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      validateCardProps(safeVariant, safeSize, safeRadius).forEach(({ message }) => {
        // eslint-disable-next-line no-console
        console.warn(message);
      });
    }
  }, [safeVariant, safeSize, safeRadius]);

  const cardClasses = classNames(
    styles.card,
    styles[safeVariant],
    styles[safeSize],
    styles[safeRadius],
    fullWidth && styles.fullWidth,
    hoverable === false && styles.noHover,
    className
  );

  return { cardClasses, safeVariant, safeSize, safeRadius };
}
