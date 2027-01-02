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

const CODE_SIZE_MAP: Readonly<Record<CodeSize, true>> = {
  sm: true,
  md: true,
  lg: true,
};

/**
 * Доступные размеры Code (runtime-список, синхронизированный с `CodeSize`;
 * полнота проверяется компилятором через `Record<CodeSize, true>`).
 */
export const CODE_SIZES: readonly CodeSize[] = Object.keys(CODE_SIZE_MAP) as CodeSize[];

const CODE_VARIANT_MAP: Readonly<Record<CodeVariant, true>> = {
  inline: true,
  block: true,
};

/**
 * Доступные варианты Code (runtime-список, синхронизированный с `CodeVariant`;
 * полнота проверяется компилятором через `Record<CodeVariant, true>`).
 */
export const CODE_VARIANTS: readonly CodeVariant[] = Object.keys(CODE_VARIANT_MAP) as CodeVariant[];

/**
 * Публичные props `Code`, которые не пробрасываются на нативный DOM-элемент.
 * Общий набор для обоих вариантов; `Code.tsx` добавляет `'variant'` при вызове
 * `omitProps` (у самостоятельных обёрток `CodeBlock`/inline его в props нет).
 * Внутренние константы — не экспортируются из barrel `@/shared/ui/Code`.
 */
export const CODE_COMMON_OMIT_KEYS = [
  'children',
  'size',
  'copyable',
  'className',
  'onCopy',
  'onCopyResult',
  'disabled',
  'ariaLabel',
  'skeleton',
  'copyTimeout',
  'onKeyDown',
] as const;

export const CODE_BLOCK_OMIT_KEYS = [
  ...CODE_COMMON_OMIT_KEYS,
  'ref',
  'language',
  'showLineNumbers',
  'maxHeight',
  'title',
  'icons',
  'copyButtonSize',
] as const;

export const CODE_INLINE_OMIT_KEYS = [...CODE_COMMON_OMIT_KEYS, 'ref', 'asChild'] as const;

/**
 * Дефолтные значения props
 */
export const CODE_DEFAULTS = {
  variant: 'inline' as CodeVariant,
  size: 'md' as CodeSize,
  showLineNumbers: false,
  copyable: false,
  disabled: false,
  skeleton: false,
  copyButtonSize: 'sm' as const,
  copyTimeout: 2000,
} as const;
