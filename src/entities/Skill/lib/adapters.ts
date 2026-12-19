// ============================================
// Skill adapters — public DTO ↔ domain / admin write DTOs (E2 §4.3)
// ============================================

import { isMediaKey, MEDIA_BASE, mediaUrl } from '@/shared/lib/media';
import type {
  PublicSkillCategoryDto,
  PublicSkillTechnologyDto,
  SkillCategoryUpsertDto,
} from '@/shared/api';
import { SKILL_CATEGORY_VALUES } from '../model/services/schema';
import type { SkillCategory, SkillCategoryData, SkillTechnology } from '../model/types/types';

/** Generic catalog icon used when the backend sends no iconSvg. */
export const DEFAULT_SKILL_ICON = 'api';

/** Read shape: older records/DTOs may still carry `techKey`/override. */
export type LegacySkillTechnologyInput = PublicSkillTechnologyDto & {
  techKey?: string;
  invertInDarkOverride?: boolean;
};

const isSkillCategory = (value: string): value is SkillCategory =>
  (SKILL_CATEGORY_VALUES as readonly string[]).includes(value);

const encodeInlineSvg = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const SVG_DATA_URI_RE = /^data:image\/svg\+xml(?:;(?:utf8|charset=utf-8))?,/i;
const SVG_BASE64_DATA_URI_RE = /^data:image\/svg\+xml[^,]*;base64,/i;
const INLINE_SVG_RE = /^<svg[\s>]/i;

/** Inline SVG → data URI; media key → media URL; http(s)/data → passthrough. */
export const normalizeSkillIconSvg = (value: string | undefined): string => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length === 0) return DEFAULT_SKILL_ICON;

  if (trimmed.startsWith('<svg') || trimmed.startsWith('<SVG')) {
    return encodeInlineSvg(trimmed);
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (isMediaKey(trimmed)) {
    return mediaUrl(trimmed);
  }
  return trimmed;
};

const MEDIA_BASE_PREFIX = `${MEDIA_BASE.replace(/\/$/, '')}/`;

/** Extract the raw media key from `${MEDIA_BASE}/<key>` or `/media/<key>`. */
const extractMediaKey = (value: string): string | null => {
  let candidate: string | null = null;
  if (value.startsWith(MEDIA_BASE_PREFIX)) {
    candidate = value.slice(MEDIA_BASE_PREFIX.length);
  } else if (value.startsWith('/media/')) {
    candidate = value.slice('/media/'.length);
  }
  return candidate !== null && isMediaKey(candidate) ? candidate : null;
};

