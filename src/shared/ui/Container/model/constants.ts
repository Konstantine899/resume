// src/shared/ui/Container/model/constants.ts

/**
 * Константы для компонента Container.
 *
 * MAX_WIDTH/PADDING содержат ссылки на CSS-токены темы
 * (`--container-max-width-*`, `--container-padding-*`), а не сырые
 * px/rem-значения: фактический layout задают классы Container.module.scss.
 */
export const CONTAINER_CONSTANTS = {
  /** Допустимые размеры */
  VALID_SIZES: ['sm', 'md', 'lg', 'xl', 'full'] as const,

  /** Допустимые padding значения */
  VALID_PADDING: ['none', 'sm', 'md', 'lg', 'xl'] as const,

  /** Max-width для каждого размера (ссылки на токены темы) */
  MAX_WIDTH: {
    sm: 'var(--container-max-width-sm)',
    md: 'var(--container-max-width-md)',
    lg: 'var(--container-max-width-lg)',
    xl: 'var(--container-max-width-xl)',
    full: 'var(--container-max-width-full)',
  } as const,

  /** Padding значения (ссылки на токены темы) */
  PADDING: {
    none: 'var(--container-padding-none)',
    sm: 'var(--container-padding-sm)',
    md: 'var(--container-padding-md)',
    lg: 'var(--container-padding-lg)',
    xl: 'var(--container-padding-xl)',
  } as const,

  /** Default values */
  DEFAULT_SIZE: 'lg' as const,
  DEFAULT_CENTERED: true,
  DEFAULT_PADDING: 'md' as const,
} as const;
