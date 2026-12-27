import { classNames } from '@/shared/lib/utils/classNames';
import { Divider } from '@/shared/ui/Divider';
import type { CardActionsProps } from '../../model/types';
import styles from './CardActions.module.scss';

export const CardActions: React.FC<CardActionsProps> = ({
  children,
  className,
  align = 'start',
  ...props
}) => (
  <div
    className={classNames(
      styles.cardActions,
      styles[`align${align.charAt(0).toUpperCase() + align.slice(1)}`],
      className
    )}
    {...props}
  >
    <Divider className={styles.divider} />
    <div className={styles.actionsInner}>{children}</div>
  </div>
);

CardActions.displayName = 'CardActions';
