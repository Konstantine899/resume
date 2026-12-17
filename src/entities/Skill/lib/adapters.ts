// ============================================
// Skill adapters — public DTO ↔ domain / admin write DTOs
// ============================================

import { isMediaKey, mediaUrl } from '@/shared/lib/media';
import type {
  PublicSkillCategoryDto,
  PublicSkillTechnologyDto,
  SkillCategoryUpsertDto,
} from '@/shared/api';
import { SKILL_CATEGORY_VALUES } from '../model/services/schema';
import type { SkillCategory, SkillCategoryData, SkillTechnology } from '../model/types/types';

/** Generic catalog icon used when the backend sends no iconSvg. */
export const DEFAULT_SKILL_ICON = 'api';

type LegacySkillTechnologyInput = PublicSkillTechnologyDto & {
  techKey?: string;
  invertInDarkOverride?: boolean;
};

const isSkillCategory = (value: string): value is SkillCategory =>
  (SKILL_CATEGORY_VALUES as readonly string[]).includes(value);

const encodeInlineSvg = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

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

export const adaptSkillTechnology = (dto: LegacySkillTechnologyInput): SkillTechnology => {
  const name = dto.name || dto.techKey || '';
  const technology: SkillTechnology = {
    name,
    iconSvg: normalizeSkillIconSvg(dto.iconSvg),
  };

  const invertInDark = dto.invertInDark ?? dto.invertInDarkOverride;
  if (invertInDark !== undefined) technology.invertInDark = invertInDark;
  if (dto.iconFilter !== undefined) technology.iconFilter = dto.iconFilter;

  return technology;
};

export const adaptSkillCategory = (dto: PublicSkillCategoryDto): SkillCategoryData | null => {
  if (!isSkillCategory(dto.category)) {
    // eslint-disable-next-line no-console
    console.warn(`[entities/Skill] Unknown category "${dto.category}" skipped`);
    return null;
  }

  return {
    category: dto.category,
    categoryName: dto.categoryName,
    technologies: dto.technologies.map(adaptSkillTechnology),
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

/** Write shape (D2): only name/iconSvg/invertInDark; no techKey overrides. */
export const toSkillTechnologyDto = (technology: SkillTechnology): PublicSkillTechnologyDto => {
  const dto: PublicSkillTechnologyDto = {
    name: technology.name || technology.techKey || '',
    iconSvg: technology.iconSvg ?? '',
  };
  const invertInDark = technology.invertInDarkOverride ?? technology.invertInDark;
  if (invertInDark !== undefined) dto.invertInDark = invertInDark;
  return dto;
};

export const toSkillCategoryUpsertDto = (category: SkillCategoryData): SkillCategoryUpsertDto => ({
  category: category.category,
  categoryName: category.categoryName,
  technologies: category.technologies.map(toSkillTechnologyDto),
});
