import type React from 'react';
import type { AriaRole } from 'react';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'accent' | 'outline';
export type BadgeSize = 'sm' | 'md' | 'lg';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  disabled?: boolean;
  /**
   * Роль элемента. Для success/warning/error по умолчанию применяется
   * `role="status"`; явно переданная роль переопределяет значение по умолчанию.
   */
  role?: AriaRole;
  /**
   * Доступное имя задаёт только вызывающая сторона; автоматические
   * `aria-label` не добавляются. Не выводится для презентационных ролей
   * (`presentation` / `none`).
   */
  'aria-label'?: string;
}
