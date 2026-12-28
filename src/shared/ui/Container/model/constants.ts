// src/shared/ui/Container/model/constants.ts

/**
 * Internal runtime constants for Container.
 *
 * Kept as separate module exports so internal code can reference only the
 * values it needs; the public aggregate `CONTAINER_CONSTANTS` re-exports the
 * same values (plus defaults).
 */
export const CONTAINER_VALID_SIZES = ['sm', 'md', 'lg', 'xl', 'full'] as const;
export const CONTAINER_VALID_PADDING = ['none', 'sm', 'md', 'lg', 'xl'] as const;
export const CONTAINER_DEFAULT_SIZE = 'lg' as const;
export const CONTAINER_DEFAULT_CENTERED = true as const;
export const CONTAINER_DEFAULT_PADDING = 'md' as const;

/**
 * Публичный агрегат констант для компонента Container.
 *
 * Содержит только допустимые значения и значения по умолчанию. Фактический
 * layout задают классы `Container.module.scss` и токены темы `--container-*`
 * в `src/app/styles/globals/_theme.scss` (единственный источник истины для
 * размеров и padding).
 */
export const CONTAINER_CONSTANTS = {
  /** Допустимые размеры */
  VALID_SIZES: CONTAINER_VALID_SIZES,

  /** Допустимые padding значения */
  VALID_PADDING: CONTAINER_VALID_PADDING,

  /** Default values */
  DEFAULT_SIZE: CONTAINER_DEFAULT_SIZE,
  DEFAULT_CENTERED: CONTAINER_DEFAULT_CENTERED,
  DEFAULT_PADDING: CONTAINER_DEFAULT_PADDING,
} as const;
