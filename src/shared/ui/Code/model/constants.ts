// src/shared/ui/Code/model/constants.ts

import type { CodeSize, CodeVariant, KnownCodeLanguage } from './types';

const KNOWN_CODE_LANGUAGE_MAP: Readonly<Record<KnownCodeLanguage, true>> = {
  typescript: true,
  javascript: true,
  css: true,
  html: true,
  json: true,
  bash: true,
  python: true,
};

/**
 * Известные языки программирования (runtime-список, синхронизированный с `KnownCodeLanguage`;
 * полнота проверяется компилятором через `Record<KnownCodeLanguage, true>`).
 */
export const CODE_LANGUAGES: readonly KnownCodeLanguage[] = Object.keys(
  KNOWN_CODE_LANGUAGE_MAP
) as KnownCodeLanguage[];

/**
 * Доступные размеры Code
 */
export const CODE_SIZES: readonly CodeSize[] = ['sm', 'md', 'lg'] as const;

/**
 * Доступные варианты Code
 */
export const CODE_VARIANTS: readonly CodeVariant[] = ['inline', 'block'] as const;

/**
 * Дефолтные значения props
 */
export const CODE_DEFAULTS = {
  variant: 'inline' as CodeVariant,
  size: 'md' as CodeSize,
  showLineNumbers: false,
  copyable: false,
  disabled: false,
} as const;

/**
 * Константы для компонента Code
 */
export const CODE_CONSTANTS = {
  variants: CODE_VARIANTS,
  sizes: CODE_SIZES,
  defaults: CODE_DEFAULTS,
} as const;
