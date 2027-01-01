import { InputHTMLAttributes } from 'react';

export type InputVariant = 'default' | 'outline' | 'filled' | 'floating';

export type InputSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** Accessible names for the password visibility toggle button. */
export type PasswordToggleLabels = {
  show: string;
  hide: string;
};

export type InputOwnProps = {
  variant?: InputVariant;
  size?: InputSize;
  className?: string;
  label?: string;
  error?: string;
  success?: boolean;
  loading?: boolean;
  skeleton?: boolean;
  icon?: React.ReactNode;
  iconAfter?: React.ReactNode;
  fullWidth?: boolean;
  helperText?: string;
  required?: boolean;
  /**
   * Управляет нативным атрибутом `required` (по умолчанию `true`).
   * При `false` `required` всё ещё выставляет `aria-required="true"` и
   * индикатор обязательности в `label`, но не добавляет нативный `required`
   * на элемент управления (для составных виджетов, чей нативный контрол —
   * фильтр, а не владелец значения).
   */
  nativeRequired?: boolean;
  showPasswordToggle?: boolean;
  /** Overrides the toggle button's accessible name (defaults to English show/hide). */
  passwordToggleLabels?: PasswordToggleLabels;
  onClear?: () => void;
  asChild?: boolean;
} & ({ showCounter?: false; maxLength?: number } | { showCounter: true; maxLength: number }) &
  ({ clearable?: false } | { clearable: true });

export type PolymorphicProps<C extends React.ElementType, P = Record<string, never>> = {
  component?: C;
} & Omit<React.ComponentPropsWithoutRef<C>, keyof P> &
  P;

export type InputProps = InputOwnProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>;

export type InputStatus = 'error' | 'success' | 'loading' | 'skeleton';