const decodeBase64Utf8 = (payload: string): string | null => {
  try {
    const binary = atob(payload);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
};

/**
 * Inverse of `normalizeSkillIconSvg` for the write contract (D2/D5):
 * - `data:image/svg+xml;utf8,...` and `data:image/svg+xml;base64,...` →
 *   decoded UTF-8 inline `<svg>...</svg>`;
 * - media URL (`${MEDIA_BASE}/<key>` or `/media/<key>`) → raw media key;
 * - raw media key, inline `<svg>`, and non-media http(s) URLs pass through;
 * - empty/other data URIs/unknown/legacy Vite URLs (`/assets/...`) return
 *   `null` so callers can surface a validation error instead of persisting an
 *   opaque or unusable value.
 */
export const toSkillIconWriteValue = (value: string | undefined): string | null => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length === 0) return null;

  if (INLINE_SVG_RE.test(trimmed)) return trimmed;

  if (SVG_BASE64_DATA_URI_RE.test(trimmed)) {
    const payload = trimmed.replace(SVG_BASE64_DATA_URI_RE, '');
    const decoded = decodeBase64Utf8(payload)?.trim() ?? '';
    return INLINE_SVG_RE.test(decoded) ? decoded : null;
  }

  if (SVG_DATA_URI_RE.test(trimmed)) {
    const payload = trimmed.replace(SVG_DATA_URI_RE, '');
    try {
      const decoded = decodeURIComponent(payload);
      return INLINE_SVG_RE.test(decoded) ? decoded : null;
    } catch {
      return null;
    }
  }

  const mediaKey = extractMediaKey(trimmed);
  if (mediaKey !== null) return mediaKey;

  if (isMediaKey(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  return null;
};

const ALLOWED_FILTER_FUNCTIONS = new Set([
  'invert',
  'brightness',
  'contrast',
  'grayscale',
  'sepia',
  'saturate',
  'hue-rotate',
  'opacity',
  'drop-shadow',
  'blur',
]);

const FILTER_NUMBER = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)';
const FILTER_NUM_PCT_RE = new RegExp(`^${FILTER_NUMBER}%?$`);
const FILTER_ANGLE_RE = new RegExp(`^${FILTER_NUMBER}(?:deg|rad|grad|turn)?$`);
const FILTER_LENGTH_RE = new RegExp(`^${FILTER_NUMBER}(?:px|rem|em)?$`);
const FILTER_COLOR_RE = /^(?:#[0-9a-f]{3,8}|[a-z]+|(?:rgba?|hsla?)\([0-9a-z.,%\s/+-]+\))$/i;

const splitTopLevelTokens = (input: string): string[] => {
  const tokens: string[] = [];
  let current = '';
  let depth = 0;
  for (const char of input) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (/\s/.test(char) && depth === 0) {
      if (current) tokens.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) tokens.push(current);
  return tokens;
};

const isValidFilterArgs = (fn: string, args: string): boolean => {
  if (args.length === 0) return false;
  if (fn === 'hue-rotate') return FILTER_ANGLE_RE.test(args);
  if (fn === 'drop-shadow') {
    const tokens = splitTopLevelTokens(args);
    return (
      tokens.length > 0 &&
      tokens.some((token) => FILTER_LENGTH_RE.test(token)) &&
      tokens.every((token) => FILTER_LENGTH_RE.test(token) || FILTER_COLOR_RE.test(token))
    );
  }
  if (fn === 'blur') return FILTER_LENGTH_RE.test(args);
  return FILTER_NUM_PCT_RE.test(args);
};

/**
 * Safe CSS filter grammar for the read-only `iconFilter` pass-through:
 * whitespace-separated whitelisted functions with numeric/percent/angle/
 * length/color arguments. Anything else (url(), quotes, declarations) is
 * dropped before the value reaches a `style.filter`.
 */
export const isSafeIconFilter = (value: string): boolean => {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 200) return false;

  let index = 0;
  while (index < trimmed.length) {
    while (index < trimmed.length && /\s/.test(trimmed[index] ?? '')) index += 1;
    if (index >= trimmed.length) break;

    const nameMatch = /^([a-z-]+)\(/i.exec(trimmed.slice(index));
    if (!nameMatch) return false;
    const fn = (nameMatch[1] ?? '').toLowerCase();
    if (!ALLOWED_FILTER_FUNCTIONS.has(fn)) return false;

    index += nameMatch[0].length;
    const argStart = index;
    let depth = 1;
    while (index < trimmed.length && depth > 0) {
      const char = trimmed[index];
      if (char === '(') depth += 1;
      else if (char === ')') depth -= 1;
      index += 1;
    }
    if (depth !== 0) return false;

    const args = trimmed.slice(argStart, index - 1).trim();
    if (!isValidFilterArgs(fn, args)) return false;
  }
  return true;
};

export const adaptSkillTechnology = (dto: LegacySkillTechnologyInput): SkillTechnology | null => {
  const name = ((dto.name ?? '').trim() || (dto.techKey ?? '').trim()).trim();
  if (name.length === 0 || name.length > 48) {
    // eslint-disable-next-line no-console
    console.warn(
      `[entities/Skill] Technology name "${dto.name ?? dto.techKey ?? ''}" skipped (1–48 characters required)`
    );
    return null;
  }

  const technology: SkillTechnology = {
    name,
    iconSvg: normalizeSkillIconSvg(dto.iconSvg),
  };

  const invertInDark = dto.invertInDark ?? dto.invertInDarkOverride;
  if (invertInDark !== undefined) technology.invertInDark = invertInDark;
  if (dto.iconFilter !== undefined) {
    if (isSafeIconFilter(dto.iconFilter)) {
      technology.iconFilter = dto.iconFilter.trim();
    } else {
      // eslint-disable-next-line no-console
      console.warn(`[entities/Skill] Unsafe iconFilter for "${name}" dropped`);
    }
  }

  return technology;
};

export const adaptSkillCategory = (dto: PublicSkillCategoryDto): SkillCategoryData | null => {
  if (!isSkillCategory(dto.category)) {
    // eslint-disable-next-line no-console
    console.warn(`[entities/Skill] Unknown category "${dto.category}" skipped`);
    return null;
  }

  const categoryName = (dto.categoryName ?? '').trim() || dto.category;
  const technologies: SkillTechnology[] = [];
  for (const techDto of dto.technologies) {
    const technology = adaptSkillTechnology(techDto);
    if (technology) technologies.push(technology);
  }

  return {
    category: dto.category,
    categoryName,
    technologies,
  };
};

/** Filters unknown categories (warn) and maps the remaining ones. */
export const adaptSkillCategories = (dtos: PublicSkillCategoryDto[]): SkillCategoryData[] => {
  const categories: SkillCategoryData[] = [];
  for (const dto of dtos) {
    const category = adaptSkillCategory(dto);
    if (category) categories.push(category);
  }
  return categories;
};

/** Write shape (D2): only name/iconSvg/invertInDark; iconSvg inverted to wire form. */
export const toSkillTechnologyDto = (technology: SkillTechnology): PublicSkillTechnologyDto => {
  const name = technology.name?.trim() ?? '';
  if (name.length === 0) {
    throw new Error('Skill technology name is required');
  }
  const iconSvg = toSkillIconWriteValue(technology.iconSvg);
  if (iconSvg === null) {
    throw new Error(`Skill technology "${name}" iconSvg is not server-writable`);
  }

  const dto: PublicSkillTechnologyDto = { name, iconSvg };
  if (technology.invertInDark !== undefined) dto.invertInDark = technology.invertInDark;
  return dto;
};

export interface UnwritableSkillIcon {
  name: string;
  iconSvg?: string;
}

/**
 * Pre-write guard for full-category PUTs: a legacy Vite/seed icon accepted
 * on read cannot be persisted. Returns the first offending technology so the
 * form/modal can name it instead of failing the whole write opaquely.
 *
 * Migration follow-up: if backend data still contains `/assets/...` or
 * non-media relative URLs, it must be migrated to media keys/http(s) URLs
 * before those records can be edited through the whole-category endpoint.
 */
export const findUnwritableSkillIcon = (
  category: SkillCategoryData
): UnwritableSkillIcon | null => {
  for (const technology of category.technologies) {
    if (toSkillIconWriteValue(technology.iconSvg) === null) {
      return {
        name: technology.name ?? '',
        iconSvg: technology.iconSvg,
      };
    }
  }
  return null;
};

export const toSkillCategoryUpsertDto = (category: SkillCategoryData): SkillCategoryUpsertDto => ({
  category: category.category,
  categoryName: category.categoryName,
  technologies: category.technologies.map(toSkillTechnologyDto),
});
