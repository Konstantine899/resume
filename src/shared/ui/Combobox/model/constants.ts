// src/shared/ui/Combobox/model/constants.ts

/**
 * Internal runtime constants for Combobox.
 *
 * Individual constants are exported for tests and documentation; internal
 * component code consumes the `COMBOBOX_CONSTANTS` aggregate.
 */

/** Задержка закрытия панели после blur (мс), чтобы клик по опции успел сработать. */
export const COMBOBOX_BLUR_DELAY_MS = 120;
/** Префикс id поля ввода. */
export const COMBOBOX_INPUT_ID_PREFIX = 'combobox-input-';
/** Суффикс id списка опций. */
export const COMBOBOX_LISTBOX_ID_SUFFIX = '-listbox';
/** Суффикс id опции (перед индексом). */
export const COMBOBOX_OPTION_ID_SUFFIX = '-o-';

/**
 * Публичный агрегат констант для компонента Combobox.
 * Fallback доступного имени задаётся переводом `t('comboboxLabel')`.
 */
export const COMBOBOX_CONSTANTS = {
  BLUR_DELAY_MS: COMBOBOX_BLUR_DELAY_MS,
  INPUT_ID_PREFIX: COMBOBOX_INPUT_ID_PREFIX,
  LISTBOX_ID_SUFFIX: COMBOBOX_LISTBOX_ID_SUFFIX,
  OPTION_ID_SUFFIX: COMBOBOX_OPTION_ID_SUFFIX,
} as const;
