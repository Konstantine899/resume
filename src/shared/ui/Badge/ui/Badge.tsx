import { classNames } from '@/shared/lib/utils/classNames';
import type { BadgeProps } from '../model/types';
import { BADGE_DEFAULTS, STATUS_VARIANTS } from '../model/constants';
import styles from './Badge.module.scss';

/**
 * Badge — display компонент для меток, статусов и тегов.
 *
 * Поддерживает 6 визуальных вариантов и 3 размера.
 * Автоматически добавляет role="status" для success/warning/error,
 * если вызывающая сторона не передала собственную роль.
 */
export const Badge = ({
  children,
  variant = BADGE_DEFAULTS.variant,
  size = BADGE_DEFAULTS.size,
  disabled = BADGE_DEFAULTS.disabled,
  className,
  role: roleProp,
  'aria-label': ariaLabelProp,
  ...props
}: BadgeProps) => {
  const badgeClasses = classNames(styles.badge, styles[variant], styles[size], className);

  const isStatus = STATUS_VARIANTS.includes(variant);
  const role = roleProp ?? (isStatus ? 'status' : undefined);
  const isPresentational = role === 'presentation' || role === 'none';

  return (
    <span
      {...props}
      className={badgeClasses}
      role={role}
      aria-label={isPresentational ? undefined : ariaLabelProp}
      aria-disabled={disabled && !isPresentational ? 'true' : undefined}
      data-variant={variant}
      data-size={size}
      data-disabled={disabled ? 'true' : undefined}
    >
      {children}
    </span>
  );
};
