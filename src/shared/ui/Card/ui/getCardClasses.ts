import { classNames } from '@/shared/lib/utils/classNames';
import type { CardOwnProps } from '../model/types';
import styles from './Card.module.scss';

export interface GetCardClassesParams {
  variant: NonNullable<CardOwnProps['variant']>;
  size: NonNullable<CardOwnProps['size']>;
  radius: NonNullable<CardOwnProps['radius']>;
  fullWidth?: boolean;
  hoverable?: boolean;
  className?: string;
}

export const getCardClasses = ({
  variant,
  size,
  radius,
  fullWidth,
  hoverable,
  className,
}: GetCardClassesParams): string =>
  classNames(
    styles.card,
    styles[variant],
    styles[size],
    styles[radius],
    fullWidth && styles.fullWidth,
    hoverable === false && styles.noHover,
    className
  );
