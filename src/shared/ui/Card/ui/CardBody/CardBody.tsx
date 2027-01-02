// ============================================
// CardBody Component
// ============================================

import { classNames } from '@/shared/lib/utils/classNames';
import type { CardBodyProps } from '../../model/types';
import styles from './CardBody.module.scss';

/**
 * Тело карточки (основной контент)
 *
 * @example
 * ```tsx
 * <Card>
 *   <Card.Header>Заголовок</Card.Header>
 *   <Card.Body>Основной контент</Card.Body>
 * </Card>
 * ```
 */
export const CardBody = ({ children, className, ...props }: CardBodyProps) => (
  <div className={classNames(styles.cardBody, className)} {...props}>
    {children}
  </div>
);

CardBody.displayName = 'CardBody';
