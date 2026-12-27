// ============================================
// CardFooter Component
// ============================================

import React from 'react';
import { classNames } from '@/shared/lib/utils/classNames';
import { Divider } from '@/shared/ui/Divider';
import type { CardFooterProps } from '../../model/types';
import styles from './CardFooter.module.scss';

/**
 * Подвал карточки
 *
 * @example
 * ```tsx
 * <Card>
 *   <Card.Body>Контент</Card.Body>
 *   <Card.Footer withBorder>
 *     <Button>Действие</Button>
 *   </Card.Footer>
 * </Card>
 * ```
 */
export const CardFooter: React.FC<CardFooterProps> = ({
  children,
  className,
  withBorder,
  ...props
}) => (
  <div
    className={classNames(styles.cardFooter, withBorder && styles.withBorder, className)}
    {...props}
  >
    {withBorder && <Divider className={styles.divider} />}
    <div className={styles.content}>{children}</div>
  </div>
);

CardFooter.displayName = 'CardFooter';
