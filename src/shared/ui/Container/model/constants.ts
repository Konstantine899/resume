// src/shared/ui/Container/model/constants.ts

/**
 * Internal runtime constants for Container.
 *
 * Kept as separate module exports so internal code can reference only the
 * values it needs; the public aggregate `CONTAINER_CONSTANTS` (including the
 * token-string maps) is not pulled into runtime imports and can be tree-shaken.
 */
export const CONTAINER_VALID_SIZES = ['sm', 'md', 'lg', 'xl', 'full'] as const;
export const CONTAINER_VALID_PADDING = ['none', 'sm', 'md', 'lg', 'xl'] as const;
export const CONTAINER_DEFAULT_SIZE = 'lg' as const;
export const CONTAINER_DEFAULT_CENTERED = true as const;
export const CONTAINER_DEFAULT_PADDING = 'md' as const;

/**
 * Константы для компонента Container.
 *
 * MAX_WIDTH/PADDING содержат ссылки на CSS-токены темы
 * (`--container-max-width-*`, `--container-padding-*`), а не сырые
 * px/rem-значения: фактический layout задают классы Container.module.scss.
 */
export const CONTAINER_CONSTANTS = {
  /** Допустимые размеры */
  VALID_SIZES: CONTAINER_VALID_SIZES,

  /** Допустимые padding значения */
  VALID_PADDING: CONTAINER_VALID_PADDING,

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
  DEFAULT_SIZE: CONTAINER_DEFAULT_SIZE,
  DEFAULT_CENTERED: CONTAINER_DEFAULT_CENTERED,
  DEFAULT_PADDING: CONTAINER_DEFAULT_PADDING,
} as const;
