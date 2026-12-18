// ============================================
// Technology adapters — public DTO ↔ domain / admin write DTOs
// ============================================

import { isMediaKey, mediaUrl } from '@/shared/lib/media';
import type { PublicTechnologyDto, TechnologyUpsertDto } from '@/shared/api';
import type { Technology } from '../model/types/types';

export type TechnologyReadDto = PublicTechnologyDto & {
  name?: string;
};

/** Backend accepts absolute http(s) URLs or a base media key (UUID.ext). */
export const isTechnologyUrl = (value: string): boolean => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length === 0) return false;
  return /^https?:\/\//i.test(trimmed) || isMediaKey(trimmed);
};

export const adaptTechnology = (dto: TechnologyReadDto): Technology => {
  const technology: Technology = {
    key: dto.key,
    name: dto.name ?? dto.key,
    url: mediaUrl(dto.url),
  };
  if (dto.invertInDark !== undefined) {
    technology.invertInDark = dto.invertInDark;
  }
  return technology;
};

/** Write shape: omits `name` (backend derives it from `key`). */
export const toTechnologyUpsertDto = (technology: Technology): TechnologyUpsertDto => {
  const dto: TechnologyUpsertDto = {
    key: technology.key,
    url: mediaUrl(technology.url),
  };
  if (technology.invertInDark !== undefined) {
    dto.invertInDark = technology.invertInDark;
  }
  return dto;
};
